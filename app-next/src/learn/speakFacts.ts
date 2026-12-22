import type { Card } from './cardsFacts.ts';

/** What was understood of an English phrase that somebody said: the phone writes what it heard, and here both are compared. */

/** Marks around a word that are not said. Matches "," and "?" in "that, please?"; rejects the "’" of "I’ll". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5B%5E%5Cp%7BL%7D%5Cp%7BN%7D%27%24%5Cs-%5D */
const MARKS = /[^\p{L}\p{N}'$\s-]/gu;
/** "$10" is said "ten dollars". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5C%24%28%5Cd%2B%29 */
const DOLLARS = /\$(\d+)/g;
/** What stands between words. Matches " " and "-"; rejects "'". Tester: https://regex101.com/?flavor=javascript&regex=%5B%5Cs-%5D%2B */
const BETWEEN = /[\s-]+/;
/** The curly apostrophe is the straight one. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%E2%80%98%E2%80%99%5D */
const CURLY = /[‘’]/g;

/** Said together, written apart. The ending decides: "I'll" is "I will", "can't" is "can not". */
const ENDINGS: ReadonlyArray<readonly [string, string]> = [["can't", 'can not'], ["won't", 'will not'], ["let's", 'let us'], ["n't", ' not'], ["'ll", ' will'], ["'m", ' am'], ["'re", ' are'], ["'ve", ' have'], ["'d", ' would'], ["'s", ' is']];
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** Words that sound the same, each under one of them: the phone may write any. */
const SAME: Readonly<Record<string, string>> = {
  too: 'to', '2': 'to', two: 'to', four: 'for', '4': 'for', buy: 'by', bye: 'by', know: 'no', hear: 'here', write: 'right', won: 'one', '1': 'one', meat: 'meet', bee: 'be', sea: 'see', cheque: 'check', wood: 'would', hour: 'our', their: 'there', your: 'youre', okay: 'ok', wifi: 'wi', fi: '', whats: 'what', cant: 'can', its: 'it', gonna: 'going', dont: 'do', till: 'until', wait: 'weight', break: 'brake',
};

const open = (word: string): string => {
  const ending = ENDINGS.find(([short]) => word.endsWith(short));
  return ending ? word.slice(0, -ending[0].length) + ending[1] : word;
};
/** The words of a phrase as they sound, whoever wrote them. */
export function soundsOf(text: string): string[] {
  return text.toLowerCase().replace(CURLY, "'").replace(DOLLARS, '$1 dollars').replace(MARKS, ' ').split(BETWEEN).filter(Boolean)
    .flatMap((word) => open(word).split(' '))
    .map((word) => { const plain = word.replace("'", ''); const said = NUMBERS[Number(plain)] ?? plain; return Object.hasOwn(SAME, said) ? SAME[said]! : said; })
    .filter(Boolean);
}

/** For each of the first, whether it is in the second in the same order: the longest way to match them. */
export function inOrder(wanted: readonly string[], said: readonly string[]): boolean[] {
  const width = said.length + 1;
  // How many of the rest of both can still be matched, from the end backwards.
  const best = wanted.reduceRight<number[][]>((rows, word) => {
    const below = rows[0]!;
    const row = said.reduceRight<number[]>((cells, other, i) => [word === other ? below[i + 1]! + 1 : Math.max(below[i]!, cells[0]!), ...cells], [0]);
    return [row, ...rows];
  }, [new Array<number>(width).fill(0)]);
  let at = 0;
  return wanted.map((word, i) => {
    const next = said.indexOf(word, at);
    // Taken only when it does not cost a later one.
    if (next < 0 || best[i + 1]![next + 1]! + 1 < best[i]![at]!) return false;
    at = next + 1;
    return true;
  });
}

/** The phrase as it is written, word by word. */
export const wordsOf = (phrase: string): string[] => phrase.split(' ');

/** Which words of the phrase were understood. A word of two sounds ("I’ll") needs both. */
export function understood(phrase: string, heard: string): boolean[] {
  const words = wordsOf(phrase).map(soundsOf);
  const flat = inOrder(words.flat(), soundsOf(heard));
  return words.reduce<{ from: number; all: boolean[] }>(({ from, all }, sounds) => ({ from: from + sounds.length, all: [...all, flat.slice(from, from + sounds.length).every(Boolean)] }), { from: 0, all: [] }).all;
}
export const shareOf = (words: readonly boolean[]): number => (words.length ? words.filter(Boolean).length / words.length : 0);

/** From this share on, the phrase is well said: all of a short one; a long one may miss a word, which the phone mishears too. */
export const GOOD = 0.85;
/** A list of things ("nail, screw, wire, pipe") is for the cards: nobody says it. */
const MOST_COMMAS = 2;
export const sayable = (cards: readonly Card[]): Card[] => cards.filter((card) => card.front.split(',').length <= MOST_COMMAS);

/** Which one now: the next that is not well said yet, going round; when all are, simply the next. */
export function nextOf(cards: readonly Card[], best: Readonly<Record<string, number>>, after: string | null): Card | null {
  const from = cards.findIndex((card) => card.id === after) + 1;
  const round = [...cards.slice(from), ...cards.slice(0, from)];
  return round.find((card) => (best[card.id] ?? 0) < GOOD && card.id !== after) ?? round[0] ?? null;
}
export const goodOf = (cards: readonly Card[], best: Readonly<Record<string, number>>): number => cards.filter((card) => (best[card.id] ?? 0) >= GOOD).length;
