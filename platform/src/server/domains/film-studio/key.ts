import 'server-only';
import { eq } from 'drizzle-orm';
import { serverEnv } from '@/config/env';
import type { Database, Executor } from '@/server/db/client';
import { filmKeys, users } from '@/server/db/schema';
import { errors } from '@/server/errors';
import type { AuthContext } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { isFounderRow, requireFounder } from './access';
import { keyIn, type Fetcher, type Line } from './higgsfield';

/**
 * Where the provider's key is kept.
 *
 * The founder can give it on the studio's page. It is then sealed (AES-256-GCM)
 * with a secret that lives only in the server's environment, so the database
 * alone gives nobody a key, and it is never read back to the page: only when
 * it was saved. A key in the environment works too; the one given on the page
 * is the newer decision, so it goes first.
 */
const PURPOSE = 'film-studio.higgsfield';
const sealer = () => usableKey(serverEnv().ROXI_KEY);

async function savedKey(executor: Executor): Promise<{ key: string | null; savedAt: Date } | null> {
  // Of the founder's account, and of no other: a key that somebody left before is not used.
  const [row] = await executor.select({ sealed: filmKeys.keySealed, savedAt: filmKeys.savedAt }).from(filmKeys).innerJoin(users, eq(users.id, filmKeys.ownerUserId)).where(isFounderRow()).limit(1);
  if (!row) return null;
  try {
    return { key: keyIn(unsealAny([sealer(), usableKey(serverEnv().ROXI_KEY_PREVIOUS)], PURPOSE, row.sealed)), savedAt: row.savedAt };
  } catch {
    // Sealed with a secret that is gone: it has to be given again.
    return { key: null, savedAt: row.savedAt };
  }
}

/** The way to the provider, or null while there is no key. */
export async function lineTo(executor: Executor, fetcher: Fetcher): Promise<Line | null> {
  const key = (await savedKey(executor))?.key ?? keyIn(serverEnv().HIGGSFIELD_API_KEY);
  return key ? { key, fetcher } : null;
}

/** What the page may know: whether one can be saved here, and since when one is. Never the key. */
export async function keyState(executor: Executor): Promise<{ canSave: boolean; savedAt: string | null }> {
  return { canSave: sealer() !== null, savedAt: (await savedKey(executor))?.savedAt.toISOString() ?? null };
}

/** Kept only once the provider was asked about it: `check` throws when it does not take the key. */
export async function saveKey(database: Database, who: AuthContext | null, raw: string, check: (line: Line) => Promise<unknown>, fetcher: Fetcher = fetch): Promise<void> {
  const founder = await requireFounder(database, who);
  const secret = sealer();
  if (!secret) throw errors.validation('film.error.key_box');
  const key = keyIn(raw);
  if (!key) throw errors.validation('film.error.key_shape');
  await check({ key, fetcher });
  const values = { keySealed: seal(secret, PURPOSE, key), savedAt: new Date() };
  await database.transaction(async (tx) => {
    await tx.insert(filmKeys).values({ ownerUserId: founder.userId, ...values }).onConflictDoUpdate({ target: filmKeys.ownerUserId, set: values });
    await recordAudit(tx, { actorType: 'admin', actorUserId: founder.userId, action: 'film_studio.key_saved', subjectType: 'user', subjectId: founder.userId });
  });
}

export async function forgetKey(database: Database, who: AuthContext | null): Promise<void> {
  const founder = await requireFounder(database, who);
  await database.transaction(async (tx) => {
    const gone = await tx.delete(filmKeys).where(eq(filmKeys.ownerUserId, founder.userId)).returning({ id: filmKeys.ownerUserId });
    if (gone.length) await recordAudit(tx, { actorType: 'admin', actorUserId: founder.userId, action: 'film_studio.key_removed', subjectType: 'user', subjectId: founder.userId });
  });
}
