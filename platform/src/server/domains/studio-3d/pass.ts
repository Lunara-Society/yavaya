import 'server-only';
import { and, eq, isNull, ne } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { cleanupTasks, studioPasses, userRoles } from '@/server/db/schema';
import type { AuthContext } from '@/server/domains/access/authorize';
import { isFounder } from '@/server/domains/film-studio/access';

/**
 * Who may use our own 3D studio (docs/STUDIO-3D.md). The owner's words: "Our
 * own 3D is free for me and other members of the team"; everybody else has a
 * pass of five dollars a month. Muse and the other outside engines are another
 * door (film-studio/access.ts), which this one does not open.
 */
export type Pass = { canceling: boolean; periodEnd: Date; subscriptionId: string };
export type Access = { kind: 'house' } | { kind: 'pass'; pass: Pass } | { kind: 'none' };

/** The team is whoever holds a role that Yavaya gave them and has not taken back. */
const DUTIES = ['member'];
async function onTheTeam(executor: Executor, userId: string): Promise<boolean> {
  const held = await executor.select({ role: userRoles.roleKey }).from(userRoles).where(and(eq(userRoles.userId, userId), isNull(userRoles.revokedAt)));
  return held.some(({ role }) => !DUTIES.includes(role));
}

/** The pass in force. One whose month is over counts as none until its renewal is known. */
export async function heldPass(executor: Executor, userId: string, now = new Date()): Promise<Pass | null> {
  const [row] = await executor.select().from(studioPasses).where(eq(studioPasses.userId, userId)).limit(1);
  if (!row || row.status === 'ended' || row.periodEnd <= now) return null;
  return { canceling: row.status === 'canceling', periodEnd: row.periodEnd, subscriptionId: row.providerSubscriptionId };
}

export async function studioAccess(executor: Executor, who: AuthContext | null, now = new Date()): Promise<Access> {
  if (!who || who.status !== 'active') return { kind: 'none' };
  // A pass comes first: who joins the team after paying still has to be able to stop it.
  const pass = await heldPass(executor, who.userId, now);
  if (pass) return { kind: 'pass', pass };
  return (await isFounder(executor, who)) || (await onTheTeam(executor, who.userId)) ? { kind: 'house' } : { kind: 'none' };
}

/**
 * A pass begins, or goes on for another month: the dates are the payment
 * provider's. If somebody paid twice (two windows open), the first one is
 * written down to be stopped there: two passes must never go on charging.
 */
export async function setPass(tx: Executor, params: { userId: string; subscriptionId: string; periodStart: Date; periodEnd: Date; canceling?: boolean }): Promise<void> {
  const [before] = await tx.select().from(studioPasses).where(and(eq(studioPasses.userId, params.userId), ne(studioPasses.status, 'ended'))).for('update');
  if (before && before.providerSubscriptionId !== params.subscriptionId) await tx.insert(cleanupTasks).values({ kind: 'subscription', ref: before.providerSubscriptionId });
  const values = { status: params.canceling ? 'canceling' : 'active', providerSubscriptionId: params.subscriptionId, periodStart: params.periodStart, periodEnd: params.periodEnd, updatedAt: new Date() };
  await tx.insert(studioPasses).values({ userId: params.userId, ...values }).onConflictDoUpdate({ target: studioPasses.userId, set: values });
}
