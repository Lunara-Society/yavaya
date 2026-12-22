import { shapeOf } from './shapes.ts';

/** A name as it is written: only its letters, and each of its words with a capital. */
/** What stands between words. Matches " "; rejects "a". Tester: https://regex101.com/?flavor=javascript&regex=%5Cs%2B */
const SPACES = /\s+/;
/** Said small, inside a name: "María de los Ángeles". */
const SMALL = new Set(['de', 'del', 'la', 'las', 'los', 'y']);
/** Nobody is called by more than this; a phrase that was heard by mistake is. */
const MOST = 5;
export const wordsIn = (name: string): string[] => name.split(SPACES).filter(Boolean);
export function nameOf(text: string): string {
  return wordsIn(text.toLowerCase()).map((word) => [...word].filter((letter) => shapeOf(letter)).join('')).filter(Boolean).slice(0, MOST)
    .map((word, i) => (i > 0 && SMALL.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1))).join(' ');
}
