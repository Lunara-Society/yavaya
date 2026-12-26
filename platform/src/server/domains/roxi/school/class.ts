import 'server-only';
import { and, arrayContains, desc, eq, gt, isNull, lt } from 'drizzle-orm';
import { SCHOOL_RULES } from '@/config/business-rules';
import { TEACH_SCOPE } from '@/config/connect';
import type { Database, Executor } from '@/server/db/client';
import { connectKeys, users } from '@/server/db/schema';
import type { AuthContext } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { KEY_START } from '@/server/domains/connect/keys';
import { requireFounder } from '@/server/domains/film-studio/access';
import { generateToken, sha256 } from '@/server/security/crypto';
import { plain } from '../guides/listen';

/**
 * The class (docs/roxi/SCHOOL.md): the founder opens it and gets a key for his teacher. The key is the class: while it lives,
 * lessons come in; when he closes it, when the teacher says that it is done, or after some days, the key is erased and there is
 * nothing left to come in by. It never opens anything else: with it, nobody sees a listing, a name or a word of his.
 */
const DAY = 86_400_000;
const NAME = 'Maestro de Roxi';
const ofTeachers = (userId: string) => and(eq(connectKeys.userId, userId), arrayContains(connectKeys.scopes, [TEACH_SCOPE]));

export type ClassNow = { until: Date; since: Date; lastUsedAt: Date | null };
export async function classNow(executor: Executor, userId: string, now = new Date()): Promise<ClassNow | null> {
  const [key] = await executor.select({ until: connectKeys.expiresAt, since: connectKeys.createdAt, lastUsedAt: connectKeys.lastUsedAt }).from(connectKeys).where(and(ofTeachers(userId), isNull(connectKeys.revokedAt), gt(connectKeys.expiresAt, now))).orderBy(desc(connectKeys.createdAt)).limit(1);
  return key?.until ? { ...key, until: key.until } : null;
}

/** One class at a time: opening it again ends the one before. The whole key is said only here. */
export async function openClass(database: Database, who: AuthContext | null, now = new Date()): Promise<string> {
  const { userId } = await requireFounder(database, who);
  const key = `${KEY_START}${generateToken()}`;
  await database.transaction(async (tx) => {
    await tx.delete(connectKeys).where(ofTeachers(userId));
    const [row] = await tx.insert(connectKeys).values({ userId, name: NAME, keyHash: sha256(key), ending: key.slice(-4), scopes: [TEACH_SCOPE], expiresAt: new Date(now.getTime() + SCHOOL_RULES.openDays * DAY) }).returning({ id: connectKeys.id });
    await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'roxi.class_opened', subjectType: 'connect_key', subjectId: row!.id });
  });
  return key;
}

/** `by`: himself on his page, or the teacher, who is done. */
export async function closeClass(database: Database, userId: string, by: 'founder' | 'teacher'): Promise<boolean> {
  return database.transaction(async (tx) => {
    const gone = await tx.delete(connectKeys).where(ofTeachers(userId)).returning({ id: connectKeys.id });
    if (gone.length) await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'roxi.class_closed', subjectType: 'connect_key', subjectId: gone[0]!.id, metadata: { by } });
    return gone.length > 0;
  });
}

/** Keys of classes that ended by themselves. */
export async function schoolUpkeep(database: Database, now = new Date()): Promise<number> {
  return (await database.delete(connectKeys).where(lt(connectKeys.expiresAt, now)).returning({ id: connectKeys.id })).length;
}

/** Shorter than this, a name is also a word of every day. */
const A_NAME = 4;
const OURS = new Set(['yavaya', 'roxi', 'admin', 'info', 'hola', 'contacto', 'equipo']);
/** Not a letter nor a digit. Matches "." in "ana.lopez"; rejects "a". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5Ea-z0-9%5D%2B */
const APART = /[^a-z0-9]+/g;
/** What is private of the founder's and we know: his name and his mail. A lesson that has it is refused, and nobody is told which word it was. */
export async function privateWords(executor: Executor, userId: string): Promise<string[]> {
  const [him] = await executor.select({ email: users.email, name: users.displayName }).from(users).where(eq(users.id, userId)).limit(1);
  if (!him) return [];
  const mail = plain(him.email.split('@')[0]!);
  return [...new Set([mail, ...mail.split(APART), ...plain(him.name).split(APART)])].filter((word) => word.length >= A_NAME && !OURS.has(word));
}
