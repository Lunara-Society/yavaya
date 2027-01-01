import { sound } from '@/server/domains/roxi/guides/listen';
import { LITTLE } from './names';

/**
 * A word as it may be written in an ad. People here write "refrijeradora", "selular" and "labadora", one says "cama" and another
 * "camas", and none of that is a reason not to find what is for sale. The pattern means the same to Postgres and to JavaScript,
 * so what the page finds and what a notice tells of are one and the same.
 */

const ACCENTS: Readonly<Record<string, string>> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };
/** Matches the "ó" of "colchón"; rejects "o" and "ñ". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%C3%A1%C3%A9%C3%AD%C3%B3%C3%BA%C3%BC%5D */
const ACCENTED = /[áéíóúü]/g;
/** Small letters without accents. The "ñ" stays: "uñas" is not "unas". The database does the same in fit.ts, `asCompared`. */
export const fold = (text: string): string => text.normalize('NFC').toLowerCase().replace(ACCENTED, (letter) => ACCENTS[letter]!);
/** One word, model or number. Matches "a54", "1.5" and "uñas"; rejects "-" and "%". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cd%2B%28%3F%3A%5B.%2C%2F%5D%5Cd%2B%29%2B%7C%5Ba-z0-9%C3%B1%5D%2B */
export const WORD = /\d+(?:[.,/]\d+)+|[a-z0-9ñ]+/g;
export const hasDigit = (word: string): boolean => [...word].some((letter) => letter >= '0' && letter <= '9');

/** Short words that change between "o" and "a" and have no ending that says so. */
const BOTH = new Set(['negr', 'blanc', 'roj', 'amarill', 'nuev', 'larg', 'anch', 'cort', 'perr', 'gat', 'niñ', 'nin', 'nen', 'maestr', 'modern', 'electric']);
/** Endings with an "o" for him and an "a" for her. Matches "cocinero" and "usada"; rejects "puerto", because a "puerta" is another thing. Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Ba-z%C3%B1%5D%7B2%2C%7D%28%3F%3Aer%7Cad%7Cid%7Cos%7Cit%7Cic%7Cin%7Can%29%5Boa%5D%24 */
const HIS_OR_HERS = /^[a-zñ]{2,}(?:er|ad|id|os|it|ic|in|an)[oa]$/;
/** A small one. Matches "casita"; rejects "cita" (too short). Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%5Ba-z%C3%B1%5D%7B3%2C%7D%29it%28%5Boa%5D%29%24 */
const SMALL = /^([a-zñ]{3,})it([oa])$/;
const NOT_SMALL = new Set(['visita', 'carrito', 'favorito', 'favorita', 'escrito', 'bonito', 'bonita', 'requisito', 'deposito', 'transito', 'credito']);
/** One of several that ends in a single "s". Matches "camas"; rejects "tenis", "gas" and "bus". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Ba-z%C3%B1%5D%7B2%2C%7D%5B%5Esiu%5Ds%24 */
const SEVERAL = /^[a-zñ]{2,}[^siu]s$/;
/** And the few that end in "is" and are several all the same: "tenis" is one. */
const SEVERAL_IN_IS = new Set(['refris', 'bicis', 'taxis']);
/** An "e" that may belong to the word or to its plural: "muebles", "colchones". Matches "colchone"; rejects "pie". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%5Ba-z%C3%B1%5D%7B2%2C%7D%5B%5Eaeiou%5D%29e%24 */
const LAST_E = /^([a-zñ]{2,}[^aeiou])e$/;

