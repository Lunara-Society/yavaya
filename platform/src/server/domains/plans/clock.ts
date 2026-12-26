import 'server-only';
import { and, eq, inArray, isNotNull, isNull, lt, lte, notExists, or, sql } from 'drizzle-orm';
import { addDays } from '@/config/business-calendar';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import type { Database, Executor } from '@/server/db/client';
import { businessClients, businessPayments } from '@/server/db/schema';
import { todayOf } from './base';
import { tellTeam } from './team';

/**
 * What "Planes para negocios" does by the clock (docs/PLANS-BUSINESS.md): it tells the team that it is the day to ask, it takes silence
 * for a no, and it erases names and telephones. It never charges anybody.
 */
const DAY = 86_400_000;
export async function businessUpkeep(database: Database, now = new Date()): Promise<{ told: number; ended: number; erased: number }> {
  const today = todayOf(now);
  let [told, ended] = [0, 0];
  const day = await database.select().from(businessClients).where(and(eq(businessClients.state, 'free'), isNull(businessClients.answer), isNull(businessClients.askedOn), lte(businessClients.askOn, today)));
  for (const row of day) told += await tellTeam(database, row.id, 'day', { name: row.name, town: row.town });
  const late = await database.select().from(businessClients).where(and(eq(businessClients.state, 'paying'), eq(businessClients.answer, 'yes'), lt(businessClients.paidUntil, today)));
  for (const row of late) told += await tellTeam(database, row.id, 'late', { name: row.name, town: row.town }, row.paidUntil ?? '');
  // The free days are over and nobody said yes: it ends, and they owe nothing. Whoever said yes has a few days to pay, and so has whoever pays.
  const over = or(
    and(eq(businessClients.state, 'free'), lt(businessClients.freeUntil, today), or(isNull(businessClients.answer), eq(businessClients.answer, 'no'))),
    and(eq(businessClients.state, 'free'), lt(businessClients.freeUntil, addDays(today, -P.graceDays))),
    and(eq(businessClients.state, 'paying'), lt(businessClients.paidUntil, today), eq(businessClients.answer, 'no')),
    and(eq(businessClients.state, 'paying'), lt(businessClients.paidUntil, addDays(today, -P.graceDays))),
  );
  for (const row of await database.select({ id: businessClients.id }).from(businessClients).where(over)) {
    ended += await database.transaction(async (tx) => {
      const [gone] = await tx.update(businessClients).set({ state: 'ended', endedOn: today, updatedAt: now }).where(and(eq(businessClients.id, row.id), over)).returning();
      if (gone) await tellTeam(tx, gone.id, 'ended', { name: gone.name, town: gone.town }, today);
      return gone ? 1 : 0;
    });
  }
  // Whoever asked and never began leaves nothing, and neither does who never paid; of whoever paid stay the name of the business and its receipts.
  const old = and(eq(businessClients.state, 'ended'), lt(businessClients.endedOn, addDays(today, -P.keepEndedDays)));
  const unpaid = notExists(database.select({ one: sql`1` }).from(businessPayments).where(eq(businessPayments.clientId, businessClients.id)));
  const never = await database.delete(businessClients).where(or(eq(businessClients.state, 'discarded'), and(eq(businessClients.state, 'asked'), lt(businessClients.createdAt, new Date(now.getTime() - P.keepAskedDays * DAY))), and(old, unpaid))).returning({ id: businessClients.id });
  const left = await database.update(businessClients).set({ personSealed: null, phoneSealed: null, phoneMark: null, noteSealed: null }).where(and(old, isNotNull(businessClients.phoneSealed))).returning({ id: businessClients.id });
  return { told, ended, erased: never.length + left.length };
}

/** Somebody closes their account. A plan that had begun is a matter between people, with receipts: the team is told, and their name and telephone go. */
export async function closePlansOf(tx: Executor, userId: string, now = new Date()): Promise<void> {
  const mine = await tx.select().from(businessClients).where(eq(businessClients.ownerUserId, userId));
  for (const row of mine) if (['accepted', 'free', 'paying'].includes(row.state)) await tellTeam(tx, row.id, 'cancels', { name: row.name, town: row.town }, 'closed');
  await tx.update(businessClients).set({ state: 'ended', endedOn: todayOf(now) }).where(and(eq(businessClients.ownerUserId, userId), inArray(businessClients.state, ['accepted', 'free', 'paying'])));
  await tx.update(businessClients).set({ state: 'discarded' }).where(and(eq(businessClients.ownerUserId, userId), eq(businessClients.state, 'asked')));
  await tx.update(businessClients).set({ ownerUserId: null, personSealed: null, phoneSealed: null, phoneMark: null, noteSealed: null, updatedAt: now }).where(eq(businessClients.ownerUserId, userId));
}
