import { STUDY } from '@/config/study';

/**
 * A set of cards for a classmate, in a link (docs/STUDY.md). It goes after the "#", which a browser never sends: we do not see it.
 * What it says is read on our page, so it carries no addresses and no telephones: nobody puts theirs on yavaya.lat for others.
 */
export const STUDY_PAGE = '/repaso';
export type Shared = { name: string; cards: ReadonlyArray<{ q: string; a: string }> };

/** An address. Matches "estafa.com" and "www.x"; rejects "Sr. Pan". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5Cp%7BL%7D%5C.%5Cp%7BL%7D%7B2%2C%7D%7Cwww%7C%3A%5C%2F%5C%2F */
const ADDRESS = /\p{L}\.\p{L}{2,}|www|:\/\//iu;
/** A date or some years, which history is full of. Matches "15/09/1821", "1821-1823" and "1492"; rejects "8888 0000". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cb%28%3F%3A%5Cd%7B1%2C2%7D%5B%5C%2F.-%5D%5Cd%7B1%2C2%7D%5B%5C%2F.-%5D%5Cd%7B2%2C4%7D%7C1%5B0-9%5D%7B3%7D%7C20%5Cd%7B2%7D%29%5Cb */
const DATES = /\b(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|1[0-9]{3}|20\d{2})\b/g;
/** A telephone, however it is parted. Matches "8888 0000"; rejects "300,000". Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3C%21%5B%5Cd.%2C%5D%29%5C%2B%3F%5Cd%28%3F%3A%5B+-%5D%3F%5Cd%29%7B7%2C%7D%28%3F%21%5B%5Cd.%2C%5D%29 */
const TELEPHONE = /(?<![\d.,])\+?\d(?:[ -]?\d){7,}(?![\d.,])/;
const isClean = (text: string): boolean => !ADDRESS.test(text) && !TELEPHONE.test(text.replace(DATES, ''));

const toText = (bytes: Uint8Array): string => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const toBytes = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0));
/** Read little by little, and given up when it is more than a set of cards can be. */
async function through(bytes: Uint8Array<ArrayBuffer>, by: GenericTransformStream, most: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = (new Blob([bytes]).stream().pipeThrough(by) as ReadableStream<Uint8Array>).getReader();
  const pieces: Uint8Array[] = [];
  let size = 0;
  for (let next = await reader.read(); !next.done; next = await reader.read()) { size += next.value.length; if (size > most) { await reader.cancel(); throw new Error('too long'); } pieces.push(next.value); }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const piece of pieces) { whole.set(piece, at); at += piece.length; }
  return whole;
}

/** `left`: how many stay out because of a telephone or an address. `null`: it is too long to go in a link. */
export async function linkFor(deck: Shared): Promise<{ link: string; left: number } | null> {
  const cards = deck.cards.filter(({ q, a }) => isClean(q) && isClean(a));
  const said = new TextEncoder().encode(JSON.stringify([isClean(deck.name) ? deck.name : '', ...cards.map(({ q, a }) => [q, a])]));
  // An older browser sends it as it is: longer, and it still opens.
  const link = `${STUDY_PAGE}#${typeof CompressionStream === 'undefined' ? `p=${toText(said)}` : `z=${toText(await through(said, new CompressionStream('deflate-raw'), STUDY.unpacked))}`}`;
  return cards.length && link.length <= STUDY.link ? { link, left: deck.cards.length - cards.length } : null;
}
export async function readShared(hash: string): Promise<Shared | null> {
  const parts = new URLSearchParams(hash.replace('#', ''));
  const packed = parts.get('z');
  const plain = parts.get('p');
  if ((packed ?? plain ?? '').length > STUDY.link || !(packed ?? plain)) return null;
  try {
    const [name, ...rows] = JSON.parse(new TextDecoder().decode(packed ? await through(toBytes(packed), new DecompressionStream('deflate-raw'), STUDY.unpacked) : toBytes(plain!))) as unknown[];
    const cards = rows.filter((row): row is [string, string] => Array.isArray(row) && row.length === 2 && row.every((side) => typeof side === 'string' && side.trim() !== '' && isClean(side))).map(([q, a]) => ({ q: q.slice(0, STUDY.side), a: a.slice(0, STUDY.side) })).slice(0, STUDY.cards);
    return cards.length ? { name: typeof name === 'string' && isClean(name) ? name.slice(0, STUDY.name) : '', cards } : null;
  } catch { return null; }
}
