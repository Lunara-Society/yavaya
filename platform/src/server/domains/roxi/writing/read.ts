import { parseAmount } from '../amount';
import { plain } from '../guides/listen';
import { table } from './table';

/**
 * The facts in a sentence: how much, how many, when, for how long and where. "Trabajé cuatro años y ganaba 9 mil" has
 * two, and Roxi must not ask for what she was just told. Nothing is guessed: what cannot be read is asked.
 */

/** A number with its separators, a word, or one of the marks that say what a number is. Matches "1,350", "12:30", "7½", "pesos", "$" and "%"; rejects "!" and spaces. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cd%5B%5Cd.%2C%3A%2F%5D%2A%5B%C2%BC%C2%BD%C2%BE%5D%3F%7C%5B%C2%BC%C2%BD%C2%BE%5D%7C%5Ba-z%5D%2B%7C%5B%24%25%5D */
export const PIECE = /\d[\d.,:/]*[¼½¾]?|[¼½¾]|[a-z]+|[$%]/g;
/** What ends a sentence, stuck to a number. Matches the "." of "300."; rejects "3.5". Tester: https://regex101.com/?flavor=javascript&regex=%5B.%2C%3A%2F%5D%2B%24 */
const TAIL = /[.,:/]+$/;
const DIGIT = '0123456789';
const isNumber = (piece: string | undefined): boolean => piece !== undefined && DIGIT.includes(piece[0]!);
/** Parts of one, as telephones write them, and with a bar: "7½ libras", "1/2 libra". */
const SIGNS: Readonly<Record<string, number>> = table({ '¼': 0.25, '½': 0.5, '¾': 0.75 });
const BARS: Readonly<Record<string, number>> = table({ '1/4': 0.25, '1/2': 0.5, '3/4': 0.75, '1/3': 1 / 3, '2/3': 2 / 3 });
/** Only before one of these: alone, "1/2" is the first of February. */
const MEASURED = new Set(['libra', 'libras', 'lb', 'lbs', 'kilo', 'kilos', 'kg', 'onza', 'onzas', 'taza', 'tazas', 'cup', 'cups', 'litro', 'litros', 'galon', 'galones', 'cucharada', 'cucharadas', 'cucharadita', 'cucharaditas', 'pound', 'pounds', 'metro', 'metros', 'manzana', 'manzanas', 'docena', 'quintal', 'pulgada', 'pulgadas']);
const partAt = (pieces: readonly string[], at: number): number | undefined => SIGNS[pieces[at] ?? ''] ?? (MEASURED.has(pieces[at + 1] === 'de' ? pieces[at + 2] ?? '' : pieces[at + 1] ?? '') ? BARS[pieces[at] ?? ''] : undefined);

const ONES: Readonly<Record<string, number>> = table({
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500,
  seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
});
const TIMES: Readonly<Record<string, number>> = table({ mil: 1_000, thousand: 1_000, millon: 1_000_000, millones: 1_000_000 });
/** "un", "una" and "uno" are mostly not numbers: "una moto". */
const WEAK = ['un', 'una', 'uno', 'one'];
/** "Quince" is also the party of a daughter. */
const PARTY = ['los quince', 'sus quince', 'de quince', 'mis quince'];

