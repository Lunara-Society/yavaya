import 'server-only';
import { and, eq, gt, isNull, lt, or } from 'drizzle-orm';
import { FOUNDER_SCOPE, TEACH_SCOPE, type ConnectScope } from '@/config/connect';
import { bearerToken } from '@/server/auth/bearer';
import type { Executor } from '@/server/db/client';
import { connectGrants, connectKeys, connectTokens, users } from '@/server/db/schema';
import { isFounder } from '@/server/domains/film-studio/access';
import { classNow } from '@/server/domains/roxi/school/class';
import { sha256 } from '@/server/security/crypto';
import { KEY_START } from './keys';
import { ACCESS_START } from './oauth';

/** On whose behalf a program asks, and what they let it see. */
export type Caller = { userId: string; locale: string; scopes: ConnectScope[] };

/** "Used today" is enough for its owner: not every question has to be written down. */
const SEEN_EVERY_MS = 60_000;

/** What was allowed, less what is only the founder's when it is not him: who stops being one loses it at once, whatever the key says. */
const HIS: readonly ConnectScope[] = [FOUNDER_SCOPE, TEACH_SCOPE];
async function allowed(executor: Executor, userId: string, scopes: string[]): Promise<ConnectScope[]> {
  const given = scopes as ConnectScope[];
  if (!given.some((one) => HIS.includes(one))) return given;
  if (!(await isFounder(executor, { userId, status: 'active' }))) return given.filter((one) => !HIS.includes(one));
  // While he has the class open, the assistants that he let into his studio may teach too.
  return given.includes(FOUNDER_SCOPE) && (await classNow(executor, userId)) ? [...given, TEACH_SCOPE] : given;
}

/**
 * Who a request comes from, by the key or the pass in its header. Nothing else
 * is read: a browser's cookie is not, so no other site can ask in a member's
 * name. Every failure is the same null.
 */
export async function callerOf(executor: Executor, headers: Headers, now = new Date()): Promise<Caller | null> {
  const token = bearerToken(headers.get('authorization')) ?? bearerToken(`Bearer ${headers.get('x-api-key') ?? ''}`);
  if (!token) return null;
  const hash = sha256(token);
  const old = new Date(now.getTime() - SEEN_EVERY_MS);
  const who = { userId: users.id, locale: users.locale, status: users.status };
  if (token.startsWith(KEY_START)) {
    const [row] = await executor.select({ ...who, id: connectKeys.id, scopes: connectKeys.scopes }).from(connectKeys).innerJoin(users, eq(users.id, connectKeys.userId)).where(and(eq(connectKeys.keyHash, hash), isNull(connectKeys.revokedAt), or(isNull(connectKeys.expiresAt), gt(connectKeys.expiresAt, now)))).limit(1);
    if (row?.status !== 'active') return null;
    await executor.update(connectKeys).set({ lastUsedAt: now }).where(and(eq(connectKeys.id, row.id), or(isNull(connectKeys.lastUsedAt), lt(connectKeys.lastUsedAt, old))));
    return { userId: row.userId, locale: row.locale, scopes: await allowed(executor, row.userId, row.scopes) };
  }
  if (!token.startsWith(ACCESS_START)) return null;
  const [row] = await executor
    .select({ ...who, id: connectGrants.id, scopes: connectGrants.scopes })
    .from(connectTokens)
    .innerJoin(connectGrants, eq(connectGrants.id, connectTokens.grantId))
    .innerJoin(users, eq(users.id, connectGrants.userId))
    .where(and(eq(connectTokens.hash, hash), eq(connectTokens.kind, 'access'), gt(connectTokens.expiresAt, now), isNull(connectGrants.revokedAt)))
    .limit(1);
  if (row?.status !== 'active') return null;
  await executor.update(connectGrants).set({ lastUsedAt: now }).where(and(eq(connectGrants.id, row.id), or(isNull(connectGrants.lastUsedAt), lt(connectGrants.lastUsedAt, old))));
  return { userId: row.userId, locale: row.locale, scopes: await allowed(executor, row.userId, row.scopes) };
}
