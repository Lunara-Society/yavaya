import { plain } from '../guides/listen';

/** A sentence as its own words: what talk.ts, ad.ts and notebook.ts cut names, places and things out of. */

/** Words as they were written, accents and all, one for each piece of read.ts. Matches "mañana", "5:30", "7½" and "%"; rejects "¿". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5Cd%5B%5Cd.%2C%3A%2F%5D%2A%5B%C2%BC%C2%BD%C2%BE%5D%3F%7C%5B%C2%BC%C2%BD%C2%BE%5D%7C%5Cp%7BL%7D%2B%7C%5B%24%25%5D */
const WORD = /\d[\d.,:/]*[¼½¾]?|[¼½¾]|\p{L}+|[$%]/gu;
export const words = (text: string): string[] => text.normalize('NFC').match(WORD) ?? [];
/** Only digits. Matches "2015"; rejects "32a". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%2B%24 */
export const DIGITS = /^\d+$/;
export const capital = (text: string): string => (text ? text[0]!.toLocaleUpperCase('es') + text.slice(1) : '');

/** After "en", and it is not a place. */
const NOWHERE = new Set(['venta', 'linea', 'oferta', 'alquiler', 'yavaya', 'la', 'mi', 'el', 'buen', 'cuanto', 'que', 'dolares', 'casa']);
/** Where a place stops: "en Granada por 200 dólares". */
const AFTER_PLACE = new Set(['por', 'para', 'que', 'a', 'con', 'de', 'menos', 'hasta', 'cerca', 'y', 'o', 'pero', 'barato', 'barata', 'usado', 'usada', 'for', 'under']);
const LONGEST_PLACE = 4;

/** "En León", "soy de Estelí", and not "en menos de 500 dólares": from which word to which other, and the name. `not`: what else is no place here. */
export function placeIn(raw: readonly string[], not: ReadonlySet<string> = new Set()): { from: number; end: number; name: string } | null {
  const said = raw.map((word) => plain(word));
  const from = said.reduce((last, word, i) => ((word === 'en' || (word === 'de' && said[i - 1] === 'soy')) && said[i + 1] !== undefined && !NOWHERE.has(said[i + 1]!) && !AFTER_PLACE.has(said[i + 1]!) && !not.has(said[i + 1]!) && !DIGITS.test(said[i + 1]!) ? i : last), -1);
  if (from < 0) return null;
  let end = from + 1;
  while (end < said.length && end - from <= LONGEST_PLACE && !AFTER_PLACE.has(said[end]!) && !DIGITS.test(said[end]!)) end += 1;
  return { from, end, name: raw.slice(from + 1, end).join(' ') };
}

/** Where these words are, one right after the other; -1 when they are not. */
export function findWords(said: readonly string[], phrase: string, from = 0): number {
  const parts = phrase.split(' ');
  for (let i = from; i + parts.length <= said.length; i += 1) if (parts.every((part, k) => said[i + k] === part)) return i;
  return -1;
}
/** The first of these phrases that is there, and where. */
export function firstOf(said: readonly string[], phrases: readonly string[]): { at: number; end: number } | null {
  for (const phrase of phrases) {
    const at = findWords(said, phrase);
    if (at >= 0) return { at, end: at + phrase.split(' ').length };
  }
  return null;
}