const UNITS: Readonly<Record<string, Unit>> = table({
  ano: 'year', anos: 'year', year: 'year', years: 'year', mes: 'month', meses: 'month', month: 'month', months: 'month', semana: 'week', semanas: 'week', week: 'week', weeks: 'week',
  quincena: 'fortnight', quincenas: 'fortnight', dia: 'day', dias: 'day', day: 'day', days: 'day', hora: 'hour', horas: 'hour', hour: 'hour', hours: 'hour', minuto: 'minute', minutos: 'minute', minutes: 'minute',
});
export type Unit = 'year' | 'month' | 'fortnight' | 'week' | 'day' | 'hour' | 'minute';
const MONEY: Readonly<Record<string, string | null>> = table({
  cordoba: 'ni', cordobas: 'ni', quetzal: 'gt', quetzales: 'gt', lempira: 'hn', lempiras: 'hn', lps: 'hn', colon: 'cr', colones: 'cr', balboa: 'pa', balboas: 'pa',
  peso: null, pesos: null, dolar: null, dolares: null, dollars: null, usd: null, $: null, varos: null, reales: null, pisto: null, plata: null,
});
const PEOPLE = ['personas', 'persona', 'invitados', 'amigos', 'hermanos', 'hermanas', 'companeros', 'primos', 'people', 'gentes', 'adultos', 'ninos'];
/** To grams, millilitres or units, so that two sizes can be compared. */
const SIZES: Readonly<Record<string, readonly [of: 'weight' | 'liquid' | 'count', by: number]>> = table({
  gramo: ['weight', 1], gramos: ['weight', 1], g: ['weight', 1], gr: ['weight', 1], grs: ['weight', 1], kilo: ['weight', 1_000], kilos: ['weight', 1_000], kg: ['weight', 1_000], libra: ['weight', 453.592], libras: ['weight', 453.592], lb: ['weight', 453.592], lbs: ['weight', 453.592],
  onza: ['weight', 28.3495], onzas: ['weight', 28.3495], oz: ['weight', 28.3495], quintal: ['weight', 45_359.2], quintales: ['weight', 45_359.2], ml: ['liquid', 1], mililitros: ['liquid', 1], litro: ['liquid', 1_000], litros: ['liquid', 1_000], l: ['liquid', 1_000], galon: ['liquid', 3_785.41], galones: ['liquid', 3_785.41],
  rollo: ['count', 1], rollos: ['count', 1], unidad: ['count', 1], unidades: ['count', 1], piezas: ['count', 1], paquetes: ['count', 1], bolsas: ['count', 1], sobres: ['count', 1], latas: ['count', 1], docena: ['count', 12], docenas: ['count', 12],
});

export type Quantity = {
  value: number; at: number; end: number;
  unit?: Unit; percent?: true; people?: true; country?: string; money?: true;
  size?: readonly [of: 'weight' | 'liquid' | 'count', amount: number];
  watts?: true;
  /** The words before it, the closest first. */
  before: readonly string[];
  after: readonly string[];
};
export type Reading = { pieces: readonly string[]; quantities: readonly Quantity[] };

const LOOK_BACK = 6;
/** Taken apart once, and read many times. */
export function read(text: string): Reading {
  const pieces = (plain(text).match(PIECE) ?? []).map((piece) => (isNumber(piece) ? piece.replace(TAIL, '') : piece));
  const quantities: Quantity[] = [];
  for (let at = 0; at < pieces.length; at += 1) {
    const found = numberAt(pieces, at);
    if (!found) continue;
    const { value, end } = found;
    const [next, afterNext, previous] = [pieces[end], pieces[end + 1], pieces[at - 1]];
    const weak = WEAK.includes(pieces[at]!) && end === at + 1;
    const unit = next ? UNITS[next] : undefined;
    const size = next ? SIZES[next] : undefined;
    // "una moto" says nothing; "una semana", "un kilo" and "un mil" do.
    if (weak && !unit && !size) continue;
    if (PARTY.includes(`${previous} ${pieces[at]}`)) continue;
    const coin = next !== undefined && next in MONEY ? next : previous === '$' ? '$' : undefined;
    quantities.push({
      value, at, end,
      ...(unit ? { unit } : {}),
      ...(next === '%' || (next === 'por' && afterNext === 'ciento') ? { percent: true as const } : {}),
      ...((next && PEOPLE.includes(next)) || ['somos', 'entre', 'eramos', 'seremos'].includes(previous ?? '') ? { people: true as const } : {}),
      ...(coin ? { money: true as const, ...(MONEY[coin] ? { country: MONEY[coin]! } : {}) } : {}),
      ...(size ? { size: [size[0], value * size[1]] as const } : {}),
      ...(next && ['w', 'watts', 'watt', 'vatios'].includes(next) ? { watts: true as const } : {}),
      before: pieces.slice(Math.max(0, at - LOOK_BACK), at).reverse(),
      after: pieces.slice(end, end + LOOK_BACK),
    });
    // The "ciento" of "15 por ciento" is not a hundred.
    at = (next === 'por' && afterNext === 'ciento' ? end + 2 : end) - 1;
  }
  return { pieces, quantities };
}

