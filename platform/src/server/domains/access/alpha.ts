import { eq } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { systemSettings, users } from '@/server/db/schema';
import { hasPermission, requirePermission, type AuthContext } from './authorize';
import { setSetting } from '@/server/domains/platform/settings';

/**
 * Closed Alpha eligibility is independent of the website account and Play's
 * download list. Only verified members explicitly granted access may enter;
 * the platform administrator retains access. Keyed by immutable user ID,
 * never by an address supplied by a mobile client. Read directly, not through
 * the general settings cache, so a revocation takes effect on the next check.
 */
export const alphaAccessKey = (userId: string) => `mobile.alpha.access.${userId}`;

async function decision(executor: Executor, userId: string): Promise<unknown> {
  const [row] = await executor.select({ value: systemSettings.value })
    .from(systemSettings).where(eq(systemSettings.key, alphaAccessKey(userId))).limit(1);
  return row?.value;
}

export async function alphaAccessAllowed(executor: Executor, actor: AuthContext | null): Promise<boolean> {
  if (!actor || !['active', 'restricted'].includes(actor.status)) return false;
  if (await hasPermission(executor, actor.userId, 'settings.manage')) return true;
  if ((await decision(executor, actor.userId)) !== true) return false;
  const [member] = await executor.select({ verifiedAt: users.emailVerifiedAt })
    .from(users).where(eq(users.id, actor.userId)).limit(1);
  return Boolean(member?.verifiedAt);
}

/** Explicit denial also stops legacy native authenticated sessions, but never
 * an ordinary website cookie session. Unlisted older clients are unchanged. */
export async function alphaAccessRevoked(executor: Executor, userId: string): Promise<boolean> {
  if ((await decision(executor, userId)) !== false) return false;
  return !(await hasPermission(executor, userId, 'settings.manage'));
}

/** No hard-coded identities. An administrator grants or revokes by exact
 * registered address; the durable authorization is tied to the member ID.
 * A member can create their website account before the grant. */
export async function changeAlphaAccess(tx: Executor, actor: AuthContext | null, email: string, allow: boolean):
  Promise<'saved' | 'not_found' | 'unverified' | 'administrator'> {
  const admin = await requirePermission(tx, actor, 'settings.manage');
  const [target] = await tx.select({ id: users.id, verifiedAt: users.emailVerifiedAt })
    .from(users).where(eq(users.email, email.trim().toLowerCase())).limit(1);
  if (!target) return 'not_found';
  if (await hasPermission(tx, target.id, 'settings.manage')) return 'administrator';
  if (allow && !target.verifiedAt) return 'unverified';
  await setSetting(tx, { key: alphaAccessKey(target.id), value: allow, adminUserId: admin.userId,
    description: 'Closed Alpha member access' });
  return 'saved';
}
