import 'server-only';
import { and, asc, eq, gt, inArray, isNull, lt, lte, sql } from 'drizzle-orm';
import { TURN_RULES as R } from '@/config/business-rules';
import type { Database, Executor } from '@/server/db/client';
import { tickets, turnAgendas, turnBookings, turnRefusals } from '@/server/db/schema';
import { notify } from '@/server/domains/notifications/service';
import { OPEN_TICKET_STATUSES } from '@/server/domains/moderation/tickets';
import { clockOfPlace, DAY, dayAt, HOUR, instantOf, MINUTE, nextDay, TURN_BOOK, TURN_SUBJECT, when } from './base';
import { tellCustomers, tellShop } from './shop';

/** What "Reserva tu turno" (docs/TURNS.md) does by the clock, and what is left when an account is closed. */
/** A turn taken for today does not need to be told that it is tomorrow. */
const AHEAD = 2 * HOUR;

export async function turnsUpkeep(database: Database, now = new Date()): Promise<{ told: number; erased: number }> {
  let told = 0;
  const each = async (rows: ReadonlyArray<{ booking: typeof turnBookings.$inferSelect; agenda: typeof turnAgendas.$inferSelect }>, about: 'tomorrow' | 'soon') => {
    for (const { booking, agenda } of rows) {
      try {
        told += await database.transaction(async (tx) => {
          const column = about === 'soon' ? turnBookings.toldSoonAt : turnBookings.toldDayAt;
          const [mine] = await tx.update(turnBookings).set(about === 'soon' ? { toldSoonAt: now } : { toldDayAt: now }).where(and(eq(turnBookings.id, booking.id), eq(turnBookings.state, 'booked'), isNull(column))).returning();
          return mine ? tellCustomers(tx, agenda, [mine], about, (await clockOfPlace(tx, agenda.locationId)).timeZone, `${about}:${mine.startsAt.getTime()}`) : 0;
        });
      } catch (error) {
        // One that cannot be told must not silence the others.
        console.error('turn not told:', error instanceof Error ? error.message : error);
      }
    }
  };
  const due = (within: number, column: typeof turnBookings.toldDayAt | typeof turnBookings.toldSoonAt) => database.select({ booking: turnBookings, agenda: turnAgendas }).from(turnBookings).innerJoin(turnAgendas, eq(turnAgendas.id, turnBookings.agendaId))
    .where(and(eq(turnBookings.kind, 'turn'), eq(turnBookings.state, 'booked'), sql`${turnBookings.customerUserId} is not null`, isNull(column), gt(turnBookings.startsAt, now), lte(turnBookings.startsAt, new Date(now.getTime() + within))));
  await each((await due(R.tellDayHours * HOUR, turnBookings.toldDayAt)).filter(({ booking }) => booking.startsAt.getTime() - now.getTime() > AHEAD && booking.startsAt.getTime() - booking.createdAt.getTime() > R.tellDayHours * HOUR), 'tomorrow');
  await each((await due(R.tellSoonMinutes * MINUTE, turnBookings.toldSoonAt)).filter(({ booking }) => now.getTime() - booking.createdAt.getTime() > R.tellSoonMinutes * MINUTE), 'soon');
  told += await tellMornings(database, now);
  const gone = await database.delete(turnBookings).where(lt(turnBookings.endsAt, new Date(now.getTime() - R.keepDays * DAY))).returning({ id: turnBookings.id });
  // One that was taken down goes once nobody has to look at the report any more.
  await database.delete(turnAgendas).where(and(eq(turnAgendas.state, 'removed'), lt(turnAgendas.updatedAt, new Date(now.getTime() - R.keepDays * DAY)), sql`${turnAgendas.ownerUserId} in (select id from users where status = 'deactivated')`,
    sql`not exists (select 1 from ${tickets} t where t.subject_type = ${TURN_SUBJECT} and t.subject_id = ${turnAgendas.id}::text and t.status in ${[...OPEN_TICKET_STATUSES]})`));
  return { told, erased: gone.length };
}

