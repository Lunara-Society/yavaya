import { MONTHS, NUMBERS } from '../words/ask.ts';
import { ENGLISH_MONTHS, LANGUAGES, NOT_MEDICINES, PARTS_OF_DAY, VISIT_WORDS } from '../words/read.ts';

/** What a photo of a paper turns into, and what on it can be done something with. */

/** Four corners, clockwise from the top left of the letters: x, y, x, y… */
export type Spot = readonly number[];
export type Line = { text: string; at: Spot; sure: number; words: ReadonlyArray<{ text: string; at: Spot }> };
export type Page = { uri: string; width: number; height: number; language: string; blocks: ReadonlyArray<{ lines: readonly Line[] }> };

/** A word inside what is said, and where it stands on the paper. Once put into Spanish it stands nowhere. */
export type Place = { from: number; to: number; at?: Spot };
/** What is said in one breath: a paragraph, or a few sentences of a long one. */
export type Piece = { text: string; places: readonly Place[]; lines: readonly Spot[] };

const ENDS_SENTENCE = /[.!?:;…]["»”)]?$/; // "comer." and "dijo:" end; "comer," goes on. https://regex101.com/?regex=%5B.!%3F%3A%3B%E2%80%A6%5D%5B%22%C2%BB%E2%80%9D)%5D%3F%24
const CUT = /\p{L}{2,}-$/u; // "trata-" at the end of a line goes on in the next. https://regex101.com/?regex=%5Cp%7BL%7D%7B2%2C%7D-%24&flags=u
const GOES_ON = /^\p{Ll}/u; // "miento" can be the rest of a word; "Miento" and "15" cannot. https://regex101.com/?regex=%5E%5Cp%7BLl%7D&flags=u
/** From this many letters on, the next sentence is another breath. */
const LONG = 170;

type Standing = { text: string; at: Spot; lineAt: Spot; closes: boolean };
type Making = Piece & { cut: boolean };
const NOTHING: Making = { text: '', places: [], lines: [], cut: false };

function goOn(piece: Making, word: Standing): Making {
  const whole = piece.cut && GOES_ON.test(word.text);
  const before = whole ? piece.text.slice(0, -1) : piece.text;
  const places = whole ? piece.places.map((place) => ({ ...place, to: Math.min(place.to, before.length) })) : piece.places;
  const from = before.length + (whole || !before ? 0 : 1);
  return {
    text: `${before}${from > before.length ? ' ' : ''}${word.text}`,
    places: [...places, { from, to: from + word.text.length, at: word.at }],
    lines: piece.lines.at(-1) === word.lineAt ? piece.lines : [...piece.lines, word.lineAt],
    cut: word.closes && CUT.test(word.text),
  };
}

/** The paper as it will be said: words cut at the end of a line are whole again, and nothing is said in more than one breath. */
export function piecesOf(page: Page): Piece[] {
  return page.blocks.flatMap(({ lines }) => {
    const standing = lines.flatMap((line) => line.words.map((word, i): Standing => ({ ...word, lineAt: line.at, closes: i === line.words.length - 1 })));
    const made = standing.reduce<Making[]>((pieces, word) => {
      const last = pieces.at(-1) ?? NOTHING;
      if (last.text.length > LONG && ENDS_SENTENCE.test(last.text)) return [...pieces, goOn(NOTHING, word)];
      return [...pieces.slice(0, -1), goOn(last, word)];
    }, []);
    return made.map(({ text, places, lines: spots }) => ({ text, places, lines: spots }));
  });
}

/** The word being said, from how many letters have gone by. */
export const wordAt = (piece: Piece, letter: number): number => Math.max(0, piece.places.findLastIndex((place) => place.from <= letter));

const WORD = /\S+/g; // Whatever is between spaces: "a.", "15", "(mg)". https://regex101.com/?regex=%5CS%2B&flags=g
/** The same piece said in other words: they no longer stand on the paper, and the piece still does. */
export const saidAs = (piece: Piece, text: string): Piece => ({ text, lines: piece.lines, places: [...text.matchAll(WORD)].map(({ index, 0: word }) => ({ from: index, to: index + word.length })) });

/** The language of a paper that is not in Spanish, once there is enough of it to be sure. */
export function foreignOf(page: Page): string | null {
  const known = Object.hasOwn(LANGUAGES, page.language) ? LANGUAGES[page.language]! : null;
  const many = page.blocks.reduce((sum, block) => sum + block.lines.reduce((count, line) => count + line.words.length, 0), 0);
  return known && many >= known.sureAt ? page.language : null;
}

const DOUBTFUL = 0.55;
const MANY_DOUBTS = 0.2;
export function isBlurry(page: Page): boolean {
  const lines = page.blocks.flatMap((block) => block.lines);
  return lines.filter((line) => line.sure < DOUBTFUL).length > lines.length * MANY_DOUBTS;
}

/** The line somebody touched, as the piece it is in. Between lines, the nearest one. */
export function pieceAt(pieces: readonly Piece[], x: number, y: number): number {
  const away = (spot: Spot) => {
    const [xs, ys] = [spot.filter((_, i) => i % 2 === 0), spot.filter((_, i) => i % 2 === 1)];
    return Math.hypot(Math.max(Math.min(...xs) - x, 0, x - Math.max(...xs)), Math.max(Math.min(...ys) - y, 0, y - Math.max(...ys)));
  };
  const near = pieces.map((piece) => Math.min(...piece.lines.map(away)));
  return near.indexOf(Math.min(...near));
}

export type Find =
  | { kind: 'phone'; shown: string; dial: string }
  | { kind: 'medicine'; name: string; dose: string; times: string[] }
  | { kind: 'visit'; at: Date; hasHour: boolean };

const NOT_DIGITS = /\D+/g; // Everything that is not a number. https://regex101.com/?regex=%5CD%2B&flags=g
/** "2222-0000", "8888 7777", "+505 2222 0000", not in the middle of something longer. https://regex101.com/?regex=(%3F%3C!%5B%5Cd%2F%2B-%5D)(%3F%3A%5C%2B%3F50%5B2-7%5D%5B%5Cs-%5D%3F)%3F%5B2-9%5D%5Cd%7B3%7D%5B%5Cs-%5D%3F%5Cd%7B4%7D(%3F!%5B%5Cd%2F-%5D)&flags=g */
const PHONE = /(?<![\d/+-])(?:\+?50[2-7][\s-]?)?[2-9]\d{3}[\s-]?\d{4}(?![\d/-])/g;
/** "(305) 555-0100", "305-555-0100". https://regex101.com/?regex=(%3F%3C!%5B%5Cd%2F-%5D)%5C(%3F%5B2-9%5D%5Cd%7B2%7D%5C)%3F%5B%5Cs.-%5D%7B1%2C2%7D%5Cd%7B3%7D%5B%5Cs.-%5D%5Cd%7B4%7D(%3F!%5B%5Cd%2F-%5D)&flags=g */
const PHONE_NORTH = /(?<![\d/-])\(?[2-9]\d{2}\)?[\s.-]{1,2}\d{3}[\s.-]\d{4}(?![\d/-])/g;
const isYear = (number: string) => Number(number) >= 1900 && Number(number) <= 2100;
const AREA_LETTERS = 3;
const LOCAL_DIGITS = 8;

function phonesIn(text: string): Find[] {
  const north = [...text.matchAll(PHONE_NORTH)].map(({ 0: shown }) => ({ shown: shown.trim(), dial: `+1${shown.replace(NOT_DIGITS, '')}` }));
  const here = [...text.matchAll(PHONE)].map(({ 0: shown }) => {
    const digits = shown.replace(NOT_DIGITS, '');
    return { shown: shown.trim(), dial: digits.length > LOCAL_DIGITS ? `+${digits}` : digits };
  // "2026-2027" is a school year.
  }).filter(({ dial }) => dial.startsWith('+') || !(isYear(dial.slice(0, 4)) && isYear(dial.slice(4))));
  const all = [...north, ...here];
  return all.filter((phone, i) => all.findIndex((other) => other.dial.slice(AREA_LETTERS) === phone.dial.slice(AREA_LETTERS)) === i).map((phone) => ({ kind: 'phone', ...phone }));
}

/** "Amoxicilina 500 mg", "ACETAMINOFÉN 160 mg", "Vitamina C 1 g". https://regex101.com/?regex=(%5Cp%7BLu%7D%5B%5Cp%7BL%7D-%5D%7B3%2C%7D(%3F%3A%5Cs%5Cp%7BL%7D%5B%5Cp%7BL%7D-%5D*)%3F)%5Cs%2B(%5Cd%2B(%3F%3A%5B.%2C%5D%5Cd%2B)%3F%5Cs%3F(%3F%3Amg%7Cmcg%7C%C2%B5g%7Cg%7Cml%7CUI%7C%25))(%3F!%5Cp%7BL%7D)&flags=gu */
const MEDICINE = /(\p{Lu}[\p{L}-]{3,}(?:\s\p{L}[\p{L}-]*)?)\s+(\d+(?:[.,]\d+)?\s?(?:[mM][gG]|[mM][cC][gG]|µg|[gG]|[mM][lL]|UI|%))(?!\p{L})/gu;
/** "cada 8 horas", "c/12 h", "cada ocho horas". https://regex101.com/?regex=%5Cbc(%3F%3Aada%5Cs%2B%7C%5C%2F%5Cs%3F)(%5Cd%7B1%2C2%7D%7C%5Cp%7BL%7D%2B)%5Cs%3F(%3F%3Ah%7Chrs%3F%7Choras%3F)(%3F!%5Cp%7BL%7D)&flags=iu */
const EVERY = /\bc(?:ada\s+|\/\s?)(\d{1,2}|\p{L}+)\s?(?:h|hrs?|horas?)(?!\p{L})/iu;
/** "una vez al día", "3 veces por día". https://regex101.com/?regex=(%5Cd%7C%5Cp%7BL%7D%2B)%5Cs%2B(%3F%3Avez%7Cveces)%5Cs%2B(%3F%3Aal%7Cpor)%5Cs%2Bd%5B%C3%ADi%5Da&flags=iu */
const TIMES_A_DAY = /(\d|\p{L}+)\s+(?:vez|veces)\s+(?:al|por)\s+d[íi]a/iu;
/** "1 cápsula", "media tableta", "10 gotas", "5 ml". https://regex101.com/?regex=(%5Cd%2B(%3F%3A%5B.%2C%2F%5D%5Cd%2B)%3F%7Cmedia%7Cuna%3F%7Cdos%7Ctres)%5Cs%3F(tabletas%3F%7Cpastillas%3F%7Cc%C3%A1psulas%3F%7Ccomprimidos%3F%7Ccucharad(%3F%3Aa%7Cita)s%3F%7Cgotas%3F%7Cml%7Campollas%3F%7Csobres%3F%7Cinhalaciones%3F%7Cunidades)(%3F!%5Cp%7BL%7D)&flags=iu */
const DOSE = /(?:\d+(?:[.,/]\d+)?|media|una?|dos|tres)\s?(?:tabletas?|pastillas?|c[áa]psulas?|comprimidos?|cucharad(?:a|ita)s?|gotas?|ml|ampollas?|sobres?|inhalaciones?|unidades)(?!\p{L})/iu;
/** What a paper says about one medicine is near its name. */
const NEAR = 240;
const DAY_HOURS = 24;

const HOURS_EVERY: Readonly<Record<number, string[]>> = { 4: ['06:00', '10:00', '14:00', '18:00', '22:00', '02:00'], 6: ['06:00', '12:00', '18:00', '00:00'], 8: ['06:00', '14:00', '22:00'], 12: ['08:00', '20:00'], 24: ['08:00'] };
const HOURS_FOR: Readonly<Record<number, string[]>> = { 1: ['08:00'], 2: ['08:00', '20:00'], 3: ['08:00', '14:00', '20:00'], 4: ['08:00', '12:00', '16:00', '20:00'] };
const numberOf = (said = ''): number => (/^\d+$/.test(said) ? Number(said) : NUMBERS[said.toLocaleLowerCase('es')] ?? 0); // Only digits, or the word for a number. https://regex101.com/?regex=%5E%5Cd%2B%24

/** The hours proposed for what a paper says, or none when it does not say how often. */
export function hoursFor(text: string): string[] {
  const every = EVERY.exec(text);
  if (every) return HOURS_EVERY[Math.min(numberOf(every[1]), DAY_HOURS)] ?? [];
  const times = TIMES_A_DAY.exec(text);
  const low = text.toLocaleLowerCase('es');
  const parts = [...new Set(Object.entries(PARTS_OF_DAY).filter(([part]) => low.includes(part)).map(([, hour]) => hour!))].sort();
  if (!times) return parts;
  const many = numberOf(times[1]);
  return parts.length === many ? parts : HOURS_FOR[many] ?? [];
}

function medicinesIn(text: string): Find[] {
  const names = [...text.matchAll(MEDICINE)].filter(({ 1: name }) => !NOT_MEDICINES.includes(name!.split(' ')[0]!.toLocaleLowerCase('es')));
  return names.flatMap(({ 0: name, index }, i): Find[] => {
    const about = text.slice(index + name.length, Math.min(names[i + 1]?.index ?? Infinity, index + name.length + NEAR));
    const times = hoursFor(about);
    return times.length ? [{ kind: 'medicine', name: name.replace(/\s+/g, ' '), dose: DOSE.exec(about)?.[0] ?? '', times }] : []; // Spaces and line ends become one space. https://regex101.com/?regex=%5Cs%2B&flags=g
  });
}

const months = [...MONTHS, 'setiembre'].join('|');
/** "15 de enero", "15 de enero de 2027". */
const DATE_WORDS = new RegExp(`(\\d{1,2})\\s+de\\s+(${months})(?:\\s+del?\\s+(\\d{4}))?`, 'iu');
/** "January 15", "January 15, 2027". */
const DATE_ENGLISH = new RegExp(`(${ENGLISH_MONTHS.join('|')})\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?`, 'iu');
/** "15/01/2027", "15-1-27". https://regex101.com/?regex=(%3F%3C!%5Cd)(%5Cd%7B1%2C2%7D)%5B%2F-%5D(%5Cd%7B1%2C2%7D)%5B%2F-%5D(%5Cd%7B4%7D%7C%5Cd%7B2%7D)(%3F!%5Cd) */
const DATE_NUMBERS = /(?<!\d)(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?!\d)/;
/** "8:30 a. m.", "9 am", "14:30". https://regex101.com/?regex=(%3F%3C!%5B%5Cd%2F-%5D)(%5Cd%7B1%2C2%7D)(%3F%3A%3A(%5Cd%7B2%7D))%3F%5Cs%3F(%3F%3A(%5Bap%5D)%5C.%3F%5Cs%3Fm%5C.%3F%7C(%3F%3C%3D%3A%5Cd%7B2%7D))&flags=i */
const HOUR = /(?<![\d/-])(\d{1,2})(?::(\d{2}))?\s?(?:([ap])\.?\s?m\b|(?<=:\d{2}))/i;
const CENTURY = 2000;
const NOON = 12;
const MONTHS_AHEAD = 11;

type Day = { year: number | null; month: number; day: number };
function dayIn(text: string, english: boolean): Day | null {
  const spanish = DATE_WORDS.exec(text);
  if (spanish) return { day: Number(spanish[1]), month: Math.max(0, [...MONTHS].indexOf(spanish[2]!.toLowerCase().replace('setiembre', 'septiembre') as (typeof MONTHS)[number])), year: spanish[3] ? Number(spanish[3]) : null };
  const other = DATE_ENGLISH.exec(text);
  if (other) return { day: Number(other[2]), month: ENGLISH_MONTHS.indexOf(other[1]!.toLowerCase() as (typeof ENGLISH_MONTHS)[number]), year: other[3] ? Number(other[3]) : null };
  const numbers = DATE_NUMBERS.exec(text);
  if (!numbers) return null;
  const [first, second, year] = [Number(numbers[1]), Number(numbers[2]), Number(numbers[3])];
  // Here the day goes first; in a letter in English, the month.
  const [day, month] = english ? [second, first] : [first, second];
  return month > NOON ? null : { day, month: month - 1, year: year < 100 ? CENTURY + year : year };
}

function visitIn(piece: Piece, english: boolean, now: Date): Find[] {
  const low = piece.text.toLocaleLowerCase('es');
  const said = VISIT_WORDS.some((word) => low.includes(word)) ? dayIn(piece.text, english) : null;
  if (!said) return [];
  const hour = HOUR.exec(piece.text);
  const clock = hour ? (Number(hour[1]) % NOON) + (hour[3] ? 0 : Math.floor(Number(hour[1]) / NOON) * NOON) + (hour[3]?.toLowerCase() === 'p' ? NOON : 0) : 0;
  const on = (year: number) => new Date(year, said.month, said.day, hour ? clock : 8, Number(hour?.[2] ?? 0));
  const thisYear = on(said.year ?? now.getFullYear());
  const at = !said.year && thisYear < now ? on(now.getFullYear() + 1) : thisYear;
  const latest = new Date(now.getFullYear(), now.getMonth() + MONTHS_AHEAD, now.getDate());
  return at > now && at < latest ? [{ kind: 'visit', at, hasHour: hour !== null }] : [];
}

const MOST_PHONES = 3;
/** What on the paper can be done something with: a number to call, a medicine or an appointment to be reminded of. */
export function findsIn(pieces: readonly Piece[], now: Date, language = 'es'): Find[] {
  const text = pieces.map((piece) => piece.text).join('\n');
  return [...pieces.flatMap((piece) => visitIn(piece, language === 'en', now)), ...medicinesIn(text), ...phonesIn(text).slice(0, MOST_PHONES)];
}
