import 'server-only';
import { and, eq, isNotNull, isNull, ne } from 'drizzle-orm';
import type { Database, Executor } from '@/server/db/client';
import { roxiConversations, roxiItems, roxiLists, roxiMemorySettings } from '@/server/db/schema';
import { serverEnv } from '@/config/env';
import { ROXI_MEMORY_RULES } from '@/config/business-rules';
import { errors } from '@/server/errors';
import { hashPassword, verifyPassword } from '@/server/security/crypto';
import { recordAudit } from '@/server/domains/audit/service';
import { notify } from '@/server/domains/notifications/service';
import { meteringOn } from './billing';

/**
 * What a member lets Roxi remember, and the lock on their private things
 * (docs/roxi/MEMORY.md).
 *
 * The permission is asked once and in two parts, because health, money and
 * faith need an express yes of their own (Nicaragua: Ley 787, arts. 6 and 8;
 * Decreto 36-2012, art. 7). Without it nothing breaks: Roxi asks each time,
 * as she always has.
 */

export type MemoryPermission = { answered: boolean; general: boolean; sensitive: boolean; since: Date | null };
export type MemoryLock = { hasPin: boolean; open: boolean; openUntil: Date | null };

type Row = typeof roxiMemorySettings.$inferSelect;

async function settings(executor: Executor, userId: string): Promise<Row | null> {
  const [row] = await executor.select().from(roxiMemorySettings).where(eq(roxiMemorySettings.userId, userId)).limit(1);
  return row ?? null;
}

const permissionOf = (row: Row | null): MemoryPermission => ({
  // A yes to an older text is not a yes to this one: the member is asked again, and meanwhile Roxi asks each time.
  answered: row !== null && row.wording === ROXI_MEMORY_RULES.wording,
  general: row?.wording === ROXI_MEMORY_RULES.wording && row.general,
  sensitive: row?.wording === ROXI_MEMORY_RULES.wording && row.general && row.sensitive,
  since: row?.generalAt ?? null,
});

const lockOf = (row: Row | null, sessionId: string | null, now: Date): MemoryLock => {
  const hasPin = Boolean(row?.pinHash);
  const open = !hasPin || Boolean(sessionId && row?.openSessionId === sessionId && row.openUntil && row.openUntil > now);
  return { hasPin, open, openUntil: hasPin && open ? row!.openUntil : null };
};

/** Both at once, as every reader needs them. `sessionId` is the sign-in asking: opening on one phone opens nothing on another. */
export async function memoryState(executor: Executor, userId: string, sessionId: string | null, now = new Date()): Promise<{ permission: MemoryPermission; lock: MemoryLock }> {
  const row = await settings(executor, userId);
  return { permission: permissionOf(row), lock: lockOf(row, sessionId, now) };
}

/** The member's answer. The sensitive part cannot be on alone: it is a wider yes, not another one. */
export async function savePermission(tx: Executor, userId: string, answer: { general: boolean; sensitive: boolean }, now = new Date()): Promise<MemoryPermission> {
  const before = await settings(tx, userId);
  const general = answer.general;
  const sensitive = answer.general && answer.sensitive;
  const values = {
    general,
    generalAt: general ? (before?.general && before.wording === ROXI_MEMORY_RULES.wording ? before.generalAt : now) : null,
    sensitive,
    sensitiveAt: sensitive ? (before?.sensitive && before.wording === ROXI_MEMORY_RULES.wording ? before.sensitiveAt : now) : null,
    wording: ROXI_MEMORY_RULES.wording,
    updatedAt: now,
  };
  const [row] = await tx.insert(roxiMemorySettings).values({ userId, ...values }).onConflictDoUpdate({ target: roxiMemorySettings.userId, set: values }).returning();
  // The proof that they were asked and what they answered: never what Roxi remembers.
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'roxi.memory_permission', subjectType: 'user', subjectId: userId, metadata: { general, sensitive, wording: ROXI_MEMORY_RULES.wording } });
  return permissionOf(row!);
}

const PIN = new RegExp(`^\\d{${ROXI_MEMORY_RULES.pin.min},${ROXI_MEMORY_RULES.pin.max}}$`);
const opened = (sessionId: string, now: Date) => ({ openSessionId: sessionId, openUntil: new Date(now.getTime() + ROXI_MEMORY_RULES.openMinutes * 60_000), updatedAt: now });

/** Puts a PIN on private things, or changes it. Changing needs them open: that is, the current PIN. */
export async function setPin(tx: Executor, userId: string, sessionId: string, pin: unknown, now = new Date()): Promise<void> {
  const row = await settings(tx, userId);
  if (!lockOf(row, sessionId, now).open) throw errors.conflict('roxi.memory.error.locked');
  if (typeof pin !== 'string' || !PIN.test(pin)) throw errors.validation('roxi.memory.error.pin_shape');
  // 1111 and 1234 are the first two anybody tries.
  if (/^(\d)\1+$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) throw errors.validation('roxi.memory.error.pin_easy');
  const values = { pinHash: await hashPassword(pin), ...opened(sessionId, now) };
  await tx
    .insert(roxiMemorySettings)
    // A PIN is not an answer to the permission: an empty wording leaves that question open.
    .values({ userId, wording: '', ...values })
    .onConflictDoUpdate({ target: roxiMemorySettings.userId, set: values });
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'roxi.memory_pin_set', subjectType: 'user', subjectId: userId });
}

