import { inflateRawSync } from 'node:zlib';

/**
 * Reads the first page of an Excel file (.xlsx): a zip with a page of cells and a list of the texts in it. It is only for
 * the monthly file of a statistics office (docs/roxi/PRICES.md), so it knows texts and numbers and nothing else, and it
 * never opens more than it was told: a file from outside may say that it is small and be huge.
 */
export type Cell = string | number;
/** One row: its cells by the letter of their column. */
export type Row = Readonly<Record<string, Cell>>;

const [END, ENTRY, LOCAL] = [0x06054b50, 0x02014b50, 0x04034b50];
const [END_SIZE, ENTRY_SIZE, LOCAL_SIZE] = [22, 46, 30];
const [STORED, DEFLATED] = [0, 8];
/** The end of the zip is in its last bytes, after a note of at most this length. */
const LONGEST_NOTE = 65_535;

function open(zip: Buffer, most: number): (name: string) => string | null {
  let end = zip.length - END_SIZE;
  const first = Math.max(0, end - LONGEST_NOTE);
  while (end >= first && zip.readUInt32LE(end) !== END) end -= 1;
  if (end < first) throw new Error('not a zip');
  const inside = new Map<string, { method: number; packed: number; at: number }>();
  let at = zip.readUInt32LE(end + 16);
  for (let left = zip.readUInt16LE(end + 10); left > 0 && at + ENTRY_SIZE <= zip.length && zip.readUInt32LE(at) === ENTRY; left -= 1) {
    const [name, extra, note] = [zip.readUInt16LE(at + 28), zip.readUInt16LE(at + 30), zip.readUInt16LE(at + 32)];
    inside.set(zip.toString('utf8', at + ENTRY_SIZE, at + ENTRY_SIZE + name), { method: zip.readUInt16LE(at + 10), packed: zip.readUInt32LE(at + 20), at: zip.readUInt32LE(at + 42) });
    at += ENTRY_SIZE + name + extra + note;
  }
  return (name) => {
    const file = inside.get(name);
    if (!file) return null;
    if (zip.readUInt32LE(file.at) !== LOCAL) throw new Error('broken zip');
    const from = file.at + LOCAL_SIZE + zip.readUInt16LE(file.at + 26) + zip.readUInt16LE(file.at + 28);
    const body = zip.subarray(from, from + file.packed);
    if (file.method === STORED) return body.toString('utf8');
    if (file.method !== DEFLATED) throw new Error('unknown packing');
    return inflateRawSync(body, { maxOutputLength: most }).toString('utf8');
  };
}

const NAMED: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
/** What XML writes with a name or a number. Matches "&amp;" and "&#243;"; rejects "&" alone. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%26%28%3F%3A%23%28%5Cd%2B%29%7C%28amp%7Clt%7Cgt%7Cquot%7Capos%29%29%3B */
const ESCAPED = /&(?:#(\d+)|(amp|lt|gt|quot|apos));/g;
const readable = (text: string): string => text.replace(ESCAPED, (_, code: string | undefined, name: string | undefined) => (code ? String.fromCodePoint(Number(code)) : NAMED[name!]!));
/** Each text of the list. Matches "<si><t>Arroz</t></si>"; rejects "<sst>". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%3Csi%3E%28%5B%5Cs%5CS%5D%2A%3F%29%3C%5C%2Fsi%3E */
const TEXT = /<si>([\s\S]*?)<\/si>/g;
/** Its words, which may come in pieces. Matches "<t xml:space="preserve">Arroz </t>"; rejects "<tr>". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%3Ct%28%3F%3A%5Cs%5B%5E%3E%5D%2A%29%3F%3E%28%5B%5E%3C%5D%2A%29%3C%5C%2Ft%3E */
const PIECE = /<t(?:\s[^>]*)?>([^<]*)<\/t>/g;
/** A row with its cells. Matches "<row r="7">…</row>"; rejects "<rowBreaks>". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%3Crow%5Cs%5B%5E%3E%5D%2A%3E%28%5B%5Cs%5CS%5D%2A%3F%29%3C%5C%2Frow%3E */
const ROW = /<row\s[^>]*>([\s\S]*?)<\/row>/g;
/** A cell that has something: its column, how it is written, and its value. Matches "<c r="E7" s="4"><v>22.13</v></c>"; rejects the empty "<c r="E8" s="4"/>". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%3Cc%5Cs%28%5B%5E%3E%5D%2A%5B%5E%2F%5D%29%3E%28%3F%3A%3Cf%5B%5E%3E%5D%2A%3F%28%3F%3A%5C%2F%3E%7C%3E%5B%5E%3C%5D%2A%3C%5C%2Ff%3E%29%29%3F%3Cv%3E%28%5B%5E%3C%5D%2A%29%3C%5C%2Fv%3E%3C%5C%2Fc%3E */
const CELL = /<c\s([^>]*[^/])>(?:<f[^>]*?(?:\/>|>[^<]*<\/f>))?<v>([^<]*)<\/v><\/c>/g;
/** The column. Matches "E" in r="E7"; rejects r="7". Tester: https://regex101.com/?flavor=javascript&regex=%5Cbr%3D%22%28%5BA-Z%5D%2B%29%5Cd%2B%22 */
const COLUMN = /\br="([A-Z]+)\d+"/;

export function readSheet(file: Buffer, most: number): Row[] {
  const inside = open(file, most);
  const page = inside('xl/worksheets/sheet1.xml');
  if (!page) throw new Error('no page inside');
  const texts = [...(inside('xl/sharedStrings.xml') ?? '').matchAll(TEXT)].map(([, one]) => readable([...one!.matchAll(PIECE)].map(([, piece]) => piece).join('')).trim());
  return [...page.matchAll(ROW)].map(([, cells]) => Object.fromEntries([...cells!.matchAll(CELL)].flatMap(([, about, value]): [string, Cell][] => {
    const column = about!.match(COLUMN)?.[1];
    if (!column || value === '') return [];
    if (about!.includes('t="s"')) return [[column, texts[Number(value)] ?? '']];
    return about!.includes('t="str"') || !Number.isFinite(Number(value)) ? [[column, readable(value!).trim()]] : [[column, Number(value)]];
  })));
}

/** Excel counts days from 30 December 1899. */
export const dayOf = (serial: number): Date => new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86_400_000);