type Shape = { stem: string; small: boolean; end: string };
/** What stays of a word, and how it may end. */
function shapeOf(word: string): Shape {
  const one = SEVERAL.test(word) || SEVERAL_IN_IS.has(word) ? word.slice(0, -1) : word;
  const little = NOT_SMALL.has(one) ? null : SMALL.exec(one);
  if (little) return { stem: little[1]!, small: true, end: BOTH.has(little[1]!) ? '[oa]s?' : `${little[2]}s?` };
  const last = one.at(-1)!;
  if ((last === 'o' || last === 'a') && BOTH.has(one.slice(0, -1))) return { stem: one.slice(0, -1), small: true, end: '[oa]s?' };
  if (one.length > 5 && HIS_OR_HERS.test(one)) return { stem: one.slice(0, -1), small: false, end: '[oa]s?' };
  if (one.length > 5 && one.endsWith('dora')) return { stem: one.slice(0, -1), small: false, end: '[ae]?s?' };
  if (one.length > 5 && one.endsWith('dor')) return { stem: one, small: false, end: '[ae]?s?' };
  const e = LAST_E.exec(one);
  // "Luces" is one "luz".
  if (e) return { stem: e[1]!.endsWith('c') ? `${e[1]!.slice(0, -1)}z` : e[1]!, small: false, end: 'e?s?' };
  return { stem: one, small: false, end: 'aiou'.includes(last) ? 's?' : 'e?s?' };
}

const SOFT = 'ei';
/** Each letter with the others that sound like it. */
function spelled(stem: string, exact: boolean): string {
  let out = 'aeiou'.includes(stem[0]!) ? 'h?' : '';
  for (let i = 0; i < stem.length; i += 1) {
    const [letter, next] = [stem[i]!, stem[i + 1] ?? ''];
    const soft = next === '' || SOFT.includes(next);
    const pair = letter + next;
    if (pair === 'ch') { out += 'ch'; i += 1; }
    else if (pair === 'qu' && SOFT.includes(stem[i + 2] ?? '-')) { out += '(?:qu|k)'; i += 1; }
    else if (pair === 'll' || (letter === 'y' && 'aeiou'.includes(next || '-'))) { out += '(?:ll|y)'; i += pair === 'll' ? 1 : 0; }
    else if (letter === 'h') out += 'h?';
    else if (letter === 'b' || letter === 'v') out += '[bv]';
    else if (letter === 'k') out += next && SOFT.includes(next) ? '(?:qu|k)' : '[ck]';
    else if (letter === 'c') out += next && soft ? '[csz]' : '[ck]';
    else if (letter === 's' || letter === 'z') out += soft ? '[csz]' : '[sz]';
    else if ((letter === 'g' || letter === 'j') && soft) out += '[gj]';
    else if ((letter === 'm' || letter === 'n') && 'bpv'.includes(next || '-')) out += '[mn]';
    else if (letter === 'ñ') out += exact ? 'ñ' : '[nñ]';
    else if (letter === 'n') out += '[nñ]';
    else out += letter;
  }
  return out;
}

/** Where letters meet numbers. Matches between the "a" and the "5" of "a54"; rejects "54". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%3F%3C%3D%5Ba-z%C3%B1%5D%29%28%3F%3D%5Cd%29%7C%28%3F%3C%3D%5Cd%29%28%3F%3D%5Ba-z%C3%B1%5D%29 */
const MEET = /(?<=[a-zñ])(?=\d)|(?<=\d)(?=[a-zñ])/g;
/** The signs inside a number. Matches the "." of "1.5"; rejects "15". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B.%2C%2F%5D */
const INSIDE = /[.,/]/g;

/** How a word may be written, as the inside of a pattern. A model or a number is never bent: "a54" is not "a53". */
export function written(word: string): string {
  if (hasDigit(word)) return word.replace(INSIDE, (sign) => `[${sign}]`).replace(MEET, '[ -]?');
  const { stem, small, end } = shapeOf(word);
  const bare = word.replaceAll('ñ', 'n');
  return `${spelled(stem, bare !== word && LITTLE.has(bare))}${small ? '(?:it)?' : ''}${end}`;
}
/** The words of a name, one after the other: "maquina de coser". */
export const phrase = (words: readonly string[]): string => words.map(written).join('\\s+(?:del?\\s+|para\\s+)?');
/** Whole words only: "moto" is not in "motosierra". */
export const whole = (inside: string): string => `(?<![a-z0-9ñ])(?:${inside})(?![a-z0-9ñ])`;

/** What two writings of a word have in common, to look it up: "Selulares" and "celular". */
export function keyOf(word: string): string {
  if (hasDigit(word)) return word;
  const { stem, small, end } = shapeOf(word);
  // "Casita" is looked up as "casa".
  return sound(small && !end.startsWith('[') ? stem + end[0] : stem);
}
