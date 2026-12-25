import 'server-only';
import { createHmac } from 'node:crypto';
import { and, arrayOverlaps, count, eq, gt, gte, isNotNull, lt, notExists, or, sql } from 'drizzle-orm';
import { SHIELD_RULES } from '@/config/business-rules';
import { serverEnv } from '@/config/env';
import type { Database, Executor } from '@/server/db/client';
import { shieldMessages, shieldPeople } from '@/server/db/schema';
import { IN_COMMON, prints } from './writing/alike';
import type { Checked, Sign } from './writing/scam';

/**
 * "El escudo de todos" (docs/roxi/SHIELD.md): when the same suspicious message was brought by several people, the next one is
 * told. It is what warns of a trick that scam.ts has never seen.
 *
 * What is kept cannot be read: numbers of the words, sealed; and who brought it, sealed together with the message. Nor can it
 * be asked: whoever sends somebody a message and then brings it here himself, to find out whether they asked about it, gets no
 * answer, because she only speaks when there are several and nobody knows from how many on.
 */
export type Crowd = { people: 'some' | 'many'; asks?: 'money' | 'code' };
export type Told = 'money' | 'code' | 'nothing';

const DAY = 86_400_000;
/** Of everybody: that two messages lead there says nothing of them. */
const EVERYBODYS = new Set('google.com docs.google.com drive.google.com forms.gle goo.gl maps.app.goo.gl youtube.com youtu.be facebook.com m.facebook.com fb.com fb.me fb.watch instagram.com tiktok.com vm.tiktok.com whatsapp.com chat.whatsapp.com wa.me t.me telegram.me x.com twitter.com t.co gmail.com hotmail.com outlook.com yahoo.com yahoo.es icloud.com yavaya.lat'.split(' '));
/** What a message tries: the first of these that it has a sign of. Its page has one plate for each (app/roxi/escudo). */
const TRIES = [['code', ['code', 'secret']], ['new_number', ['new_number']], ['prize', ['prize']], ['parcel', ['parcel']], ['job', ['job']], ['loan', ['loan']], ['threat', ['threat']], ['unseen', ['unseen']], ['sure_gain', ['sure_gain', 'invest']], ['problem', ['problem']]] as const satisfies ReadonlyArray<readonly [Sign, readonly Sign[]]>;
export type Kind = (typeof TRIES)[number][0];
export const KINDS: readonly Kind[] = TRIES.map(([kind]) => kind);
export const kindOf = (signs: readonly Sign[]): Kind | null => TRIES.find(([, ones]) => ones.some((sign) => signs.includes(sign)))?.[0] ?? null;

const seal = (what: string): string => createHmac('sha256', serverEnv().SIGNAL_PEPPER).update(`shield v1|${what}`, 'utf8').digest('base64url').slice(0, 22);
const since = (days: number, now: Date): Date => new Date(now.getTime() - days * DAY);
/** From how many others on she speaks of this message. Always the same for it, and nobody outside can work it out. */
export function enough(messageId: string): number {
  const { fewestOthers, mostOthers } = SHIELD_RULES;
  return fewestOthers + (createHmac('sha256', serverEnv().SIGNAL_PEPPER).update(`shield enough|${messageId}`).digest()[0]! % (mostOthers - fewestOthers + 1));
}

/** The one it is almost the same as, and the marks of this one. */
async function same(executor: Executor, message: string, { site: host }: Checked, now: Date): Promise<{ id: string | null; marks: string[]; site: string | null }> {
  const marks = prints(message).map(seal);
  const plainHost = host?.replace('www.', '');
  const site = plainHost && !EVERYBODYS.has(plainHost) ? seal(`site|${plainHost}`) : null;
  if (!marks.length && !site) return { id: null, marks, site };
  const near = await executor
    .select({ id: shieldMessages.id, marks: shieldMessages.marks, site: shieldMessages.site })
    .from(shieldMessages)
    .where(and(gte(shieldMessages.lastAt, since(SHIELD_RULES.keepDays, now)), or(...(marks.length ? [arrayOverlaps(shieldMessages.marks, marks)] : []), ...(site ? [eq(shieldMessages.site, site)] : []))))
    .limit(50);
  const common = (one: { marks: string[]; site: string | null }) => one.marks.filter((mark) => marks.includes(mark)).length + (site && one.site === site ? marks.length + 1 : 0);
  const [best] = near.map((one) => ({ id: one.id, common: common(one) })).filter((one) => one.common >= IN_COMMON).sort((a, b) => b.common - a.common);
  return { id: best?.id ?? null, marks, site };
}

