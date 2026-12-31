import 'server-only';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { plain, sound } from '../guides/listen';

/**
 * What words mean, so that "el hueco donde va el ropero" is near "tomar medidas del espacio para un mueble". Each word she
 * knows is a direction, and a text is the sum of its words: two texts about the same thing point the same way. She learned it
 * once, on our own machine, from an open model that is too big to have here (scripts/roxi-meaning, docs/roxi/WRITING.md).
 * It is a table in a file: nothing is sent anywhere, it costs nothing, and it answers in less than a millisecond.
 *
 * Only on the server: the table is too big for a telephone. Without the file she understands by words alone, as before.
 */
export type Meaning = Float32Array;

const FILE = path.join(process.cwd(), 'src', 'server', 'assets', 'roxi-meaning', 'words.bin');
/** The file begins with these letters; then how many words, how many numbers each, and how long the list of words is. */
const MARK = 'RXM2';
const HEAD = 16;
const FLOAT = 4;

/** `body`: how much each word tells that it is about somebody's body (care.ts), all of them to be multiplied by `most`. */
type Table = { size: number; at: Map<string, number>; numbers: Int8Array; loud: Float32Array; body: Int8Array; most: number };
let table: Table | null | undefined;
function known(): Table | null {
  if (table !== undefined) return table;
  try {
    const file = readFileSync(FILE);
    if (file.toString('latin1', 0, MARK.length) !== MARK) throw new Error('not a table of meanings');
    const [many, size, letters] = [file.readUInt32LE(4), file.readUInt32LE(8), file.readUInt32LE(12)];
    const words = file.toString('utf8', HEAD, HEAD + letters).split('\n');
    const from = HEAD + letters;
    const loud = new Float32Array(many);
    for (let i = 0; i < many; i += 1) loud[i] = file.readFloatLE(from + i * FLOAT);
    // Copied: a small file read in one go shares its memory with others.
    const small = (at: number, much: number): Int8Array => new Int8Array(file.subarray(at, at + much));
    const numbers = small(from + many * FLOAT, many * size);
    const last = from + many * FLOAT + many * size;
    const body = small(last + FLOAT, many);
    if (words.length !== many || body.length !== many) throw new Error('the table of meanings is cut short');
    table = { size, at: new Map(words.map((word, i) => [word, i])), numbers, loud, body, most: file.readFloatLE(last) };
  } catch (error) {
    console.error('roxi.meaning', error instanceof Error ? error.message : error);
    table = null;
  }
  return table;
}

/** What is stuck to the end of a word, as it sounds: "mandarla", "papelitos", "cortinas". The longest go first. */
const ENDINGS = ['selas', 'selos', 'sitos', 'sitas', 'itos', 'itas', 'sela', 'selo', 'sito', 'sita', 'ito', 'ita', 'nos', 'las', 'los', 'les', 'la', 'lo', 'le', 'me', 'te', 'se', 'es', 's'];
const BACK = ['', 'o', 'a', 'e'];
const SHORTEST = 4;
/** A word shorter than this is not mended: one letter makes another one of it. */
const MENDED = 6;
const LETTERS = 'abdefgijklmnopqrstuyw';

