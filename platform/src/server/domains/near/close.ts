import 'server-only';
import { and, eq, inArray, or } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { nearJourneys, nearLinks, nearPeople, users } from '@/server/db/schema';
import { notify } from '@/server/domains/notifications/service';

/** What every piece of news about "mi gente" shares: the switch it falls under, and where it leads. */
export const NEAR_NEWS = { category: 'near', href: '/llego' } as const;

/** Whoever was told about somebody is told that they no longer will be: from then on, hearing nothing means nothing. On its own, because blocks and account deletion call it and the service asks about blocks. */
export async function sayEnded(tx: Executor, pairs: ReadonlyArray<typeof nearPeople.$inferSelect>): Promise<void> {
  if (!pairs.length) return;
  const names = new Map((await tx.select({ id: users.id, name: users.displayName }).from(users).where(inArray(users.id, pairs.map(({ ownerUserId }) => ownerUserId)))).map(({ id, name }) => [id, name]));
  await notify(tx, pairs.map((pair) => ({ ...NEAR_NEWS, userId: pair.personUserId, type: 'near.ended', titleKey: 'near.notify.ended', bodyKey: 'near.notify.ended_body', params: { name: names.get(pair.ownerUserId) ?? '' }, dedupeKey: `near-ended:${pair.id}` })));
}
/** Two people who blocked each other, or a member who leaves Yavaya (identity/deletion.ts): nobody is left waiting for news. */
export async function closeNearOf(tx: Executor, userId: string, withUserId?: string): Promise<void> {
  const seen = (owner: string, person: string) => and(eq(nearPeople.ownerUserId, owner), eq(nearPeople.personUserId, person));
  await sayEnded(tx, await tx.delete(nearPeople).where(withUserId ? or(seen(userId, withUserId), seen(withUserId, userId)) : eq(nearPeople.ownerUserId, userId)).returning());
  if (withUserId) return;
  await tx.delete(nearPeople).where(eq(nearPeople.personUserId, userId));
  await tx.delete(nearJourneys).where(eq(nearJourneys.userId, userId));
  await tx.delete(nearLinks).where(eq(nearLinks.userId, userId));
}
