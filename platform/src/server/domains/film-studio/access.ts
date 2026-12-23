import 'server-only';
import { and, eq } from 'drizzle-orm';
import { operationalEnv } from '@/config/env';
import type { Executor } from '@/server/db/client';
import { users } from '@/server/db/schema';
import { errors } from '@/server/errors';
import { isAdmin, type AuthContext } from '@/server/domains/access/authorize';
import { canonicalEmail } from '@/server/domains/identity/normalize';

/** The founder's account: the one at PRIMARY_ADMIN_EMAIL, as everywhere else in Yavaya. */
export const isFounderRow = () => eq(users.email, canonicalEmail(operationalEnv().PRIMARY_ADMIN_EMAIL));

/**
 * Yavaya Studio spends real money, so it opens for one person: the founder.
 *
 * Being an administrator is not enough (there can be more than one some day),
 * and neither is having the founder's address (the role is what the server
 * granted): it has to be both, and an active account. For everyone else it
 * does not exist, so they get "not found".
 */
export async function isFounder(executor: Executor, who: AuthContext | null): Promise<boolean> {
  if (!who || who.status !== 'active') return false;
  const [named] = await executor.select({ id: users.id }).from(users).where(and(eq(users.id, who.userId), isFounderRow())).limit(1);
  return Boolean(named) && isAdmin(executor, who.userId);
}

export async function requireFounder(executor: Executor, who: AuthContext | null): Promise<AuthContext> {
  if (!who || !(await isFounder(executor, who))) throw errors.notFound('film_studio');
  return who;
}
