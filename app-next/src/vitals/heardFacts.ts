import { listen, plain, says } from '../ask/listen.ts';
import { ANSWERS, HEARD } from '../words/vitals.ts';
import { KINDS, LOWER, SCALES, type Kind, type Measure, type Place, type When } from './vitalsFacts.ts';

/**
 * A reading as people say it, turned into numbers: "ciento veintiocho sobre ochenta y dos", "catorce nueve", "38 y medio",
 * "12882". The phone's voice typing writes some numbers with digits and others with words, so both are read. Nothing is
 * taken as true here: the page always asks whether it heard well.
 */
type Words = Readonly<Record<string, number>>;
const UNITS: Words = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9 };
/** Said in one word: nothing is added to them. */
const WHOLE: Words = {
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
};
const TENS: Words = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const HUNDREDS: Words = { cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600 };
/** What stands between the two numbers of the pressure. */
const BETWEEN: ReadonlySet<string> = new Set(['sobre', 'con', 'entre', '/', '-']);
const POINTS: ReadonlySet<string> = new Set(['punto', 'coma']);
const HALVES: ReadonlySet<string> = new Set(['medio', 'media']);

/** Numbers, words and the signs between two numbers. Matches "38,5", "sobre" and "/"; rejects "¿". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cd%2B%28%3F%3A%5B.%2C%5D%5Cd%2B%29%3F%7C%5Ba-z%5D%2B%7C%5B%2F-%5D */
const PIECES = /\d+(?:[.,]\d+)?|[a-z]+|[/-]/g;
/** Starts with a digit. Matches "38,5"; rejects "sobre". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd */
const DIGIT = /^\d/;

/** The numbers of one side, and then the other's. */
type Sides = number[][];
/** What can still be added to the number being said: to "ciento", anything under a hundred; to "treinta", "y" and a unit. */
type Open = 'hundred' | 'ten' | 'point' | null;
type Saying = { sides: Sides; now: number | null; open: Open; and: boolean };

const TEN = 10;
const HUNDRED = 100;
const HALF = 0.5;

function shut(saying: Saying): Saying {
  if (saying.now === null) return { ...saying, open: null, and: false };
  const sides = [...saying.sides.slice(0, -1), [...saying.sides.at(-1)!, saying.now]];
  return { sides, now: null, open: null, and: false };
}
const begin = (saying: Saying, now: number, open: Open): Saying => ({ ...shut(saying), now, open });
/** A number that may go on from the one before. */
const add = (saying: Saying, n: number, goesOn: boolean, open: Open): Saying => (goesOn && saying.now !== null ? { ...saying, now: saying.now + n, open, and: false } : begin(saying, n, open));

/** "Y medio" belongs to the number just said, even after its unit: "38 grados y medio". */
function half(saying: Saying): Saying {
  if (saying.now !== null) return { ...shut({ ...saying, now: saying.now + HALF }) };
  const last = saying.sides.at(-1)!;
  if (last.length === 0) return saying;
  return { ...saying, sides: [...saying.sides.slice(0, -1), [...last.slice(0, -1), last.at(-1)! + HALF]] };
}

function goOn(saying: Saying, piece: string): Saying {
  const n = DIGIT.test(piece) ? Number(piece.replace(',', '.')) : (UNITS[piece] ?? WHOLE[piece] ?? null);
  // After "punto", what comes are its tenths ("punto dos") or its hundredths ("punto veinticinco").
  if (saying.open === 'point' && n !== null && saying.now !== null) return shut({ ...saying, now: saying.now + n / (n < TEN ? TEN : HUNDRED) });
  if (DIGIT.test(piece)) return begin(saying, n!, null);
  if (Object.hasOwn(HUNDREDS, piece)) return begin(saying, HUNDREDS[piece]!, 'hundred');
  if (Object.hasOwn(TENS, piece)) return add(saying, TENS[piece]!, saying.open === 'hundred', 'ten');
  if (Object.hasOwn(WHOLE, piece)) return add(saying, WHOLE[piece]!, saying.open === 'hundred', null);
  if (Object.hasOwn(UNITS, piece)) return add(saying, UNITS[piece]!, saying.open === 'hundred' || (saying.open === 'ten' && saying.and), null);
  if (piece === 'y') return { ...saying, and: true };
  if (HALVES.has(piece)) return saying.and ? half(saying) : shut(saying);
  if (POINTS.has(piece)) return saying.now === null ? saying : { ...saying, open: 'point' };
  const closed = shut(saying);
  // Only between two numbers: what is said before the first one parts nothing.
  return BETWEEN.has(piece) && closed.sides.at(-1)!.length > 0 ? { ...closed, sides: [...closed.sides, []] } : closed;
}

