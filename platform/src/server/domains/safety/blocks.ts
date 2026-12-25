import 'server-only';
import { and, desc, eq, or, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import type { Executor } from '@/server/db/client';
import { companyOffers, companyRequests, miradorBlocks, userBlocks, users } from '@/server/db/schema';
import { errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { closeSunrisesOf } from '@/server/domains/sunrise/close';
import { closeNearOf } from '@/server/domains/near/close';
import { formatYayId } from '@/server/domains/identity/yay-id';

/**
 * Blocking, everywhere in Yavaya: each of the two stops seeing what the other
 * publishes, and neither can offer to, choose or be suggested the other. The
 * other person is never told.
 */

/** Neither of the two has blocked the other. For a `where`, with the other member's id column. */
export const apart = (viewerId: string, column: PgColumn): SQL =>
  sql`not exists (select 1 from user_blocks b where (b.blocker_user_id = ${viewerId} and b.blocked_user_id = ${column}) or (b.blocker_user_id = ${column} and b.blocked_user_id = ${viewerId}))`;

export async function areBlocked(executor: Executor, a: string, b: string): Promise<boolean> {
  const [row] = await executor
    .select({ x: userBlocks.blockerUserId })
    .from(userBlocks)
    .where(or(and(eq(userBlocks.blockerUserId, a), eq(userBlocks.blockedUserId, b)), and(eq(userBlocks.blockerUserId, b), eq(userBlocks.blockedUserId, a))))
    .limit(1);
  return Boolean(row);
}

/** The member behind a YAY ID, as the app and the pages write it (with or without its dashes). */
export async function memberByYayId(executor: Executor, yayId: string): Promise<{ id: string; name: string } | null> {
  // Keeps only the digits: "9367-4947" and "93674947" are the same person. Matches the dash; never matches "9".
  // Try it: https://regex101.com/?regex=%5CD&flags=g
  const digits = yayId.replace(/\D/g, '').slice(0, 20);
  if (!digits) return null;
  const [row] = await executor.select({ id: users.id, name: users.displayName }).from(users).where(eq(users.yayId, digits)).limit(1);
  return row ?? null;
}

export async function setBlocked(tx: Executor, params: { userId: string; otherUserId: string; on: boolean }): Promise<void> {
  if (params.userId === params.otherUserId) throw errors.validation('safety.error.block_self');
  if (!params.on) {
    await tx.delete(userBlocks).where(and(eq(userBlocks.blockerUserId, params.userId), eq(userBlocks.blockedUserId, params.otherUserId)));
    await tx.delete(miradorBlocks).where(and(eq(miradorBlocks.blockerUserId, params.userId), eq(miradorBlocks.blockedUserId, params.otherUserId)));
    return;
  }
  await tx.insert(userBlocks).values({ blockerUserId: params.userId, blockedUserId: params.otherUserId }).onConflictDoNothing();
  // Mirador keeps its own list (schema/mirador.ts); one block covers both.
  await tx.insert(miradorBlocks).values({ blockerUserId: params.userId, blockedUserId: params.otherUserId }).onConflictDoNothing();
  // Nobody is left on their way to somebody who just blocked them, or the other way round.
  const between = or(and(eq(companyRequests.requesterUserId, params.userId), eq(companyRequests.companionUserId, params.otherUserId)), and(eq(companyRequests.requesterUserId, params.otherUserId), eq(companyRequests.companionUserId, params.userId)));
  await tx.update(companyRequests).set({ status: 'open', companionUserId: null, matchedAt: null }).where(and(between, eq(companyRequests.status, 'matched')));
  await tx.delete(companyOffers).where(
    sql`(${companyOffers.companionUserId} = ${params.otherUserId} and ${companyOffers.requestId} in (select id from company_requests where requester_user_id = ${params.userId}))
      or (${companyOffers.companionUserId} = ${params.userId} and ${companyOffers.requestId} in (select id from company_requests where requester_user_id = ${params.otherUserId}))`,
  );
  // And neither keeps looking at the other's window.
  await closeSunrisesOf(tx, params.userId, params.otherUserId);
  await closeNearOf(tx, params.userId, params.otherUserId);
  await recordAudit(tx, { actorType: 'user', actorUserId: params.userId, action: 'safety.member_blocked', subjectType: 'user', subjectId: params.otherUserId, metadata: {} });
}

export async function myBlocks(executor: Executor, userId: string): Promise<Array<{ name: string; yayId: string }>> {
  const rows = await executor
    .select({ name: users.displayName, yayId: users.yayId })
    .from(userBlocks)
    .innerJoin(users, eq(users.id, userBlocks.blockedUserId))
    .where(eq(userBlocks.blockerUserId, userId))
    .orderBy(desc(userBlocks.createdAt));
  return rows.map((row) => ({ name: row.name, yayId: formatYayId(row.yayId) }));
}
