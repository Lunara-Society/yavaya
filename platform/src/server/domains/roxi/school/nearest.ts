import { thinksAbout } from '../mind/prompt';
import { guideOf, INTENTS, PHRASES } from '../writing/intents';
import type { Lesson } from './lesson';
import { bookOf, type Book } from './match';

/**
 * Which lesson somebody means when they use none of the words of its ways of asking: "quiero medir el hueco donde va el
 * ropero" is "Tomar medidas del espacio para un mueble" (writing/meaning.ts). What she does by herself is asked the same,
 * so that a lesson only answers what is nearer to it than to any of that. The numbers were chosen with the first questions
 * of tests/fixtures/roxi-lessons-asked.ts and measured with the last ones (docs/roxi/WRITING.md).
 */

/** Near enough to go ahead when it is clearly the nearest, and near enough even if another one is almost as near. */
export const [MEANS, MEANS_THE_SAME] = [0.6, 0.82];
const CLEARLY = 0.08;
/** Its words said that it is this one. To trust them: near enough, or a little less when no other is near; and enough nearer than what she does by herself. */
const [AGREES, AGREES_ALONE, OTHERS_FAR] = [0.65, 0.5, 0.1];
const OVER_HERS = { recipe: 0.05, answer: 0.1 } as const;
/** Near enough to ask "is it this?", and as many as they read at a glance. Among thousands of ways of asking there is always one a little near: under this, it would look silly. */
export const IS_IT_THIS = 0.42;
const AT_A_GLANCE = 3;
/** Much further than the first one, it only gets in the way. */
const FAR_BEHIND = 0.2;

/** What a guide of hers tells how to write. A recipe writes it, and that is what they came for. */
const WRITTEN: ReadonlySet<string> = new Set(['write_letter', 'write_message', 'hard_talk', 'poem', 'reply_buyer', 'unhappy_customer']);
/** So these give way to a recipe; and any guide that is about how to think of something, a little, to any lesson. */
const [TO_A_RECIPE, TO_A_LESSON] = [0.4, 0.1];
/** Whether it is about somebody's body is told elsewhere (writing/care.ts), and what is near to an illness by its words may be near to anything. */
const TOLD_ELSEWHERE = 'health';
type Hers = { title: string; asks: readonly string[]; thinks: boolean };
let hers: Book<Hers> | null = null;
const ownOf = (): Book<Hers> => (hers ??= bookOf(INTENTS.filter((what) => what !== TOLD_ELSEWHERE).map((what) => ({ title: what, asks: PHRASES[what]!.split('|'), thinks: thinksAbout(guideOf(what) ?? undefined) }))));
/** As many of hers as can still be the nearest once some gave way. */
const SOME = 8;
const nearestOwn = (text: string, recipe: boolean): number => Math.max(0, ...ownOf().means(text, SOME).map(({ lesson: { title, thinks }, score }) => score - (recipe && WRITTEN.has(title) ? TO_A_RECIPE : thinks || WRITTEN.has(title) ? TO_A_LESSON : 0)));

export type Meant = {
  /** Clear enough to go ahead. */
  lesson: Lesson | null;
  /** What it may be, the nearest first. */
  near: readonly Lesson[];
  /** How near the first one is. */
  score: number;
  /** How much nearer the first one is than anything that she does by herself. Below 0, it is hers. */
  over: number;
};
export function meant(book: Book, text: string): Meant {
  const [first, ...rest] = book.means(text, AT_A_GLANCE);
  if (!first) return { lesson: null, near: [], score: 0, over: 0 };
  const clear = first.score >= MEANS_THE_SAME || (first.score >= MEANS && first.score - (rest[0]?.score ?? 0) >= CLEARLY);
  return {
    lesson: clear ? first.lesson : null,
    near: [first, ...rest].filter(({ score }) => score >= IS_IT_THIS && score >= first.score - FAR_BEHIND).map(({ lesson }) => lesson),
    score: first.score,
    over: first.score - nearestOwn(text, first.lesson.kind === 'recipe'),
  };
}

/** Found by its words, is it also the one that they mean? "Dónde enseñan mecánica" has the words of "cuánto dura y qué enseñan". Without the table of meanings, its words are enough. */
export function agrees(book: Book, text: string, lesson: Lesson): boolean {
  const [first, second] = book.means(text, 2);
  if (!first) return true;
  const near = first.score >= AGREES || (first.score >= AGREES_ALONE && first.score - (second?.score ?? 0) >= OTHERS_FAR);
  return first.lesson === lesson && near && meant(book, text).over >= OVER_HERS[lesson.kind];
}