/** All the numbers in a sentence, in order, and parted where it said "sobre". */
export function numbersIn(text: string): Sides {
  const { sides } = shut((plain(text).match(PIECES) ?? []).reduce(goOn, { sides: [[]], now: null, open: null, and: false }));
  return sides.filter((side, i) => side.length > 0 || i === 0);
}

const within = (n: number | undefined, least: number, most: number): n is number => n !== undefined && n >= least && n <= most;
/** An upper number has three digits when it begins with 1 or 2, and two when not; so does a lower one with 1. */
const LONG = 3;
const SHORT = 2;
export function splitDigits(digits: string): number[] {
  const upper = digits.slice(0, '12'.includes(digits[0] ?? ' ') ? LONG : SHORT);
  const rest = digits.slice(upper.length);
  const lower = rest.slice(0, rest.startsWith('1') ? LONG : SHORT);
  return [upper, lower].filter(Boolean).map(Number);
}

/** "Catorce nueve": in Central America the last zero is often left out. */
const SHORTENED = { upper: 30, lower: 20 };
const lengthened = (n: number | undefined, under: number): number | undefined => (n !== undefined && n < under ? n * TEN : n);
/** Below this no lower number is believed, so it was the rest of the upper one: "100 28" is 128. */
const REST_OF = 40;
/** Too long for one number: "12882", as the voice typing sometimes writes it. */
const GLUED = 1000;
const PULSE = { least: 30, most: 220 };

/** "100 28" and "14.9" as they were meant. */
function apart(numbers: readonly number[], parted: boolean): number[] {
  const whole = numbers.flatMap((n) => {
    if (n >= GLUED) return splitDigits(String(Math.round(n)));
    return parted || Number.isInteger(n) ? [n] : String(n).split('.').map(Number);
  });
  const [first, second, ...rest] = whole;
  const goesOn = first !== undefined && second !== undefined && first % HUNDRED === 0 && first > 0 && second < HUNDRED && (parted || rest.length > 0 || second < REST_OF);
  return goesOn ? [first + second, ...rest] : whole;
}

function pressureIn(sides: Sides): Partial<Measure> {
  const parted = sides.length > 1;
  const [left = [], right = [], ...more] = sides.map((side) => apart(side, parted));
  const [first, second, third] = parted ? [left.at(-1), ...right, ...more.flat()] : left;
  const upper = lengthened(first, SHORTENED.upper);
  const lower = lengthened(second, SHORTENED.lower);
  const { least, most } = SCALES.pressure;
  if (!within(upper, least, most)) return {};
  if (!within(lower, LOWER.least, LOWER.most) || lower === upper) return { upper: Math.round(upper) };
  const [high, low] = [Math.max(upper, lower), Math.min(upper, lower)];
  return { upper: Math.round(high), lower: Math.round(low), ...(within(third, PULSE.least, PULSE.most) ? { pulse: Math.round(third) } : {}) };
}

/** Thermometers of the United States: 98.6 is 37. */
const FAHRENHEIT = { least: 86, most: 110, zero: 32, each: 1.8 };
const tenth = (n: number): number => Math.round(n * TEN) / TEN;
function heatIn(all: readonly number[]): Partial<Measure> {
  const { least, most } = SCALES.heat;
  // "385" is 38.5 without its point.
  const spread = all.map((n) => (Number.isInteger(n) && n >= least * TEN && n <= most * TEN ? n / TEN : n));
  const at = spread.findIndex((n) => within(n, least, most) || within(n, FAHRENHEIT.least, FAHRENHEIT.most));
  const found = spread[at];
  if (found === undefined) return {};
  const after = spread[at + 1];
  // "38 cinco", "37 8": what follows is its tenths.
  const full = Number.isInteger(found) && after !== undefined && Number.isInteger(after) && after < TEN ? found + after / TEN : found;
  return { upper: tenth(full > most ? (full - FAHRENHEIT.zero) / FAHRENHEIT.each : full) };
}

const oneIn = (kind: 'sugar' | 'oxygen') => (all: readonly number[]): Partial<Measure> => {
  const { least, most } = SCALES[kind];
  const found = all.find((n) => Number.isInteger(n) && within(n, least, most));
  return found === undefined ? {} : { upper: found };
};
const READ: Record<Kind, (sides: Sides) => Partial<Measure>> = {
  pressure: pressureIn, heat: (sides) => heatIn(sides.flat()), sugar: (sides) => oneIn('sugar')(sides.flat()), oxygen: (sides) => oneIn('oxygen')(sides.flat()),
};