/** "9 mil", "nueve mil quinientos", "1,350": the number that starts here, and where it ends. */
function numberAt(pieces: readonly string[], start: number): { value: number; end: number } | null {
  const first = pieces[start]!;
  const share = partAt(pieces, start);
  if (share !== undefined) return { value: share, end: start + 1 };
  if (isNumber(first)) {
    const sign = SIGNS[first.at(-1)!];
    if (sign) return { value: parseAmount(first.slice(0, -1)) + sign, end: start + 1 };
    // An hour or a date is read somewhere else.
    if (first.includes(':') || first.includes('/')) return null;
    const value = parseAmount(first);
    if (!Number.isFinite(value)) return null;
    const more = partAt(pieces, start + 1);
    if (more !== undefined) return { value: value + more, end: start + 2 };
    const by = TIMES[pieces[start + 1] ?? ''];
    if (!by) return { value, end: start + 1 };
    // "2 mil 500".
    const rest = isNumber(pieces[start + 2]) ? parseAmount(pieces[start + 2]!) : Number.NaN;
    return rest < by && !(pieces[start + 3]! in UNITS) ? { value: value * by + rest, end: start + 3 } : { value: value * by, end: start + 2 };
  }
  if (!(first in ONES) && !(first in TIMES)) return null;
  let [total, part, at] = [0, 0, start];
  for (; at < pieces.length; at += 1) {
    const word = pieces[at]!;
    if (word === 'y' && at > start && (ONES[pieces[at + 1] ?? ''] ?? 99) < 10 && part >= 30 && part % 10 === 0) continue;
    if (word in ONES) {
      // "dos tres" are two numbers.
      if (part % 100 !== 0 && !(part % 100 >= 30 && ONES[word]! < 10)) break;
      part += ONES[word]!;
    } else if (word in TIMES) { total += (part || 1) * TIMES[word]!; part = 0; } else break;
  }
  return { value: total + part, end: at };
}

// Time ------------------------------------------------------------------------
const MONTHS: Readonly<Record<string, number>> = table({ enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5, julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11, january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 });
const WEEKDAYS: Readonly<Record<string, number>> = table({ domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6, sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 });
const DAY = 86_400_000;
/** Days are counted at midnight in UTC: "today" is given by whoever knows where the person is. */
const day = (year: number, month: number, date: number): Date => new Date(Date.UTC(year, month, date));
const isReal = (made: Date, month: number, date: number): boolean => made.getUTCMonth() === month && made.getUTCDate() === date;
export const iso = (date: Date): string => date.toISOString().slice(0, 10);
export function plus(from: Date, many: number, unit: Unit): Date {
  if (unit === 'year' || unit === 'month') {
    const months = from.getUTCMonth() + Math.trunc(many) * (unit === 'year' ? 12 : 1) + (unit === 'year' ? Math.round((many % 1) * 12) : 0);
    const last = new Date(Date.UTC(from.getUTCFullYear(), months + 1, 0)).getUTCDate();
    // A month after 31 January is 28 February, not 3 March.
    return new Date(Date.UTC(from.getUTCFullYear(), months, Math.min(from.getUTCDate(), last)) + (unit === 'month' ? Math.round((many % 1) * 30) * DAY : 0));
  }
  return new Date(from.getTime() + many * { fortnight: 15 * DAY, week: 7 * DAY, day: DAY, hour: DAY / 24, minute: DAY / 1_440 }[unit]);
}