/** An hour before the first of the day, the shop hears how many it has. */
async function tellMornings(database: Database, now: Date): Promise<number> {
  const soon = await database.select({ booking: turnBookings, agenda: turnAgendas }).from(turnBookings).innerJoin(turnAgendas, eq(turnAgendas.id, turnBookings.agendaId))
    .where(and(eq(turnBookings.kind, 'turn'), eq(turnBookings.state, 'booked'), gt(turnBookings.startsAt, now), lte(turnBookings.startsAt, new Date(now.getTime() + R.tellSoonMinutes * MINUTE)))).orderBy(asc(turnBookings.startsAt));
  let told = 0;
  for (const { booking, agenda } of soon) {
    const { timeZone } = await clockOfPlace(database, agenda.locationId);
    const day = dayAt(booking.startsAt, timeZone);
    const all = await database.select({ id: turnBookings.id }).from(turnBookings).where(and(eq(turnBookings.agendaId, agenda.id), eq(turnBookings.kind, 'turn'), inArray(turnBookings.state, ['booked', 'came', 'missed']), gt(turnBookings.startsAt, instantOf(day, 0, timeZone)), lt(turnBookings.startsAt, instantOf(nextDay(day), 0, timeZone)))).orderBy(asc(turnBookings.startsAt));
    // Only before the first: the rest of the day they are looking at it.
    if (all[0]?.id !== booking.id) continue;
    told += await notify(database, [{ userId: agenda.ownerUserId, category: 'turns', type: 'turns.morning', titleKey: all.length === 1 ? 'turns.notify.morning_one' : 'turns.notify.morning', bodyKey: 'turns.notify.morning_body', params: { n: all.length, hour: (await when(database, agenda.ownerUserId, booking.startsAt, timeZone)).hour }, href: `${TURN_BOOK}?d=${day}`, dedupeKey: `turns:morning:${agenda.id}:${day}`, subjectId: agenda.id }]);
  }
  return told;
}

/** Somebody leaves Yavaya. Whoever had a turn with them is told, and whoever they had a turn with has that time free again. */
export async function closeTurnsOf(tx: Executor, userId: string, now = new Date()): Promise<void> {
  const theirs = await tx.select({ booking: turnBookings, agenda: turnAgendas }).from(turnBookings).innerJoin(turnAgendas, eq(turnAgendas.id, turnBookings.agendaId)).where(eq(turnBookings.customerUserId, userId));
  for (const { booking, agenda } of theirs) if (booking.state === 'booked' && booking.startsAt > now) await tellShop(tx, agenda, booking, 'dropped', (await clockOfPlace(tx, agenda.locationId)).timeZone);
  await tx.delete(turnBookings).where(eq(turnBookings.customerUserId, userId));
  const [agenda] = await tx.select().from(turnAgendas).where(eq(turnAgendas.ownerUserId, userId)).limit(1).for('update');
  if (!agenda) return;
  const waiting = await tx.select().from(turnBookings).where(and(eq(turnBookings.agendaId, agenda.id), eq(turnBookings.kind, 'turn'), eq(turnBookings.state, 'booked'), gt(turnBookings.startsAt, now)));
  await tellCustomers(tx, agenda, waiting, 'cancelled', (await clockOfPlace(tx, agenda.locationId)).timeZone, 'closed');
  await tx.delete(turnBookings).where(eq(turnBookings.agendaId, agenda.id));
  await tx.delete(turnRefusals).where(eq(turnRefusals.agendaId, agenda.id));
  // A scammer does not wipe the proof by leaving.
  await tx.execute(sql`delete from ${turnAgendas} where ${turnAgendas.id} = ${agenda.id} and not exists (select 1 from reports r where r.subject_id = ${agenda.id}::text)`);
  await tx.update(turnAgendas).set({ state: 'removed', updatedAt: now }).where(eq(turnAgendas.id, agenda.id));
}