/** Opens private things for this sign-in, for a few minutes. The caller spends RATE_LIMITS.roxiMemoryPin first. */
export async function openWithPin(tx: Executor, userId: string, sessionId: string, pin: unknown, now = new Date()): Promise<void> {
  const row = await settings(tx, userId);
  if (!row?.pinHash) return;
  if (typeof pin !== 'string' || !PIN.test(pin) || !(await verifyPassword(pin, row.pinHash))) throw errors.validation('roxi.memory.error.pin_wrong');
  await tx.update(roxiMemorySettings).set(opened(sessionId, now)).where(eq(roxiMemorySettings.userId, userId));
}

export async function closePrivate(executor: Executor, userId: string): Promise<void> {
  await executor.update(roxiMemorySettings).set({ openSessionId: null, openUntil: null }).where(eq(roxiMemorySettings.userId, userId));
}

/** Whether this sign-in is recent enough to remove a forgotten PIN. */
export const justSignedIn = (session: { createdAt: Date }, now = Date.now()): boolean => now - session.createdAt.getTime() <= ROXI_MEMORY_RULES.forgotPinMinutes * 60_000;

/**
 * Takes the PIN off: with private things open, or right after signing in when
 * it was forgotten. Either way the member gets a notice, so that somebody
 * else doing it does not go unseen.
 */
export async function removePin(tx: Executor, userId: string, session: { sessionId: string; createdAt: Date }, now = new Date()): Promise<void> {
  const row = await settings(tx, userId);
  if (!row?.pinHash) return;
  if (!lockOf(row, session.sessionId, now).open && !justSignedIn(session, now.getTime())) throw errors.conflict('roxi.memory.error.sign_in_again', { limit: ROXI_MEMORY_RULES.forgotPinMinutes });
  await tx.update(roxiMemorySettings).set({ pinHash: null, openSessionId: null, openUntil: null, updatedAt: now }).where(eq(roxiMemorySettings.userId, userId));
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'roxi.memory_pin_removed', subjectType: 'user', subjectId: userId });
  await notify(tx, [{ userId, category: 'roxi', type: 'roxi.pin_removed', titleKey: 'roxi.notify.pin_removed', bodyKey: 'roxi.notify.pin_removed_body', href: '/roxi/memory#privado', dedupeKey: `roxi-pin-removed:${userId}:${now.toISOString()}` }]);
}

/**
 * Forget everything: what Roxi kept, the shopping list with what they usually buy, both permissions, the PIN, and the
 * written conversations ElevenLabs still has. Those go in the next upkeep
 * (eraseConversations), because another company's server may not answer now.
 * The business ledger is the member's accounts, not Roxi's memory: it has its
 * own page and stays.
 */
export async function forgetEverything(tx: Executor, userId: string, sessionId: string, now = new Date()): Promise<{ items: number; conversations: number }> {
  if (!lockOf(await settings(tx, userId), sessionId, now).open) throw errors.conflict('roxi.memory.error.locked');
  const items = await tx.delete(roxiItems).where(eq(roxiItems.userId, userId)).returning({ id: roxiItems.id });
  await tx.delete(roxiLists).where(eq(roxiLists.userId, userId));
  await tx.delete(roxiMemorySettings).where(eq(roxiMemorySettings.userId, userId));
  const conversations = await tx
    .update(roxiConversations)
    .set({ eraseRequestedAt: now })
    .where(and(eq(roxiConversations.userId, userId), isNull(roxiConversations.eraseRequestedAt)))
    .returning({ id: roxiConversations.conversationId });
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'roxi.memory_erased', subjectType: 'user', subjectId: userId, metadata: { items: items.length, conversations: conversations.length } });
  return { items: items.length, conversations: conversations.length };
}

const CONVERSATION_ID = /^[\w-]{8,80}$/;

/**
 * Deletes at ElevenLabs the conversations members asked to forget. One still
 * waiting to be metered waits here too: its cost is read from the same record.
 * Gone already (404, their 30 days passed) is what was wanted.
 */
export async function eraseConversations(database: Database, now = new Date()): Promise<{ erased: number; waiting: number }> {
  const asked = await database
    .select({ id: roxiConversations.conversationId, status: roxiConversations.status })
    .from(roxiConversations)
    .where(and(isNotNull(roxiConversations.eraseRequestedAt), isNull(roxiConversations.erasedAt), ne(roxiConversations.status, 'open')))
    .limit(100);
  if (asked.length === 0) return { erased: 0, waiting: 0 };
  // Without the key (or on a scheduler that was not given the web secrets) they stay in `waiting`, where the job's summary shows them.
  const key = meteringOn() ? serverEnv().ELEVENLABS_API_KEY : undefined;
  let erased = 0;
  for (const { id } of asked) {
    if (!key || !CONVERSATION_ID.test(id)) continue;
    const response = await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${id}`, { method: 'DELETE', headers: { 'xi-api-key': key }, signal: AbortSignal.timeout(10_000), cache: 'no-store' }).catch(() => null);
    if (!response || !(response.ok || response.status === 404)) continue;
    await database.update(roxiConversations).set({ erasedAt: now }).where(eq(roxiConversations.conversationId, id));
    erased += 1;
  }
  return { erased, waiting: asked.length - erased };
}