const HALF = ['medio', 'media'];
/** "3 años y 2 meses", "dos años y medio": as one amount of time, or null. */
export function lasting({ pieces, quantities }: Reading): { of: ReadonlyArray<readonly [number, Unit]>; at: number; end: number } | null {
  const long = quantities.filter(({ unit }) => unit && unit !== 'hour' && unit !== 'minute');
  const first = long[0];
  if (!first) {
    // "año y medio".
    const at = pieces.findIndex((piece, i) => piece === 'ano' && pieces[i + 1] === 'y' && HALF.includes(pieces[i + 2] ?? ''));
    return at < 0 ? null : { of: [[1.5, 'year']], at, end: at + 3 };
  }
  const of: Array<readonly [number, Unit]> = [[first.value + (pieces[first.end + 1] === 'y' && HALF.includes(pieces[first.end + 2] ?? '') ? 0.5 : 0), first.unit!]];
  const second = long[1];
  if (second && second.at - first.end <= 2) of.push([second.value, second.unit!]);
  return { of, at: first.at, end: (second && second.at - first.end <= 2 ? second.end : first.end) + 1 };
}
export const shift = (from: Date, long: ReadonlyArray<readonly [number, Unit]>, way: 1 | -1): Date => long.reduce((at, [many, unit]) => plus(at, many * way, unit), from);

/** "2026-01-15" and "15/01/2026". Matches "15/1" and "15/1/26"; rejects "1/2/3/4". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%5Cd%7B1%2C2%7D%29%5C%2F%28%5Cd%7B1%2C2%7D%29%28%3F%3A%5C%2F%28%5Cd%7B2%7D%7C%5Cd%7B4%7D%29%29%3F%24 */
const SLASHED = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/;
/** A day as a date field sends it. Matches "2026-01-15" anywhere; rejects "15-01-2026". Tester: https://regex101.com/?flavor=javascript&regex=%5Cb%28%5Cd%7B4%7D%29-%28%5Cd%7B2%7D%29-%28%5Cd%7B2%7D%29%5Cb */
const ISO = /\b(\d{4})-(\d{2})-(\d{2})\b/;
const isYear = (piece: string | undefined): boolean => piece !== undefined && piece.length === 4 && isNumber(piece) && Number(piece) >= 1950 && Number(piece) <= 2100;

/**
 * The day somebody means. `way`: whether they talk about what happened ("empecé en marzo") or what will ("para marzo").
 * `used`: which pieces said it, so that the rest can be read as something else.
 */
/** Those that fall on the same day in every country here. */
const FEASTS: ReadonlyArray<readonly [string, month: number, date: number]> = [['navidad', 11, 25], ['nochebuena', 11, 24], ['ano nuevo', 0, 1], ['san valentin', 1, 14], ['christmas', 11, 25], ['new year', 0, 1]];