/** Where a word is, or the one that it comes from, or the one that a hurried thumb meant. The words go from the most said to the least. */
function find(word: string, { at }: Table): number | undefined {
  const there = at.get(word);
  if (there !== undefined) return there;
  for (const ending of ENDINGS) {
    const stem = word.slice(0, -ending.length);
    if (!word.endsWith(ending) || stem.length < SHORTEST) continue;
    for (const back of BACK) { const one = at.get(stem + back); if (one !== undefined) return one; }
  }
  if (word.length < MENDED) return undefined;
  let best: number | undefined;
  const maybe = (one: string): void => { const place = at.get(one); if (place !== undefined && (best === undefined || place < best)) best = place; };
  for (let i = 0; i <= word.length; i += 1) {
    const [here, after] = [word.slice(0, i), word.slice(i)];
    if (after) maybe(here + after.slice(1));
    if (after.length > 1) maybe(here + after[1] + after[0] + after.slice(2));
    for (const letter of LETTERS) { maybe(here + letter + after); if (after) maybe(here + letter + after.slice(1)); }
  }
  return best;
}
/** What each word that somebody wrote turned out to be: the same ones come again and again. */
const met = new Map<string, number>();
const MET_MOST = 50_000;
const NOBODY = -1;
function placeOf(letters: string, all: Table): number {
  const there = met.get(letters);
  if (there !== undefined) return there;
  if (met.size >= MET_MOST) met.clear();
  const place = find(sound(letters), all) ?? NOBODY;
  met.set(letters, place);
  return place;
}
/** A word that she never met says something, and she does not know what: it points nowhere, and weighs as much as a rare one. Without this, "tengo gastritis" was to her just "tengo". */
const NEVER_MET = 1.95;
/** A word without numbers in it, as listen.ts finds them. Matches "hola"; of "a las 5 pm" it takes "a", "las" and "pm". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%3F%3C%21%5Ba-z0-9%5D%29%5Ba-z%5D%2B%28%3F%21%5Ba-z0-9%5D%29 */
const WORDS = /(?<![a-z0-9])[a-z]+(?![a-z0-9])/g;

/** Where each different word of a text is, and how many of them she never met. */
function placesOf(text: string, all: Table): { places: ReadonlySet<number>; never: number } {
  const found = [...new Set(plain(text).match(WORDS))].map((letters) => placeOf(letters, all));
  return { places: new Set(found.filter((place) => place !== NOBODY)), never: found.filter((place) => place === NOBODY).length };
}
/** How much the words of a text, added up, tell that it is about somebody's body. Null without the table. */
export function bodyIn(text: string): number | null {
  const all = known();
  return all && [...placesOf(text, all).places].reduce((sum, place) => sum + all.body[place]!, 0) * all.most;
}

/** The meaning of a text, or null when she knows none of its words. */
export function meaningOf(text: string): Meaning | null {
  const all = known();
  if (!all) return null;
  const { size, numbers, loud } = all;
  const { places, never } = placesOf(text, all);
  if (!places.size) return null;
  const sum = new Float32Array(size);
  for (const place of places) { const [from, much] = [place * size, loud[place]!]; for (let i = 0; i < size; i += 1) sum[i]! += numbers[from + i]! * much; }
  let length = never * NEVER_MET ** 2;
  for (const one of sum) length += one * one;
  length = Math.sqrt(length);
  if (!length) return null;
  for (let i = 0; i < size; i += 1) sum[i]! /= length;
  return sum;
}

/** 1: they say the same. 0: one has nothing to do with the other. */
export function nearness(a: Meaning, b: Meaning): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += a[i]! * b[i]!;
  return sum;
}

/** How near each of many texts is to one: all of them asked at once. */
export type Shelf = (meaning: Meaning) => Float32Array;
/** The texts are kept in a quarter of the room: with three thousand lessons there are thirty thousand of them. */
export function shelfOf(texts: readonly string[]): Shelf {
  const size = known()?.size ?? 0;
  const [all, loud] = [new Int8Array(texts.length * size), new Float32Array(texts.length)];
  texts.forEach((text, at) => {
    const one = meaningOf(text);
    if (!one) return;
    let most = 0;
    for (const number of one) most = Math.max(most, Math.abs(number));
    loud[at] = most / 127;
    for (let i = 0; i < size; i += 1) all[at * size + i] = Math.round(one[i]! / loud[at]!);
  });
  return (meaning) => {
    const out = new Float32Array(texts.length);
    for (let at = 0; at < texts.length; at += 1) {
      const from = at * size;
      let sum = 0;
      for (let i = 0; i < size; i += 1) sum += all[from + i]! * meaning[i]!;
      out[at] = sum * loud[at]!;
    }
    return out;
  };
}
