import { listen } from '../guides/listen';

/**
 * Whether two messages are almost the same one: a fraud goes around with another name, another amount and another mistake in
 * it. Each message becomes a few numbers (MinHash, in bands), and two that share some of them share most of their words. The
 * words cannot be read back from the numbers; shield.ts seals them besides before keeping any.
 */
const BANDS = 24;
const PER_BAND = 2;
/** With fewer words than these, "hola, ¿cómo estás?" would be everybody's message. */
const FEWEST_WORDS = 8;
/**
 * Fewer may be chance. Measured on the 64 messages of tests/fixtures/scam-messages.ts: none of their 2,016 pairs is taken for
 * the same one; with another greeting, another ending or one word changed, all are; with two words changed, 57 of 63.
 */
export const IN_COMMON = 3;

/** Amounts, codes and telephones change from one to the next. Matches "3000" and "k2"; rejects "hola". Tester: https://regex101.com/?flavor=javascript&regex=%5Cd */
const HAS_DIGIT = /\d/;

/** FNV-1a, stirred at the end so that each `seed` puts the words in another order. */
function number(text: string, seed: number): number {
  let hash = 0x811c9dc5 ^ Math.imul(seed + 1, 0x9e3779b1);
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** What is compared of a message, or nothing when it is too short to be told from others. */
export function prints(message: string): string[] {
  const words = listen(message).filter(({ letters }) => !HAS_DIGIT.test(letters)).map(({ sound }) => sound);
  if (words.length < FEWEST_WORDS) return [];
  const pairs = [...new Set(words.slice(1).map((word, i) => `${words[i]} ${word}`))];
  return Array.from({ length: BANDS }, (_, band) => `${band}:${Array.from({ length: PER_BAND }, (_, row) => Math.min(...pairs.map((pair) => number(pair, band * PER_BAND + row)))).join('.')}`);
}