export function dayIn(text: string, today: Date, way: 'past' | 'future'): { date: Date; used: readonly number[] } | null {
  const exact = ISO.exec(text);
  if (exact) {
    const made = day(Number(exact[1]), Number(exact[2]) - 1, Number(exact[3]));
    if (isReal(made, Number(exact[2]) - 1, Number(exact[3]))) return { date: made, used: [] };
  }
  const reading = read(text);
  const { pieces, quantities } = reading;
  const year = today.getUTCFullYear();
  const turn = (made: (year: number) => Date): Date => {
    const now = made(year);
    if (way === 'past') return now > today ? made(year - 1) : now;
    return now < today ? made(year + 1) : now;
  };
  for (let at = 0; at < pieces.length; at += 1) {
    const piece = pieces[at]!;
    const slashed = SLASHED.exec(piece);
    if (slashed) {
      const [date, month] = [Number(slashed[1]), Number(slashed[2]) - 1];
      const given = slashed[3] ? Number(slashed[3].length === 2 ? `20${slashed[3]}` : slashed[3]) : null;
      const made = given ? day(given, month, date) : turn((one) => day(one, month, date));
      if (isReal(made, month, date)) return { date: made, used: [at] };
    }
    if (piece in MONTHS && !(piece === 'may' && pieces[at - 1] !== 'in')) {
      const month = MONTHS[piece]!;
      const yearAt = [at + 1, at + 2].find((i) => isYear(pieces[i]) && (i === at + 1 || ['de', 'del'].includes(pieces[at + 1]!)));
      // "15 de enero", "january 15", "el 1 de mayo".
      const number = quantities.find(({ end, value }) => value >= 1 && value <= 31 && Number.isInteger(value) && (end === at || (end === at - 1 && pieces[end] === 'de'))) ?? quantities.find(({ at: from, value }) => from === at + 1 && value <= 31);
      const date = number?.value ?? 1;
      const made = yearAt !== undefined ? day(Number(pieces[yearAt]), month, date) : turn((one) => day(one, month, date));
      if (isReal(made, month, date)) return { date: made, used: [at, ...(yearAt !== undefined ? [yearAt] : []), ...(number ? [number.at] : [])] };
    }
    if (piece === 'hoy' || piece === 'today') return { date: today, used: [at] };
    if (piece === 'ayer' || piece === 'yesterday') return { date: plus(today, -1, 'day'), used: [at] };
    if (piece === 'anteayer' || piece === 'antier') return { date: plus(today, -2, 'day'), used: [at] };
    if (piece === 'manana' || piece === 'tomorrow') {
      // "a las 5 de la mañana" is an hour, not tomorrow.
      if (['la', 'cada'].includes(pieces[at - 1] ?? '')) continue;
      return { date: plus(today, pieces[at - 1] === 'pasado' ? 2 : 1, 'day'), used: [at] };
    }
    if (piece in WEEKDAYS) {
      const away = (WEEKDAYS[piece]! - today.getUTCDay() + 7) % 7;
      return { date: plus(today, way === 'past' ? (away === 0 ? 0 : away - 7) : away === 0 ? 7 : away, 'day'), used: [at] };
    }
    if (piece === 'fin' && pieces[at + 1] === 'de' && ['mes', 'ano'].includes(pieces[at + 2] ?? '')) return { date: pieces[at + 2] === 'mes' ? day(year, today.getUTCMonth() + 1, 0) : day(year, 11, 31), used: [at, at + 2] };
    const feast = FEASTS.find(([name]) => name.split(' ').every((word, i) => pieces[at + i] === word));
    if (feast) return { date: turn((one) => day(one, feast[1], feast[2])), used: feast[0].split(' ').map((_, i) => at + i) };
    if (['semana', 'mes', 'ano'].includes(piece) && (pieces[at + 1] === 'pasada' || pieces[at + 1] === 'pasado')) return { date: piece === 'semana' ? plus(today, -7, 'day') : plus(today, -1, piece === 'mes' ? 'month' : 'year'), used: [at, at + 1] };
    if (piece === 'semana' && ['otra', 'proxima'].includes(pieces[at - 1] ?? '')) return { date: plus(today, 7, 'day'), used: [at] };
    if (piece === 'mes' && ['otro', 'proximo'].includes(pieces[at - 1] ?? '')) return { date: plus(today, 1, 'month'), used: [at] };
  }
  const long = lasting(reading);
  if (long) {
    const lead = pieces.slice(Math.max(0, long.at - 4), long.at);
    const says = (words: readonly string[]) => lead.some((word) => words.includes(word));
    // "hace 3 años", "llevo dos años", "trabajé 4 años", "después de 11 años": that long ago.
    if (way === 'past') return { date: shift(today, long.of, -1), used: range(long.at, long.end) };
    if (says(['en', 'dentro', 'in'])) return { date: shift(today, long.of, 1), used: range(long.at, long.end) };
  }
  // "desde 2019".
  const alone = pieces.findIndex((piece, i) => isYear(piece) && ['desde', 'en', 'since', 'del', 'de'].includes(pieces[i - 1] ?? ''));
  return alone >= 0 && way === 'past' ? { date: day(Number(pieces[alone]), 0, 1), used: [alone] } : null;
}
const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

