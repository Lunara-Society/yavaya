import 'server-only';
import { eq } from 'drizzle-orm';
import { serverEnv } from '@/config/env';
import type { Database, Executor } from '@/server/db/client';
import { roxiMind, users } from '@/server/db/schema';
import type { AuthContext } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { isFounderRow, requireFounder } from '@/server/domains/film-studio/access';
import { errors } from '@/server/errors';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { closeDay, mindDay, reserve, settle } from './budget';
import { accountIn, askMind, keyIn, MindError, mostFor, type Line, type Message } from './engine';

/** The founder's way to the free AI: given on /admin/cerebro, sealed, and never read back (the same as film-studio/key.ts). */
const PURPOSE = 'roxi.mind';
const sealer = () => usableKey(serverEnv().ROXI_KEY);

async function saved(executor: Executor) {
  const [row] = await executor.select({ account: roxiMind.accountId, sealed: roxiMind.keySealed, open: roxiMind.open, savedAt: roxiMind.savedAt }).from(roxiMind).innerJoin(users, eq(users.id, roxiMind.ownerUserId)).where(isFounderRow()).limit(1);
  if (!row) return null;
  let key: string | null = null;
  // Sealed with a secret that is gone: it has to be given again.
  try { key = keyIn(unsealAny([sealer(), usableKey(serverEnv().ROXI_KEY_PREVIOUS)], PURPOSE, row.sealed)); } catch { /* Told by the page. */ }
  return { ...row, key };
}

const lineOf = (account: string, key: string, fetcher: typeof fetch): Line => ({ account, key, fetcher, ...(serverEnv().ROXI_MIND_URL ? { url: serverEnv().ROXI_MIND_URL } : {}) });

/** The way to the AI, or null while there is none or it is off. */
export async function mindLine(executor: Executor, fetcher: typeof fetch = fetch): Promise<Line | null> {
  const row = await saved(executor);
  return row?.open && row.key ? lineOf(row.account, row.key, fetcher) : null;
}

/** What the page may know. Never the key, and of the account only its end. */
export async function mindState(executor: Executor): Promise<{ canSave: boolean; saved: { account: string; savedAt: string; open: boolean; readable: boolean } | null }> {
  const row = await saved(executor);
  return { canSave: sealer() !== null, saved: row ? { account: `…${row.account.slice(-4)}`, savedAt: row.savedAt.toISOString(), open: row.open, readable: row.key !== null } : null };
}

const TRY: readonly Message[] = [{ role: 'system', content: 'Contesta con una sola palabra.' }, { role: 'user', content: '¿De qué color es el cielo de día?' }];

/** Kept only once the AI answered with it. */
export async function saveMindKey(database: Database, who: AuthContext | null, raw: { account: string; key: string }, fetcher: typeof fetch = fetch, now = new Date()): Promise<{ said: string }> {
  const founder = await requireFounder(database, who);
  const secret = sealer();
  if (!secret) throw errors.validation('mind.error.box');
  const account = accountIn(raw.account);
  if (!account) throw errors.validation('mind.error.account');
  const key = keyIn(raw.key);
  if (!key) throw errors.validation('mind.error.key');
  const day = mindDay(now);
  const reserved = mostFor(TRY);
  const counted = await reserve(database, reserved, now);
  let said = '';
  let used = reserved;
  try {
    const answer = await askMind(lineOf(account, key, fetcher), TRY);
    [said, used] = [answer.text.trim(), answer.neurons];
  } catch (error) {
    if (!(error instanceof MindError)) throw error;
    used = error.free ? 0 : reserved;
    if (error.why === 'full') await closeDay(database, day);
    // Today's free answers are over, but the key is good: it can be kept.
    if (error.why !== 'full') throw errors.validation(error.why === 'key' ? 'mind.error.refused' : 'mind.error.busy');
  } finally {
    if (counted) await settle(database, { day, reserved, used, answered: Boolean(said) });
  }
  const values = { accountId: account, keySealed: seal(secret, PURPOSE, key), open: true, savedAt: now };
  await database.transaction(async (tx) => {
    await tx.insert(roxiMind).values({ ownerUserId: founder.userId, ...values }).onConflictDoUpdate({ target: roxiMind.ownerUserId, set: values });
    await recordAudit(tx, { actorType: 'admin', actorUserId: founder.userId, action: 'roxi_mind.key_saved', subjectType: 'user', subjectId: founder.userId });
  });
  return { said };
}

export async function openMind(database: Database, who: AuthContext | null, open: boolean): Promise<void> {
  const founder = await requireFounder(database, who);
  await database.transaction(async (tx) => {
    const changed = await tx.update(roxiMind).set({ open }).where(eq(roxiMind.ownerUserId, founder.userId)).returning({ id: roxiMind.ownerUserId });
    if (changed.length) await recordAudit(tx, { actorType: 'admin', actorUserId: founder.userId, action: open ? 'roxi_mind.opened' : 'roxi_mind.closed', subjectType: 'user', subjectId: founder.userId });
  });
}

export async function forgetMindKey(database: Database, who: AuthContext | null): Promise<void> {
  const founder = await requireFounder(database, who);
  await database.transaction(async (tx) => {
    const gone = await tx.delete(roxiMind).where(eq(roxiMind.ownerUserId, founder.userId)).returning({ id: roxiMind.ownerUserId });
    if (gone.length) await recordAudit(tx, { actorType: 'admin', actorUserId: founder.userId, action: 'roxi_mind.key_removed', subjectType: 'user', subjectId: founder.userId });
  });
}
