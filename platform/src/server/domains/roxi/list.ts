import 'server-only';
import { createHash } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { serverEnv } from '@/config/env';
import type { Database, Executor } from '@/server/db/client';
import { roxiLists } from '@/server/db/schema';
import { DomainError } from '@/server/errors';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { joinLists, NO_LIST, readList, type List } from './writing/list';

/**
 * Where a member's shopping list is kept (docs/roxi/LIST.md). It is one for all of their telephones, and it is written on in
 * places without signal: when two wrote on it at once, both are joined, because a thing too many is crossed out and a
 * thing that was lost is not bought.
 */
const PURPOSE = 'roxi.list';
const keys = () => { const env = serverEnv(); return [usableKey(env.ROXI_KEY), usableKey(env.ROXI_KEY_PREVIOUS)] as const; };
/** Tells one member's list from another's on a telephone that both use, without saying who they are. */
export const markOfMember = (userId: string): string => createHash('sha256').update(`${PURPOSE}:${userId}`).digest('hex').slice(0, 12);
export type Kept = { list: List; version: number };

const opened = (sealed: string): List => { try { return readList(JSON.parse(unsealAny([...keys()], PURPOSE, sealed))); } catch { return NO_LIST; } };
export async function memberList(executor: Executor, userId: string): Promise<Kept> {
  const [row] = await executor.select().from(roxiLists).where(eq(roxiLists.userId, userId)).limit(1);
  return row ? { list: opened(row.bodySealed), version: row.version } : { list: NO_LIST, version: 0 };
}

/** `since`: the version they had when they began to write. */
export async function keepList(database: Database, userId: string, change: (now: List) => List, since?: number): Promise<Kept> {
  const [current] = keys();
  if (!current) throw new DomainError('integration_unconfigured', 'roxi.memory.error.unavailable');
  return database.transaction(async (tx) => {
    // One at a time for each member, also for the first list.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`roxi.list:${userId}`}))`);
    const { list: now, version } = await memberList(tx, userId);
    const next = change(now);
    const list = since === undefined || since === version ? next : joinLists(next, now);
    const row = { bodySealed: seal(current, PURPOSE, JSON.stringify(list)), version: version + 1, updatedAt: new Date() };
    await tx.insert(roxiLists).values({ userId, ...row }).onConflictDoUpdate({ target: roxiLists.userId, set: row });
    return { list, version: row.version };
  });
}
