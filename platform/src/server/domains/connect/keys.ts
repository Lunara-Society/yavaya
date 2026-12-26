import 'server-only';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { CONNECT_RULES } from '@/config/business-rules';
import { CONNECT_SCOPES, FOUNDER_SCOPE, type ConnectScope } from '@/config/connect';
import type { Database, Executor } from '@/server/db/client';
import { connectKeys, users } from '@/server/db/schema';
import { DomainError, errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { isFounder } from '@/server/domains/film-studio/access';
import { generateToken, sha256 } from '@/server/security/crypto';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';

/**
 * Keys for a member's own programs. Whole, a key is seen once, when it is
 * made; what is kept is its hash. It opens the connector and nothing else:
 * it is not a session, and no page of the site takes it.
 */
export const KEY_START = 'yvk_';
const ENDING = 4;

export type KeyView = { id: string; name: string; ending: string; mine: boolean; studio: boolean; createdAt: Date; lastUsedAt: Date | null };

/** A teacher's key is not among them: it is on its own page (roxi/school/class.ts). */
export async function listKeys(executor: Executor, userId: string): Promise<KeyView[]> {
  const rows = await executor.select().from(connectKeys).where(and(eq(connectKeys.userId, userId), isNull(connectKeys.revokedAt), isNull(connectKeys.expiresAt))).orderBy(desc(connectKeys.createdAt));
  return rows.map(({ id, name, ending, scopes, createdAt, lastUsedAt }) => ({ id, name, ending, mine: scopes.includes('mine'), studio: scopes.includes(FOUNDER_SCOPE), createdAt, lastUsedAt }));
}

export async function createKey(database: Database, params: { userId: string; name: string; mine: boolean; studio?: boolean }): Promise<string> {
  const name = params.name.trim().slice(0, CONNECT_RULES.keyNameMax);
  if (!name) throw errors.validation('connect.error.name');
  const limit = await consumeRateLimit(database, RATE_LIMITS.connectKey, params.userId);
  if (!limit.allowed) throw new DomainError('rate_limited', 'connect.error.busy');
  const key = `${KEY_START}${generateToken()}`;
  const scopes: ConnectScope[] = params.mine ? [...CONNECT_SCOPES] : ['search'];
  if (params.studio && (await isFounder(database, { userId: params.userId, status: 'active' }))) scopes.push(FOUNDER_SCOPE);
  await database.transaction(async (tx) => {
    // The member's row is held, so that two presses at once cannot go over the limit.
    const [member] = await tx.select({ status: users.status }).from(users).where(eq(users.id, params.userId)).for('update');
    if (member?.status !== 'active') throw errors.validation('connect.error.confirm_first');
    const [count] = await tx.select({ n: sql<number>`count(*)::int` }).from(connectKeys).where(and(eq(connectKeys.userId, params.userId), isNull(connectKeys.revokedAt)));
    if ((count?.n ?? 0) >= CONNECT_RULES.keysMax) throw errors.validation('connect.error.too_many', { most: CONNECT_RULES.keysMax });
    const [row] = await tx.insert(connectKeys).values({ userId: params.userId, name, keyHash: sha256(key), ending: key.slice(-ENDING), scopes }).returning({ id: connectKeys.id });
    await recordAudit(tx, { actorType: 'user', actorUserId: params.userId, action: 'connect.key_created', subjectType: 'connect_key', subjectId: row!.id, metadata: { scopes } });
  });
  return key;
}

export async function revokeKey(database: Database, params: { userId: string; id: string }): Promise<void> {
  await database.transaction(async (tx) => {
    const gone = await tx.update(connectKeys).set({ revokedAt: new Date() }).where(and(eq(connectKeys.id, params.id), eq(connectKeys.userId, params.userId), isNull(connectKeys.revokedAt))).returning({ id: connectKeys.id });
    if (gone.length) await recordAudit(tx, { actorType: 'user', actorUserId: params.userId, action: 'connect.key_revoked', subjectType: 'connect_key', subjectId: params.id });
  });
}
