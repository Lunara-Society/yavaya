import { GREETING, isOccasion, type Occasion } from '@/config/greeting';

/**
 * A greeting inside a link (docs/roxi/GREETING.md). It goes after the "#", which a browser never sends to anybody. Whoever
 * opens it reads it on our page, so it carries only names, with letters and nothing else, and which of our messages: nobody can
 * put a telephone, an address or their own words on yavaya.lat for others to find.
 */
export const GREETING_PAGE = '/felicita';
export type Sent = { occasion: Occasion; name: string; from: string; message: number };

/** What no name has. Matches "5", "/", "@" and ":"; rejects "María José", "D'Ángelo" and "Ana & Luis". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5B%5E%5Cp%7BL%7D%5Cp%7BM%7D+%27%E2%80%99.%26%2C-%5D */
const NOT_A_NAME = /[^\p{L}\p{M} '’.&,-]/gu;
/** Two spaces or more. Matches "a  b"; rejects "a b". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=+%7B2%2C%7D */
const SPACES = / {2,}/g;
/** Something that has letters. Matches "Ana"; rejects "..". Tester: https://regex101.com/?flavor=javascript&flags=u&regex=%5Cp%7BL%7D */
const LETTER = /\p{L}/u;
/** An address, once its slashes are gone. Matches "estafa.com" and "www.x"; rejects "Ma. José" and "J. R.". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5Cp%7BL%7D%5C.%5Cp%7BL%7D%7B2%2C%7D%7Cwww */
const ADDRESS = /\p{L}\.\p{L}{2,}|www/iu;

/** While it is being written: a space at the end may be the beginning of a surname. */
export const typed = (value: string, most: number): string => value.normalize('NFC').replace(NOT_A_NAME, '').replace(SPACES, ' ').trimStart().slice(0, most);
export function cleanPerson(value: unknown, most: number): string {
  const name = typeof value === 'string' ? typed(value, most).trim() : '';
  return LETTER.test(name) && !ADDRESS.test(name) ? name : '';
}

const MESSAGES = 4;
export function linkFor({ occasion, name, from, message }: Sent): string {
  const parts = new URLSearchParams({ o: occasion, ...(name ? { p: name } : {}), ...(from ? { d: from } : {}), ...(message ? { m: String(message) } : {}) });
  return `${GREETING_PAGE}#${parts}`;
}
/** `open`: somebody sent it. Without it, it is Roxi who leaves the name written (`para`). */
export function readLink(hash: string): (Sent & { open: boolean }) | null {
  const parts = new URLSearchParams(hash.replace('#', ''));
  const occasion = parts.get('o');
  if (!isOccasion(occasion)) return null;
  const message = Number(parts.get('m') ?? 0);
  return { occasion, name: cleanPerson(parts.get('p'), GREETING.name), from: cleanPerson(parts.get('d'), GREETING.from), message: Number.isInteger(message) && message >= 0 && message < MESSAGES ? message : 0, open: parts.get('para') === null };
}
/** The page with the name already written, for Roxi to give. */
export const startAt = (occasion: Occasion, name: string): string => `${GREETING_PAGE}#${new URLSearchParams({ o: occasion, ...(name ? { p: name } : {}), para: '1' })}`;
