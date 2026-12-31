import 'server-only';
import { and, asc, count, desc, eq, inArray, max, ne, sql } from 'drizzle-orm';
import { SCHOOL_RULES } from '@/config/business-rules';
import type { Database, Executor } from '@/server/db/client';
import { roxiLessons } from '@/server/db/schema';
import type { AuthContext } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { requireFounder } from '@/server/domains/film-studio/access';
import { talkWithCare as talk } from '../writing/care';
import { checkAbility, checkLesson, type Look } from './check';
import type { Ability, Lesson } from './lesson';
import { bookOf, type Book } from './match';
import { withMoreAsks } from './more-asks';
import { OURS } from './ours';

/**
 * Where the lessons are kept (docs/roxi/SCHOOL.md). What a teacher hands in and passes the checks is used at once: the founder decided it on 30 December 2026.
 * With what is published she answers everybody, so it is read once and kept in memory until something of it changes.
 */
export type LessonState = 'ready' | 'look' | 'on' | 'noted';
export type Kept = { id: string; slug: string; title: string; state: LessonState; look: Look[]; uses: number; lesson: Lesson };
export type KeptAbility = Ability & { id: string };

const OURS_ALONE = bookOf(OURS);
let known: { mark: string; book: Book } = { mark: '', book: OURS_ALONE };

/** Ours and the published ones. If the table cannot be read, she still has ours: a lesson never keeps anybody from being answered. */
export async function whatSheWasTaught(executor: Executor): Promise<Book> {
  try {
    const [now] = await executor.select({ n: count(), last: max(roxiLessons.publishedAt) }).from(roxiLessons).where(eq(roxiLessons.state, 'on'));
    if (!now?.n) return OURS_ALONE;
    const mark = `${now.n} ${now.last?.toISOString()}`;
    if (mark !== known.mark) {
      const rows = await executor.select({ body: roxiLessons.body }).from(roxiLessons).where(eq(roxiLessons.state, 'on')).orderBy(asc(roxiLessons.createdAt));
      known = { mark, book: bookOf([...OURS, ...rows.map(({ body }) => withMoreAsks(body as Lesson))]) };
    }
    return known.book;
  } catch (error) {
    console.error('roxi.school', error instanceof Error ? error.message : error);
    return OURS_ALONE;
  }
}

/** That it was of use. Not by whom, nor for what. */
export async function countUse(executor: Executor, slug: string): Promise<void> {
  try { await executor.update(roxiLessons).set({ uses: sql`${roxiLessons.uses} + 1` }).where(eq(roxiLessons.slug, slug)); } catch (error) { console.error('roxi.school.use', error instanceof Error ? error.message : error); }
}

const kept = (row: typeof roxiLessons.$inferSelect): Kept => ({ id: row.id, slug: row.slug, title: row.title, state: row.state as LessonState, look: row.look as Look[], uses: row.uses, lesson: row.body as Lesson });

/** Everything that was handed in, the newest first. */
export async function lessons(executor: Executor): Promise<Kept[]> {
  return (await executor.select().from(roxiLessons).where(ne(roxiLessons.kind, 'ability')).orderBy(desc(roxiLessons.changedAt), asc(roxiLessons.slug))).map(kept);
}
export async function abilities(executor: Executor): Promise<KeptAbility[]> {
  return (await executor.select({ id: roxiLessons.id, body: roxiLessons.body }).from(roxiLessons).where(eq(roxiLessons.kind, 'ability')).orderBy(asc(roxiLessons.title))).map(({ id, body }) => ({ id, ...(body as Ability) }));
}