/** What was understood. Without `upper` there was no number to believe; a pressure without `lower` needs the other one. */
export type Heard = Partial<Measure> & { kind: Kind };

const named = <T extends string>(text: string, words: Readonly<Record<T, readonly string[]>>): T | undefined => {
  const said = listen(text);
  return (Object.keys(words) as T[]).find((key) => says(said, words[key]));
};

/** `kind`: what the page is showing. What they say wins over it, and so does a number that only makes sense as something else. */
export function understood(text: string, kind: Kind): Heard {
  const sides = numbersIn(text);
  const said = named<Kind>(text, HEARD.kinds);
  const read = (one: Kind): Heard => ({ kind: one, ...READ[one](sides) });
  const guess = said ?? (sides.length > 1 && READ.pressure(sides).lower !== undefined && kind !== 'heat' ? 'pressure' : kind);
  const first = read(guess);
  const other = !said && first.upper === undefined ? KINDS.map(read).find(({ upper }) => upper !== undefined) : undefined;
  const heard = other ?? first;
  const when = heard.kind === 'sugar' ? named<When>(text, HEARD.when) : undefined;
  const place = heard.kind === 'heat' ? named<Place>(text, HEARD.place) : undefined;
  return { ...heard, ...(when ? { when } : {}), ...(place ? { place } : {}) };
}

/** What they say when they are asked back: yes, no, another number, or what was missing. Null: nothing that answers it. */
export type Answer = { yes: boolean } | { heard: Heard } | { when: When } | { place: Place } | null;
export function answerIn(text: string, kind: Kind): Answer {
  const said = listen(text);
  // "No, ciento treinta sobre ochenta" is a correction, and it already says which.
  const heard = understood(text, kind);
  if (heard.kind === kind && isWhole(heard)) return { heard };
  if (says(said, ANSWERS.no)) return { yes: false };
  const when = kind === 'sugar' ? named<When>(text, HEARD.when) : undefined;
  if (when) return { when };
  const place = kind === 'heat' ? named<Place>(text, HEARD.place) : undefined;
  if (place) return { place };
  return says(said, ANSWERS.yes) ? { yes: true } : null;
}

/** The lower number alone, when it is all that was missing: "noventa", "nueve". */
export function lowerOf(text: string): number | undefined {
  return numbersIn(text).flat().map((n) => lengthened(n, SHORTENED.lower)).find((n): n is number => within(n, LOWER.least, LOWER.most));
}

/** Whether nothing is missing to say what it means. */
export const isWhole = (heard: Heard): heard is Heard & { upper: number } => heard.upper !== undefined && (heard.kind !== 'pressure' || heard.lower !== undefined);

/** What is typed on the page's own keys, which have no point and no space: "12882", "385". */
const MOST_DIGITS: Record<Kind, number> = { pressure: 6, sugar: 3, heat: 4, oxygen: 3 };
export const typable = (digits: string, kind: Kind): string => (kind === 'pressure' ? splitDigits(digits).join('') : digits).slice(0, MOST_DIGITS[kind]);
export function typed(digits: string, kind: Kind): Heard {
  if (!digits) return { kind };
  if (kind === 'pressure') { const [upper, lower] = splitDigits(digits); return { kind, ...pressureIn([[upper!, ...(lower === undefined ? [] : [lower])]]) }; }
  const n = Number(digits);
  // "385" is read as 38.5 by itself; "986" and "1013" are what a thermometer in Fahrenheit shows.
  return { kind, ...READ[kind]([[kind === 'heat' && n > SCALES.heat.most * TEN ? n / TEN : n]]) };
}

/** Roxi's and the search's way in: "presion:150/95", "azucar:210", or the kind alone. */
const STARTS: Record<string, Kind> = { presion: 'pressure', azucar: 'sugar', fiebre: 'heat', oxigeno: 'oxygen' };
export function fromStart(start: string | undefined): Heard | null {
  const [name = '', numbers = ''] = (start ?? '').split(':');
  const kind = STARTS[plain(name)];
  return kind ? understood(numbers, kind) : null;
}
/** Undefined when a kind of reading was not even mentioned. */
export function startOf(text: string): string | undefined {
  const kind = named<Kind>(text, HEARD.kinds);
  if (!kind) return undefined;
  const heard = understood(text, kind);
  const name = Object.keys(STARTS).find((key) => STARTS[key] === heard.kind)!;
  if (heard.upper === undefined) return name;
  return `${name}:${[heard.upper, heard.lower].filter((n) => n !== undefined).join('/')}`;
}
