import { isPosterKind, POSTER, type PosterKind } from '@/config/poster';

/**
 * How a poster begins with something already written (docs/roxi/POSTER.md).
 *
 * - From the conversation, in a link: after the "#", which a browser never sends. What it says is read on our page, so it
 *   carries only what is sold and its price: no telephone and no address, for nobody to put theirs on yavaya.lat for others.
 * - From a text that Roxi wrote with them, whole: in this tab of the browser and in no address.
 */
export const POSTER_PAGE = '/imagen';
export type Begun = { kind: PosterKind; title: string; line?: string; price?: string };

/** What a title has none of, when it comes in a link. Matches "@", "/" and "<"; rejects "Pan de yema (2 x 1)". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5B%5E%5Cp%7BL%7D%5Cp%7BM%7D%5Cd+%27%E2%80%99.%2C%26%25%28%29%C2%A1%21%C2%BF%3F-%5D */
const NOT_IN_A_TITLE = /[^\p{L}\p{M}\d '’.,&%()¡!¿?-]/gu;
/** A telephone, however it is parted. Matches "8888 0000" and "8888-0000"; rejects "2026" and "1,500". Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3A%5Cd%5B+.-%5D%3F%29%7B6%2C%7D%5Cd */
const TELEPHONE = /(?:\d[ .-]?){6,}\d/;
/** An address. Matches "estafa.com" and "www.x"; rejects "Sr. Pan". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5Cp%7BL%7D%5C.%5Cp%7BL%7D%7B2%2C%7D%7Cwww */
const ADDRESS = /\p{L}\.\p{L}{2,}|www/iu;
/** A price with its coin: "C$80", "US$ 5.50", "₡1500". Rejects "llama al 8888". Tester: https://regex101.com/?flavor=javascript&flags=u&regex=%5E%5BA-Z%5D%7B0%2C3%7D%5Cp%7BSc%7D%3F%5Cs%3F%5Cd%7B1%2C3%7D%28%3F%3A%5B%5Cd.%2C%5D%7B0%2C8%7D%29%24 */
const PRICE = /^[A-Z]{0,3}\p{Sc}?\s?\d{1,3}(?:[\d.,]{0,8})$/u;

export function cleanTitle(value: unknown): string {
  const title = typeof value === 'string' ? value.normalize('NFC').replace(NOT_IN_A_TITLE, '').trim().slice(0, POSTER.title) : '';
  return TELEPHONE.test(title) || ADDRESS.test(title) ? '' : title;
}
const cleanPrice = (value: unknown): string => (typeof value === 'string' && PRICE.test(value.trim()) ? value.trim() : '');

export const posterAt = ({ kind, title, price }: Begun): string => `${POSTER_PAGE}#${new URLSearchParams({ para: kind, ...(cleanTitle(title) ? { t: cleanTitle(title) } : {}), ...(price && cleanPrice(price) ? { p: cleanPrice(price) } : {}) })}`;
export function readPoster(hash: string): Begun | null {
  const parts = new URLSearchParams(hash.replace('#', ''));
  const kind = parts.get('para');
  return isPosterKind(kind) ? { kind, title: cleanTitle(parts.get('t')), price: cleanPrice(parts.get('p')) } : null;
}

const HERE = 'yavaya-poster';
/** Where the first sentence ends. Matches "Aviso. Hoy" and a new line; rejects "C$1.50". Tester: https://regex101.com/?flavor=javascript&regex=%5B%5Cn%5D%7C%5B.%21%3F%3A%5D%28%3F%3D%5Cs%7C%24%29 */
const FIRST_END = /\n|[.!?:](?=\s|$)/;
/** A text cut in what is read from afar and what is read from near. */
export function cut(text: string): { title: string; line: string } {
  const whole = text.trim();
  const end = whole.search(FIRST_END);
  const first = end < 0 ? whole : whole.slice(0, end + (whole[end] === '!' || whole[end] === '?' ? 1 : 0));
  if (first.length <= POSTER.title) return { title: first.trim(), line: end < 0 ? '' : whole.slice(end + 1).trim().replaceAll('\n', ' ').slice(0, POSTER.line) };
  // A first sentence too long to be a title is cut between two words.
  const at = whole.lastIndexOf(' ', POSTER.title);
  return { title: whole.slice(0, at < 1 ? POSTER.title : at).trim(), line: whole.slice(at < 1 ? POSTER.title : at).trim().replaceAll('\n', ' ').slice(0, POSTER.line) };
}
export function leaveText(text: string): void { try { sessionStorage.setItem(HERE, text); } catch { /* A browser that keeps nothing: the page opens empty. */ } }
export function takeText(): Begun | null {
  try {
    const text = sessionStorage.getItem(HERE);
    sessionStorage.removeItem(HERE);
    return text ? { kind: 'notice', ...cut(text) } : null;
  } catch { return null; }
}
