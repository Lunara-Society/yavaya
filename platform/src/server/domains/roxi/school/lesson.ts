import { z } from 'zod';

/**
 * What a teacher can put into Roxi (docs/roxi/SCHOOL.md). She has no model of her own to train, so what she is taught has a
 * shape that she can use by herself, for nothing and always in the same way:
 *
 * - an answer: how people ask for it, and what she says;
 * - a recipe: a few short questions, one at a time, and a text that comes out with the answers in it, in several versions;
 * - an ability: what the teacher can do that is neither of those. She does not use it. It is what to build next.
 */
export const GROUPS = ['selling', 'social', 'work', 'study', 'messages', 'home', 'family', 'phone', 'creative'] as const;
export type Group = (typeof GROUPS)[number];
export const NEEDS = ['words', 'internet', 'pictures', 'sound', 'computer', 'account', 'money'] as const;

/** "video-para-vender". Rejects "Video para vender". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Ba-z0-9%5D%2B%28%3F%3A-%5Ba-z0-9%5D%2B%29%2A%24 */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** The name of an answer inside a recipe: "producto", "a_quien". Rejects "¿Qué vendes?". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Ba-z%5D%5Ba-z_%5D%7B1%2C19%7D%24 */
const KEY = /^[a-z][a-z_]{1,19}$/;
/** A day: "2026-12-26". Rejects "26/12/2026". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24 */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const said = (most: number, least = 2) => z.string().trim().min(least).max(most);
const slug = z.string().max(60).regex(SLUG, 'small letters, digits and dashes, as "video-para-vender"');
const asks = z.array(said(120, 3)).min(4).max(40);
const sources = z.array(z.object({ name: said(80), url: z.url({ protocol: /^https$/ }).max(300) })).max(4);

const common = { slug, title: said(70, 4), group: z.enum(GROUPS), asks };
export const answerSchema = z.object({
  kind: z.literal('answer'),
  ...common,
  lines: z.array(said(280)).min(1).max(4),
  steps: z.array(said(240)).min(2).max(9).optional(),
  sources: sources.optional(),
  /** The day that the sources were read. */
  read: z.string().regex(DAY).optional(),
});
export const questionSchema = z.object({
  key: z.string().regex(KEY, 'small letters and "_"'),
  ask: said(140, 5),
  example: said(90).optional(),
  options: z.array(said(40, 1)).min(2).max(5).optional(),
  /** The name of somebody or of a business keeps its capital in the middle of a sentence. The rest loses the one that a telephone puts. */
  name: z.boolean().optional(),
  /** They may leave it: every line of the text that has it goes too. */
  optional: z.boolean().optional(),
});
export const recipeSchema = z.object({
  kind: z.literal('recipe'),
  ...common,
  questions: z.array(questionSchema).min(1).max(6),
  results: z.array(said(1800, 20)).min(1).max(6),
  tip: said(240).optional(),
});
export const lessonSchema = z.discriminatedUnion('kind', [answerSchema, recipeSchema]);
export const abilitySchema = z.object({ name: said(80, 3), what: said(400, 10), needs: z.array(z.enum(NEEDS)).min(1), how: said(1200, 5).optional() });

export type Question = z.infer<typeof questionSchema>;
export type AnswerLesson = z.infer<typeof answerSchema>;
export type RecipeLesson = z.infer<typeof recipeSchema>;
export type Lesson = AnswerLesson | RecipeLesson;
export type Ability = z.infer<typeof abilitySchema>;

/** What stands in a text for an answer. Matches "{producto}"; rejects "{ producto }". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5C%7B%28%5Ba-z%5D%5Ba-z_%5D%7B1%2C19%7D%29%5C%7D */
export const PLACE = /\{([a-z][a-z_]{1,19})\}/g;
export const placesIn = (text: string): string[] => [...text.matchAll(PLACE)].map(([, key]) => key!);

/** Before a word that begins a sentence: the start, a new line, or ". ", "¡", "¿". Not after ":", where Spanish goes on in small letters. Matches "Vendo pan. " and "¡"; rejects "Precio: ". Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3A%5E%7C%5B%5Cn%C2%A1%C2%BF%5D%7C%5B.%21%3F%5D%5Cs%2B%29%5B%22%C2%AB%5D%3F%24 */
const BEGINS = /(?:^|[\n¡¿]|[.!?]\s+)["«]?$/;
/** Only its first letter is a capital, as a telephone writes it: "Nacatamales". Rejects "DUI" and "iPhone". Tester: https://regex101.com/?flavor=javascript&flags=u&regex=%5E%5Cp%7BLu%7D%28%3F%3D%5Cp%7BLl%7D%7C%5Cs%7C%24%29 */
const CAPITAL = /^\p{Lu}(?=\p{Ll}|\s|$)/u;
/** More than two empty lines together, after some of them went. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cn%7B3%2C%7D */
const GAPS = /\n{3,}/g;

/** The text with their answers in it. A line that needed one they did not give is left out whole: nobody sends "Vendo ___". */
export function fill(template: string, questions: readonly Question[], answers: Readonly<Record<string, string>>): string {
  const names = new Set(questions.filter(({ name }) => name).map(({ key }) => key));
  return template
    .split('\n')
    .filter((line) => placesIn(line).every((key) => answers[key]))
    .map((line) => line.replace(PLACE, (_, key: string, at: number) => {
      const given = answers[key]!;
      const starts = BEGINS.test(line.slice(0, at));
      return starts ? given[0]!.toLocaleUpperCase('es') + given.slice(1) : names.has(key) ? given : given.replace(CAPITAL, (letter) => letter.toLocaleLowerCase('es'));
    }))
    .join('\n').replace(GAPS, '\n\n').trim();
}