/**
 * Somebody brought a message: it is counted once for each person, and she hears of the others. `told`: what they answered that
 * it asks for. It never keeps anybody from being answered.
 */
export async function bring(executor: Executor, { message, checked, person, told }: { message: string; checked: Checked; person: string; told?: Told }, now = new Date()): Promise<Crowd | null> {
  // A code of their own is nobody else's message.
  if (checked.level === 'yours') return null;
  try {
    const { id: known, marks, site } = await same(executor, message, checked, now);
    if (!marks.length && !site) return null;
    const kind = kindOf(checked.signs);
    const id = known ?? (await executor.insert(shieldMessages).values({ marks, site, kind, lastAt: now }).returning({ id: shieldMessages.id }))[0]!.id;
    const who = seal(`${person}|${id}`);
    await executor.insert(shieldPeople).values({ messageId: id, who, told: told ?? null, at: now })
      .onConflictDoUpdate({ target: [shieldPeople.messageId, shieldPeople.who], set: { at: now, ...(told ? { told } : {}) } });
    if (known) await executor.update(shieldMessages).set({ lastAt: now, ...(kind ? { kind: sql`coalesce(${shieldMessages.kind}, ${kind})` } : {}) }).where(eq(shieldMessages.id, id));

    const asked = (what: Told) => sql<number>`(count(*) filter (where ${shieldPeople.told} = ${what}))::int`;
    const [others] = await executor.select({ all: count(), money: asked('money'), code: asked('code') }).from(shieldPeople)
      .where(and(eq(shieldPeople.messageId, id), sql`${shieldPeople.who} <> ${who}`, gte(shieldPeople.at, since(SHIELD_RULES.keepDays, now))));
    if (!others || others.all < enough(id)) return null;
    const asks = others.code >= SHIELD_RULES.sayWhatItAsks ? 'code' as const : others.money >= SHIELD_RULES.sayWhatItAsks ? 'money' as const : undefined;
    return { people: others.all >= SHIELD_RULES.many ? 'many' : 'some', ...(asks ? { asks } : {}) };
  } catch (error) {
    console.error('roxi.shield', error instanceof Error ? error.message : error);
    return null;
  }
}

/** What goes around these days: kinds of messages, never one of them. */
export async function around(executor: Executor, now = new Date()): Promise<Kind[]> {
  try {
    const people = count();
    const rows = await executor.select({ kind: shieldMessages.kind, people }).from(shieldPeople).innerJoin(shieldMessages, eq(shieldMessages.id, shieldPeople.messageId))
      .where(and(gte(shieldPeople.at, since(SHIELD_RULES.recentDays, now)), isNotNull(shieldMessages.kind))).groupBy(shieldMessages.id, shieldMessages.kind)
      // What a single person brought does not go around: somebody playing could not make her warn everybody.
      .having(gt(people, 1));
    const often = (kind: Kind) => rows.filter((row) => row.kind === kind).reduce((sum, row) => sum + row.people, 0);
    return KINDS.map((kind) => ({ kind, often: often(kind) })).filter((one) => one.often >= SHIELD_RULES.fewestAround).sort((x, y) => y.often - x.often).slice(0, SHIELD_RULES.shownAround).map(({ kind }) => kind);
  } catch (error) {
    console.error('roxi.shield.around', error instanceof Error ? error.message : error);
    return [];
  }
}

export async function shieldUpkeep(database: Database, now = new Date()): Promise<{ erased: number }> {
  const old = since(SHIELD_RULES.keepDays, now);
  await database.delete(shieldPeople).where(lt(shieldPeople.at, old));
  const gone = await database.delete(shieldMessages)
    .where(and(lt(shieldMessages.lastAt, old), notExists(database.select({ one: sql`1` }).from(shieldPeople).where(eq(shieldPeople.messageId, shieldMessages.id))))).returning({ id: shieldMessages.id });
  return { erased: gone.length };
}