/** "17:30". Matches "5:30" and "17:05"; rejects "5:7". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%5Cd%7B1%2C2%7D%29%3A%28%5Cd%7B2%7D%29%24 */
const CLOCK = /^(\d{1,2}):(\d{2})$/;
const NIGHT = ['tarde', 'noche', 'pm'];
/** The hour of a reminder as "17:30", or null. Without "de la tarde", from 1 to 6 is the afternoon: nobody asks to be called at 3 in the morning. */
export function hourIn(text: string): string | null {
  const { pieces, quantities } = read(text);
  const near = (at: number) => pieces.slice(at, at + 5);
  const say = (hour: number, minute: number, at: number): string | null => {
    const words = near(at);
    const late = words.some((word) => NIGHT.includes(word)) || (words[0] === 'p' && words[1] === 'm');
    const early = words.includes('manana') || words.includes('madrugada') || words.includes('am') || (words[0] === 'a' && words[1] === 'm');
    const real = hour < 12 && (late || (!early && hour >= 1 && hour <= 6)) ? hour + 12 : hour === 12 && early ? 0 : hour;
    return real <= 23 && minute <= 59 ? `${String(real).padStart(2, '0')}:${String(minute).padStart(2, '0')}` : null;
  };
  for (let at = 0; at < pieces.length; at += 1) {
    const clock = CLOCK.exec(pieces[at]!);
    if (clock) return say(Number(clock[1]), Number(clock[2]), at + 1);
  }
  const hour = quantities.find(({ value, before, after, unit, money }) => !unit && !money && Number.isInteger(value) && value >= 1 && value <= 23 && (['las', 'la', 'at'].includes(before[0] ?? '') || ['am', 'pm'].includes(after[0] ?? '') || (after[0] === 'de' && after[1] === 'la' && [...NIGHT, 'manana'].includes(after[2] ?? ''))));
  if (hour) return say(hour.value, hour.after[0] === 'y' ? (HALF.includes(hour.after[1] ?? '') ? 30 : hour.after[1] === 'cuarto' ? 15 : 0) : 0, hour.end);
  if (pieces.includes('mediodia')) return '12:00';
  const part = pieces.findIndex((piece, i) => ['tarde', 'noche', 'manana'].includes(piece) && ['la', 'esta'].includes(pieces[i - 1] ?? ''));
  return part < 0 ? null : { manana: '09:00', tarde: '15:00', noche: '19:00' }[pieces[part] as 'manana' | 'tarde' | 'noche'];
}

/** In minutes or hours from now ("en dos horas", "en 20 minutos"), or null. */
export function soonIn(text: string): number | null {
  const soon = read(text).quantities.find(({ unit, before }) => (unit === 'hour' || unit === 'minute') && ['en', 'dentro', 'de', 'in'].includes(before[0] ?? ''));
  return soon ? soon.value * (soon.unit === 'hour' ? 60 : 1) : null;
}