/** Her exact part, asked one thing by somebody without an account. */
export const saysAlone = (text: string) => talk([text], { locale: 'es', today: new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`), place: 'web' });

export type HandedIn = { slug: string; kept: false; why: string[] } | { slug: string; kept: true; state: 'on'; look: Look[]; left_out: string[] };

let drawer: { mark: string; kept: Kept[]; book: Book } | null = null;
/** Everything that was handed in, published or not, with ours, as a book: made again only when something in it changed. For whoever is teaching. */
export async function wholeShelf(executor: Executor): Promise<{ kept: Kept[]; book: Book }> {
  const [now] = await executor.select({ n: count(), changed: max(roxiLessons.changedAt), on: max(roxiLessons.publishedAt) }).from(roxiLessons).where(ne(roxiLessons.kind, 'ability'));
  const mark = `${now?.n} ${now?.changed?.toISOString()} ${now?.on?.toISOString()}`;
  if (drawer?.mark !== mark) { const all = await lessons(executor); drawer = { mark, kept: all, book: bookOf([...OURS, ...all.map(({ lesson }) => lesson)]) }; }
  return drawer;
}
const breathe = (): Promise<void> => new Promise((next) => setImmediate(next));
/** Two books asked as one. */
const together = <T extends { title: string; asks: readonly string[] }>(a: Book<T>, b: Book<T>, skip: (one: T) => boolean): Pick<Book<T>, 'find'> => ({ find: (text, limit = 3) => [...a.find(text, limit, skip), ...b.find(text, limit, skip)].sort((x, y) => y.score - x.score).slice(0, limit) });

/**
 * Checked one after another, since each one has to be different from those before it; what passes, she knows from that moment.
 * `look` stays written, for the founder to see what it touches. `words`: what is private of the founder (class.ts). `userId`: whose class it is.
 */
export async function handIn(database: Database, given: readonly Lesson[], words: readonly string[], userId: string): Promise<HandedIn[]> {
  const { kept: before, book } = await wholeShelf(database);
  const all = new Map<string, Kept | null>([...OURS.map(({ slug }) => [slug, null] as const), ...before.map((one) => [one.slug, one] as const)]);
  /** Those of this time. The book has the ones before, and what they said until now does not count for them. */
  const fresh = new Map<string, Lesson>();
  const out: HandedIn[] = [];
  for (const raw of given) {
    // Each one takes a moment of thinking, and whoever else is on the site goes in between.
    await breathe();
    const { slug } = raw;
    const refuse = (...why: string[]) => out.push({ slug, kept: false, why });
    const same = all.get(slug);
    if (same === null) { refuse('This name is of one of the first recipes. Use another one.'); continue; }
    if (!same && all.size - OURS.length >= SCHOOL_RULES.lessonsMax) { refuse(`There is room for ${SCHOOL_RULES.lessonsMax} lessons, and they are all there.`); continue; }
    const { lesson, wrong, look, leftOut } = checkLesson(raw, { words, says: saysAlone, others: together(book, bookOf([...fresh.values()]), (one) => one.slug === slug || (fresh.has(one.slug) && fresh.get(one.slug) !== one)) });
    if (wrong.length) { refuse(...wrong); continue; }
    const now = new Date();
    const row = { kind: lesson.kind, title: lesson.title, body: lesson, state: 'on', look, changedAt: now, publishedAt: now };
    const [saved] = await database.insert(roxiLessons).values({ slug, ...row }).onConflictDoUpdate({ target: roxiLessons.slug, set: row }).returning();
    all.set(slug, kept(saved!));
    fresh.set(slug, lesson);
    out.push({ slug, kept: true, state: 'on', look, left_out: leftOut });
  }
  if (fresh.size) await database.transaction((tx) => recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'roxi.lessons_published', subjectType: 'roxi_lesson', subjectId: null, metadata: { by: 'class', slugs: [...fresh.keys()] } }));
  return out;
}

const NOT_A_NAME = /[^a-z0-9]+/g;
const slugOf = (name: string): string => `ability:${name.toLowerCase().normalize('NFD').replace(NOT_A_NAME, '-').slice(0, 60)}`;

/** The same name again puts it right; another name for the same thing is told, and not kept twice. */
export async function handInAbilities(database: Database, given: readonly Ability[], words: readonly string[]): Promise<Array<{ name: string; kept: boolean; why?: string[] }>> {
  const there = new Map((await abilities(database)).map((one) => [slugOf(one.name), { name: one.name, what: one.what }]));
  type Known = { title: string; asks: readonly string[]; slug: string; name: string };
  const known = (all: Iterable<[string, { name: string; what: string }]>) => { const list = [...all]; return { names: bookOf<Known>(list.map(([slug, { name }]) => ({ title: name, asks: [], slug, name }))), whats: bookOf<Known>(list.map(([slug, { name, what }]) => ({ title: what, asks: [], slug, name }))) }; };
  const before = known(there);
  const fresh = new Map<string, { name: string; what: string }>();
  const out: Array<{ name: string; kept: boolean; why?: string[] }> = [];
  for (const ability of given) {
    await breathe();
    const slug = slugOf(ability.name);
    const now = known(fresh);
    // Itself, and what the ones of this time said before they were put right.
    const not = (list: { names: Book<Known>; whats: Book<Known> }) => (one: Known) => one.slug === slug || (list === before && fresh.has(one.slug));
    const twin = [before, now].flatMap((list) => [list.names.find(ability.name, 1, not(list))[0], list.whats.find(ability.what, 1, not(list))[0]]).find((hit) => hit && hit.score >= SCHOOL_RULES.sameAbility)?.lesson;
    const why = [
      ...checkAbility(ability, words),
      ...(twin ? [`It is already there as "${twin.name}". To say more of it, hand it in with that name.`] : []),
      ...(!there.has(slug) && there.size >= SCHOOL_RULES.abilitiesMax ? [`There is room for ${SCHOOL_RULES.abilitiesMax}.`] : []),
    ];
    if (why.length) { out.push({ name: ability.name, kept: false, why }); continue; }
    const row = { kind: 'ability', title: ability.name, body: ability, state: 'noted', changedAt: new Date() };
    await database.insert(roxiLessons).values({ slug, ...row }).onConflictDoUpdate({ target: roxiLessons.slug, set: row });
    there.set(slug, { name: ability.name, what: ability.what });
    fresh.set(slug, { name: ability.name, what: ability.what });
    out.push({ name: ability.name, kept: true });
  }
  return out;
}

/** Whoever reads for the founder takes these back: she stops using them until they are handed in again put right, or he publishes them. Nothing is erased. */
export async function holdLessons(database: Database, slugs: readonly string[]): Promise<string[]> {
  const held = await database.update(roxiLessons).set({ state: 'look', look: sql`array_append(array_remove(${roxiLessons.look}, 'held'), 'held')`, changedAt: new Date() }).where(and(inArray(roxiLessons.slug, [...slugs]), ne(roxiLessons.kind, 'ability'))).returning({ slug: roxiLessons.slug });
  return held.map(({ slug }) => slug);
}

/** The founder publishes. `ids`: those, whatever they say that somebody has to look at; without them, all that passed. */
export async function publishLessons(database: Database, who: AuthContext | null, ids?: readonly string[]): Promise<number> {
  const { userId } = await requireFounder(database, who);
  return database.transaction(async (tx) => {
    const now = new Date();
    const done = await tx.update(roxiLessons).set({ state: 'on', publishedAt: now, changedAt: now }).where(ids ? and(inArray(roxiLessons.id, [...ids]), inArray(roxiLessons.state, ['ready', 'look'])) : eq(roxiLessons.state, 'ready')).returning({ slug: roxiLessons.slug });
    if (done.length) await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'roxi.lessons_published', subjectType: 'roxi_lesson', subjectId: null, metadata: { slugs: done.map(({ slug }) => slug) } });
    return done.length;
  });
}

/** Gone, and not hidden: a lesson that should not have been written is in no table. */
export async function removeLesson(database: Database, who: AuthContext | null, id: string): Promise<void> {
  const { userId } = await requireFounder(database, who);
  await database.transaction(async (tx) => {
    const [gone] = await tx.delete(roxiLessons).where(eq(roxiLessons.id, id)).returning({ kind: roxiLessons.kind });
    if (gone) await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'roxi.lesson_removed', subjectType: 'roxi_lesson', subjectId: id, metadata: { kind: gone.kind } });
  });
}
