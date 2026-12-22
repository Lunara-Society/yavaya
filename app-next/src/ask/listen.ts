import { amountIn } from '../shop/paste.ts';

/**
 * Hearing what somebody wrote. Spelling is no reason not to be understood: words are compared by how they sound in
 * Spanish, so "kiero bender mi vici" and "ospital" are read like the dictionary's. All of it happens on the phone.
 */

/** Accents, once a letter has been taken apart from them. Matches the mark in "é"; rejects "e". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5Cu0300-%5Cu036f%5D */
const MARKS = /[\u0300-\u036f]/g;
/** One word. Matches "hola" and "15" in "¡hola, 15!"; rejects "¡" and ",". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Ba-z0-9%5D%2B */
const WORDS = /[a-z0-9]+/g;

/** Small letters, without accents. */
export const plain = (text: string): string => text.toLowerCase().normalize('NFD').replace(MARKS, '');

/** Letters that sound the same in Spanish, each written one way. The order matters: "ch" is kept before its "h" goes. */
const SOUNDS: ReadonlyArray<readonly [RegExp, string]> = [
  // "que", "kilo": matches "qu" and a lone "q". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=qu%7Cq
  [/qu|q/g, 'k'],
  // "noche": a sound of its own, kept under a letter that is free by now. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=ch
  [/ch/g, 'q'],
  // "hospital": silent. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=h
  [/h/g, ''],
  // "vaca", "baca". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=v
  [/v/g, 'b'],
  // "cita", "zapato": matches the "c" of "ce" and any "z"; rejects the "c" of "casa". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=c%28%3F%3D%5Bei%5D%29%7Cz
  [/c(?=[ei])|z/g, 's'],
  // "casa": every "c" that is left. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=c
  [/c/g, 'k'],
  // "lluvia", "yuvia". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=ll
  [/ll/g, 'y'],
  // "gente", "jente": matches the "g" of "ge"; rejects "gato" and "guerra". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=g%28%3F%3D%5Bei%5D%29
  [/g(?=[ei])/g, 'j'],
  // "guerra": its "u" is not heard. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=gu%28%3F%3D%5Bei%5D%29
  [/gu(?=[ei])/g, 'g'],
  // "comprar", "conprar". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=m%28%3F%3D%5Bbp%5D%29
  [/m(?=[bp])/g, 'n'],
  // "examen", "esamen". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=x
  [/x/g, 's'],
  // A letter written twice: matches "aa" in "holaa"; rejects "11" and "rr", because "perro" is not "pero". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%5Ba-qs-z%5D%29%5C1
  [/([a-qs-z])\1/g, '$1'],
];
export const sound = (word: string): string => SOUNDS.reduce((heard, [from, to]) => heard.replace(from, to), plain(word));

/** A word as it is written, and as it sounds. `sure`: it is a word we know, just as it is. */
export type Token = { letters: string; sound: string; sure?: boolean };
export const listen = (text: string): Token[] => (plain(text).match(WORDS) ?? []).map((letters) => ({ letters, sound: sound(letters) }));

/** One letter wrong, missing, left over, or two swapped: how a hurried thumb writes. */
function oneApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  const at = [...a].findIndex((letter, i) => letter !== b[i]);
  if (at < 0) return true;
  const [here, there] = [a.slice(at), b.slice(at)];
  return here.slice(1) === there.slice(1) || here.slice(1) === there || here === there.slice(1) || (here[0] === there[1] && here[1] === there[0] && here.slice(2) === there.slice(2));
}

/** Words shorter than this must be right: among short ones, one letter makes another word ("cuarto", "cuanto"). */
const FORGIVEN = 7;
/** A word to listen for; `open` when it may go on ("vend" in "vendemos"). */
export type Heard = Token & { open: boolean };
export const heard = (word: string): Heard => { const letters = plain(word.replace('*', '')); return { letters, sound: sound(letters), open: word.endsWith('*') }; };

const same = (said: string, word: string, open: boolean): boolean => said === word || (open && said.startsWith(word));
const nearly = (said: string, word: string, open: boolean): boolean => word.length >= FORGIVEN && oneApart(open ? said.slice(0, word.length) : said, word);
const isExactly = (token: Token, word: Heard): boolean => same(token.sound, word.sound, word.open) || same(token.letters, word.letters, word.open);
/** A misspelling is forgiven by its sound, and a slip of the thumb by its letters: unless what they wrote is a word of its own. */
export const isWord = (token: Token, word: Heard): boolean => isExactly(token, word) || (!token.sure && (nearly(token.sound, word.sound, word.open) || nearly(token.letters, word.letters, word.open)));
/** Marks the words that are among these: "precio" is a price, and never "presión" with a letter wrong. */
export const knowing = (said: readonly Token[], known: readonly Heard[]): Token[] => said.map((token) => ({ ...token, sure: known.some((word) => isExactly(token, word)) }));

/** "3x4" and "3 × 4" as people say them: "3 por 4". Matches "3x" in "3x4"; rejects "x4" and "taxi". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%5Cd%29%5Cs*%5Bx%C3%97*%5D%5Cs*%28%3F%3D%5Cd%29 */
const TIMES = /(\d)\s*[x×*]\s*(?=\d)/g;
/** Numbers, words ("m2" is one) and signs. Matches "15", "%", "de" and "380" in "15% de 380"; rejects "¿". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cd%5B%5Cd.%2C%5D*%7C%5Ba-z%5D%2B2%3F%7C%5B%25%2B%5C%2F%C3%B7-%5D */
const PIECES = /\d[\d.,]*|[a-z]+2?|[%+/÷-]/g;
export type Piece = { number: number } | { word: string };
export const isNumber = (piece: Piece | undefined): piece is { number: number } => piece !== undefined && 'number' in piece;
export const isSaid = (piece: Piece | undefined, ...words: readonly string[]): boolean => piece !== undefined && 'word' in piece && words.includes(piece.word);

/** A sentence as numbers and words, for whoever has to count. Numbers written as words are numbers too. */
export function pieces(text: string, numbers: Readonly<Record<string, number>>): Piece[] {
  return (plain(text).replace(TIMES, '$1 por ').match(PIECES) ?? []).map((part) => {
    if (part[0]! >= '0' && part[0]! <= '9') return { number: amountIn(part) };
    return Object.hasOwn(numbers, part) ? { number: numbers[part]! } : { word: part };
  });
}

/** Whether any of these words was said. */
export const says = (said: readonly Token[], words: readonly string[]): boolean => words.some((word) => said.some((token) => isWord(token, heard(word))));

/** A reason to think of something: how much it counts, and the words that must all be there. */
export type Cue = { weight: number; words: readonly Heard[] };
/** "4 no hay luz": the weight, then the words (words/ask.ts). */
export const readCues = (lines: readonly string[]): Cue[] => lines.map((line) => { const [weight, ...words] = line.split(' '); return { weight: Number(weight), words: words.map(heard) }; });

/** The best reason counts whole; the others, a third, so two hints do not outweigh a clear word. */
const REST = 1 / 3;
export function scoreOf(cues: readonly Cue[], said: readonly Token[]): number {
  const found = cues.filter((cue) => cue.words.every((word) => said.some((token) => isWord(token, word)))).map((cue) => cue.weight);
  if (found.length === 0) return 0;
  const best = Math.max(...found);
  return best + (found.reduce((sum, weight) => sum + weight, 0) - best) * REST;
}