/** How often it comes back. A day of the week said as many ("los martes") is every week. */
export type Again = 'h4' | 'h6' | 'h8' | 'h12' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly';
export function againIn(text: string): Again | null {
  const { pieces, quantities } = read(text);
  // "Cada 8 horas". Of other hours, none: it is better not to say yes to what she cannot do.
  const apart = quantities.find(({ unit, before }) => unit === 'hour' && ['cada', 'every'].includes(before[0] ?? ''));
  if (apart) return ([4, 6, 8, 12].includes(apart.value) ? `h${apart.value}` : null) as Again | null;
  if (pieces.some((piece, i) => piece === 'lunes' && ['a', 'al'].includes(pieces[i + 1] ?? '') && pieces[i + 2] === 'viernes') || pieces.some((piece, i) => piece === 'dias' && ['laborales', 'habiles'].includes(pieces[i + 1] ?? '')) || pieces.includes('weekdays') || (pieces.includes('monday') && pieces.includes('friday'))) return 'weekdays';
  const after = (first: string, second: string) => pieces.some((piece, i) => piece === first && pieces[i + 1] === second);
  if (after('cada', 'dia') || (after('todos', 'los') && pieces.some((piece, i) => piece === 'los' && pieces[i + 1] === 'dias')) || pieces.includes('diario') || after('every', 'day') || after('cada', 'noche') || after('cada', 'manana') || (after('todas', 'las') && ['noches', 'mananas', 'tardes'].some((part) => pieces.includes(part)))) return 'daily';
  if (after('cada', 'mes') || after('los', 'dias') || pieces.includes('mensual') || (pieces.includes('todos') && pieces.includes('meses')) || after('every', 'month')) return 'monthly';
  if (after('cada', 'ano') || pieces.includes('cumpleanos') || pieces.includes('cumple') || after('every', 'year')) return 'yearly';
  if (after('cada', 'semana') || pieces.some((piece, i) => piece in WEEKDAYS && ['cada', 'los', 'every'].includes(pieces[i - 1] ?? ''))) return 'weekly';
  return null;
}

// Places -----------------------------------------------------------------------
/** The countries by their names, their people and the towns that are only theirs. */
const LANDS: Readonly<Record<string, string>> = table({
  ni: 'nicaragua|nica|nicas|nicaraguense|nicaraguenses|nicaraguan|managua|masaya|matagalpa|esteli|jinotega|chinandega|rivas|bluefields|juigalpa|jinotepe|ocotal|boaco',
  gt: 'guatemala|guatemalteco|guatemalteca|guatemalan|chapin|chapina|xela|quetzaltenango|escuintla|mixco|coban|huehuetenango|villa nueva',
  sv: 'el salvador|san salvador|salvadoran|salvadoreno|salvadorena|soyapango|sonsonate|usulutan|ahuachapan|mejicanos|guanaco',
  hn: 'honduras|honduran|hondureno|hondurena|catracho|catracha|tegucigalpa|san pedro sula|la ceiba|choluteca|comayagua|choloma|tegus',
  cr: 'costa rica|costa rican|costarricense|tico|tica|ticos|alajuela|heredia|puntarenas|guanacaste|desamparados',
  pa: 'panama|panamanian|panameno|panamena|chiriqui|chitre|veraguas|arraijan',
  mx: 'mexico|mexican|mexicano|mexicana|tapachula|chiapas|cdmx|guadalajara|monterrey|oaxaca|veracruz',
  bz: 'belice|belize|beliceno', us: 'estados unidos|eeuu|usa|miami|houston|los angeles|nueva york', es: 'espana|madrid|barcelona|sevilla',
});
const NAMES = Object.entries(LANDS).flatMap(([code, names]) => names.split('|').map((name) => [code, name.split(' ')] as const));
/** Before the name of a country they are going to, which is not where they are. */
const GOING = ['a', 'para', 'hacia', 'visitar', 'to', 'conocer'];

/** The country somebody is in. `any`: they were just asked for it, so any name is the answer. */
export function countryIn(text: string, any = false): string | null {
  const { pieces, quantities } = read(text);
  for (const [code, name] of NAMES) {
    const at = pieces.findIndex((_, i) => name.every((word, k) => pieces[i + k] === word));
    // "A Nicaraguan passport": in English that "a" goes nowhere.
    if (at >= 0 && (any || name[name.length - 1]!.endsWith('an') || !GOING.includes(pieces[at - 1] ?? ''))) return code;
  }
  return quantities.find(({ country }) => country)?.country ?? null;
}
