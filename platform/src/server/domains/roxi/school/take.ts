import 'server-only';
import type { z } from 'zod';
import type { Database } from '@/server/db/client';
import { privateWords } from './class';
import { abilitySchema, lessonSchema, type Ability, type Lesson } from './lesson';
import { handIn, handInAbilities, type HandedIn } from './store';

/** One lesson with a mistake in its shape does not send back the nine that came with it: each has its own answer. */
const whyNot = (error: z.ZodError): string[] => error.issues.slice(0, 6).map(({ path, message }) => `${path.length ? `"${path.join('.')}": ` : ''}${message}`);
const nameOf = (one: unknown, key: string): string => { const name = typeof one === 'object' && one ? (one as Record<string, unknown>)[key] : null; return typeof name === 'string' ? name.slice(0, 80) : '?'; };

/** Lessons as they came. The answers are in the order in which they were given. */
export async function takeLessons(database: Database, userId: string, given: readonly unknown[]): Promise<HandedIn[]> {
  const read = given.map((one) => lessonSchema.safeParse(one));
  const good = read.flatMap(({ data }) => (data ? [data as Lesson] : []));
  const done = good.length ? await handIn(database, good, await privateWords(database, userId), userId) : [];
  return read.map(({ error }, i) => (error ? { slug: nameOf(given[i], 'slug'), kept: false, why: whyNot(error) } : done.shift()!));
}

const ONLY_WORDS = 'This needs nothing but words, so Roxi can really do it: hand it in as a recipe or an answer with teach_lessons. An ability is only a note for the team.';
export type TakenAbility = { name: string; kept: boolean; why?: string[] };
export async function takeAbilities(database: Database, userId: string, given: readonly unknown[]): Promise<TakenAbility[]> {
  const read = given.map((one, i): { ability?: Ability; no?: TakenAbility } => {
    const { data, error } = abilitySchema.safeParse(one);
    if (error) return { no: { name: nameOf(given[i], 'name'), kept: false, why: whyNot(error) } };
    return data.needs.every((need) => need === 'words') ? { no: { name: data.name, kept: false, why: [ONLY_WORDS] } } : { ability: data };
  });
  const good = read.flatMap(({ ability }) => (ability ? [ability] : []));
  const done = good.length ? await handInAbilities(database, good, await privateWords(database, userId)) : [];
  return read.map(({ no }) => no ?? done.shift()!);
}
