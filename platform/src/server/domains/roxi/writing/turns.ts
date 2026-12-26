import { plain } from '../guides/listen';
import type { TurnTrade } from '@/server/domains/turns/base';
import type { Span, Week } from '@/ui/turns/times';
import { parseAmount } from '../amount';
import { capital, firstOf, placeIn, words } from './text';
import { table } from './table';

/**
 * "Reserva tu turno" (docs/TURNS.md), in the words of whoever asks: "quiero apartar un turno en la barbería", "atiendo de
 * lunes a viernes de 8 a 5, corte 150". She fills in the form with what she understood, and they look at it.
 */
export type ToldService = { name: string; minutes: number; /** In whole money, as they said it. */ price?: number };
export type Told = { week?: Week; services: ToldService[]; trade?: TurnTrade; name?: string };
export type TurnSaid = { how: 'find'; trade?: TurnTrade; place?: string } | { how: 'offer'; told: Told | null } | { how: 'mine' };

/** A dash that means "to". Matches the one of "8:00-17:00", "8am - 6pm" and "L-V"; rejects the one of "mecánico-eléctrico". Tester: https://regex101.com/?flavor=javascript&flags=giu&regex=%28%3F%3C%3D%5Cd%7C%5Bap%5D%5C.%3Fm%5C.%3F%7C%28%3F%3C%21%5Cp%7BL%7D%29%5Blmxjvsd%5D%29%5Cs*%5B-%E2%80%93%E2%80%94%5D%5Cs*%28%3F%3D%5Cd%7C%5Blmxjvsd%5D%28%3F%21%5Cp%7BL%7D%29%29 */
const DASH = /(?<=\d|[ap]\.?m\.?|(?<!\p{L})[lmxjvsd])\s*[-–—]\s*(?=\d|[lmxjvsd](?!\p{L}))/giu;
/** A day by its letter, only where an hour or another day follows. Matches the "L" of "L a V" and the "S" of "S 8am"; rejects the "s" of "las 8". Tester: https://regex101.com/?flavor=javascript&flags=giu&regex=%28%3F%3C%21%5B%5Cp%7BL%7D%24%5D%29%28%5Blmxjvsd%5D%29%28%3F%3D%3A%3F%5Cs%2B%28%3F%3A%5Cd%7Ca%5Cs%2B%5Blmxjvsd%5D%28%3F%21%5Cp%7BL%7D%29%29%7C%3A%3F%5Cs*%24%29 */
const LETTER_DAY = /(?<![\p{L}$])([lmxjvsd])(?=:?\s+(?:\d|a\s+[lmxjvsd](?!\p{L}))|:?\s*$)/giu;
/** The day at the other end of "L a V". Tester: https://regex101.com/?flavor=javascript&flags=giu&regex=%28%3F%3C%3D%28%3F%3Alunes%7Cmartes%7Cmiercoles%7Cjueves%7Cviernes%7Csabado%7Cdomingo%29%5Cs%2Ba%5Cs%2B%29%28%5Blmxjvsd%5D%29%28%3F%21%5Cp%7BL%7D%29 */
const LAST_LETTER = /(?<=(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\s+a\s+)([lmxjvsd])(?!\p{L})/giu;
/** Matches "medio día" and "medio dia"; rejects "mediodía". Tester: https://regex101.com/?flavor=javascript&flags=giu&regex=medio%5Cs%2Bd%5B%C3%ADi%5Da */
const HALF_DAY = /medio\s+d[íi]a/giu;
const LETTERS: Readonly<Record<string, string>> = table({ l: 'lunes', m: 'martes', x: 'miercoles', j: 'jueves', v: 'viernes', s: 'sabado', d: 'domingo' });
/** "L-V 8am-6pm" and "de lunes a viernes de 8am a 6pm" say the same. */
const regular = (text: string): string => text.replace(DASH, ' a ').replace(HALF_DAY, 'mediodía').replace(LETTER_DAY, (letter: string) => LETTERS[letter.toLowerCase()]!).replace(LAST_LETTER, (letter: string) => LETTERS[letter.toLowerCase()]!);

const NOON = 720;
const DAY_END = 1440;
const DAYS: Readonly<Record<string, number>> = table({
  domingo: 0, domingos: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6, sabados: 6,
  dom: 0, lun: 1, mar: 2, mie: 3, mier: 3, jue: 4, vie: 5, sab: 6,
  sunday: 0, sundays: 0, monday: 1, mondays: 1, tuesday: 2, tuesdays: 2, wednesday: 3, wednesdays: 3, thursday: 4, thursdays: 4, friday: 5, fridays: 5, saturday: 6, saturdays: 6,
});
const MANY_DAYS: ReadonlyArray<readonly [phrase: string, days: readonly number[]]> = [
  ['todos los dias', [0, 1, 2, 3, 4, 5, 6]], ['toda la semana', [0, 1, 2, 3, 4, 5, 6]], ['every day', [0, 1, 2, 3, 4, 5, 6]], ['entre semana', [1, 2, 3, 4, 5]], ['weekdays', [1, 2, 3, 4, 5]],
  ['fines de semana', [6, 0]], ['fin de semana', [6, 0]], ['weekends', [6, 0]],
];
const HOURS: Readonly<Record<string, number>> = table({ una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 });
/** "8", "8:30", "17:00". Matches those; rejects "150" and "8,5". Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%5Cd%7B1%2C2%7D%29%28%3F%3A%3A%28%5B0-5%5D%5Cd%29%29%3F%24 */
const CLOCK = /^(\d{1,2})(?::([0-5]\d))?$/;
/** Whatever ends a sentence stuck to a number. Matches the "," of "150,"; rejects "1,500". Tester: https://regex101.com/?flavor=javascript&regex=%5B.%2C%3A%2F%5D%2B%24 */
const TAIL = /[.,:/]+$/;
const TO = ['a', 'hasta', 'al', 'to', 'until', 'till'];

type Hour = { minutes: number; end: number; half?: 'am' | 'pm' };
/** An hour that starts at this word: "8", "las 8 y media", "5 de la tarde", "mediodía". */
function hourAt(said: readonly string[], start: number): Hour | null {
  let at = start;
  while (['las', 'la', 'el', 'eso', 'de'].includes(said[at] ?? '') && at - start < 2) at += 1;
  if (said[at] === 'mediodia' || said[at] === 'noon') return { minutes: NOON, end: at + 1, half: 'pm' };
  if (said[at] === 'medianoche' || said[at] === 'midnight') return { minutes: DAY_END, end: at + 1, half: 'pm' };
  const digits = CLOCK.exec(said[at] ?? '');
  const hour = digits ? Number(digits[1]) : HOURS[said[at] ?? ''];
  if (hour === undefined || hour > 24) return null;
  let minutes = hour * 60 + Number(digits?.[2] ?? 0);
  at += 1;
  if (said[at] === 'y' && ['media', 'cuarto'].includes(said[at + 1] ?? '')) { minutes += said[at + 1] === 'media' ? 30 : 15; at += 2; }
  const says = (...wanted: string[]) => wanted.every((word, i) => said[at + i] === word);
  for (const [phrase, half] of [['de la manana', 'am'], ['de la madrugada', 'am'], ['de la tarde', 'pm'], ['de la noche', 'pm'], ['in the morning', 'am'], ['in the afternoon', 'pm'], ['at night', 'pm'], ['am', 'am'], ['pm', 'pm'], ['a m', 'am'], ['p m', 'pm']] as const) {
    const parts = phrase.split(' ');
    if (says(...parts)) return { minutes, end: at + parts.length, half };
  }
  return { minutes, end: at };
}
/** "de 8 a 5", "de 1 a 6 pm", "entre 9 y 6". */
function hoursAt(said: readonly string[], start: number): { span: Span; end: number } | null {
  const first = hourAt(said, ['de', 'desde', 'from', 'entre'].includes(said[start] ?? '') ? start + 1 : start);
  if (!first) return null;
  const joined = TO.includes(said[first.end] ?? '') || (said[first.end] === 'y' && said[start] === 'entre');
  const second = joined ? hourAt(said, first.end + 1) : null;
  if (!second) return null;
  const span = between(first, second);
  return span ? { span, end: second.end } : null;
}
const EARLY = 360;
/** A shop opens in the morning unless the hour is only possible after it, and closes later than it opens. */
function between(first: Hour, second: Hour): Span | null {
  let [from, to] = [first.minutes, second.minutes];
  if (from < NOON && (first.half === 'pm' || (!first.half && from < EARLY && from >= 60))) from += NOON;
  if (to < NOON && (second.half === 'pm' || to <= from)) to += NOON;
  return from < to && to <= DAY_END ? [from, to] : null;
}

const SHUT = ['cerrado', 'cierro', 'cerramos', 'no abro', 'no abrimos', 'no atiendo', 'no trabajo', 'descanso', 'libre', 'menos', 'excepto', 'closed', 'except', 'off'];
const BREAK = ['almuerzo', 'almorzar', 'mediodia', 'cierro', 'descanso', 'cerrado', 'cerramos', 'lunch', 'closed', 'close'];
const ONLY_UNTIL = ['hasta', 'until', 'till'];
const USUAL: Span = [480, 1020];

const NEGATED = ['cerrado', 'no', 'closed', 'descanso', 'libre'];
const OTHERS = ['los demas dias', 'el resto de la semana', 'el resto de los dias', 'los otros dias', 'the other days', 'the rest of the week'];
const OPENS = ['abro', 'abrimos', 'entro', 'empiezo', 'atiendo', 'abre', 'open'];
const CLOSES = ['cierro', 'cerramos', 'salgo', 'termino', 'cierra', 'close'];

/** What was said, in its order: days, hours, or until when. */
type Event = { days: readonly number[] | 'others' } | { hours: Span } | { until: Hour };
type Heard = { week?: Week; /** What was not about days or hours. */ rest: string[] };
function weekIn(said: readonly string[], raw: readonly string[]): Heard {
  const shut = new Set<number>();
  const used = new Set<number>();
  const events: Event[] = [];
  let rest: Span | null = null;
  let shutUntil = -1;
  const use = (from: number, to: number) => { for (let i = from; i < to; i += 1) used.add(i); };
  const near = (at: number, wanted: readonly string[], far: number) => firstOf(said.slice(Math.max(0, at - far), at), wanted) !== null;
  const opensAt = (at: number) => (['de', 'desde', 'from', 'entre'].includes(said[at] ?? '') || CLOCK.test(said[at] ?? '') || (said[at] ?? '') in HOURS ? hoursAt(said, at) : null);
  for (let at = 0; at < said.length; at += 1) {
    const others = OTHERS.find((phrase) => phrase.split(' ').every((word, i) => said[at + i] === word));
    if (others) { const end = at + others.split(' ').length; events.push({ days: 'others' }); use(at, end); at = end - 1; continue; }
    const many = MANY_DAYS.find(([phrase]) => phrase.split(' ').every((word, i) => said[at + i] === word));
    const day = DAYS[said[at]!];
    if (many || day !== undefined) {
      let end = at + (many ? many[0].split(' ').length : 1);
      let these = many ? [...many[1]] : [day!];
      const last = DAYS[said[end + 1] ?? ''] ?? DAYS[said[end + 2] ?? ''];
      if (!many && TO.includes(said[end] ?? '') && last !== undefined) {
        these = Array.from({ length: ((last - day! + 7) % 7) + 1 }, (_, i) => (day! + i) % 7);
        end += DAYS[said[end + 1] ?? ''] !== undefined ? 2 : 3;
      }
      // "Domingo cerrado", "los domingos no", "no abro los domingos ni los lunes", "todos los días menos el martes".
      const goesOn = shutUntil >= 0 && said.slice(shutUntil, at).every((word) => ['ni', 'y', 'los', 'el', 'and'].includes(word)) && !opensAt(end) && !ONLY_UNTIL.includes(said[end] ?? '');
      const negated = NEGATED.includes(said[end] ?? '');
      if (goesOn || negated || near(at, SHUT, 3)) { these.forEach((one) => shut.add(one)); if (negated) end += 1; shutUntil = end; } else events.push({ days: these });
      use(at, end); at = end - 1;
      continue;
    }
    // "Abro a las 8 y cierro a las 6."
    if (OPENS.includes(said[at]!)) {
      const from = hourAt(said, at + (said[at + 1] === 'a' ? 2 : 1));
      const shuts = from ? said.findIndex((word, i) => i >= from.end && i <= from.end + 3 && CLOSES.includes(word)) : -1;
      const to = shuts > 0 ? hourAt(said, shuts + (said[shuts + 1] === 'a' ? 2 : 1)) : null;
      if (from && to) { const span = between(from, to); if (span) { events.push({ hours: span }); use(at, to.end); at = to.end - 1; continue; } }
    }
    // "Sábados hasta mediodía": from when they open the rest of the week. And "sábado mediodía", which is the same.
    const until = ONLY_UNTIL.includes(said[at]!) ? hourAt(said, at + 1) : ['mediodia', 'noon'].includes(said[at]!) && 'days' in (events.at(-1) ?? {}) && !near(at, BREAK.filter((word) => word !== 'mediodia'), 3) ? hourAt(said, at) : null;
    if (until && 'days' in (events.at(-1) ?? {})) { events.push({ until }); use(at, until.end); at = until.end - 1; continue; }
    const hours = opensAt(at);
    if (hours) {
      if (near(at, BREAK, 5) && !('days' in (events.at(-1) ?? {}) && events.length === 1)) rest = hours.span; else events.push({ hours: hours.span });
      use(at, hours.end); at = hours.end - 1;
      continue;
    }
    // "Cierro a mediodía", without saying until when: an hour.
    if (said[at] === 'mediodia' && near(at, ['cierro', 'cerramos'], 3)) { rest ??= [NOON, NOON + 60]; use(at, at + 1); }
  }
  const week = together(events, shut).map((spans, day) => (shut.has(day) ? [] : tidy(spans, rest)));
  return { ...(week.some((day) => day.length) ? { week } : {}), rest: raw.map((word, i) => (used.has(i) ? '' : word)) };
}
/**
 * Which hours are of which days. "Lunes, miércoles y viernes de 2 a 6" gives them to the three; "de 8 a 5 de lunes a viernes
 * y sábados de 8 a 12" says the hours first, and then the days first.
 */
function together(events: readonly Event[], shut: ReadonlySet<number>): Span[][] {
  const open: Span[][] = Array.from({ length: 7 }, () => []);
  const usual = events.flatMap((event) => ('hours' in event ? [event.hours[0]] : []))[0] ?? USUAL[0];
  let waiting: number[] = [];
  let last: number[] = [];
  let early: Span[] = [];
  const give = (days: readonly number[], span: Span) => { for (const day of days) open[day]!.push(span); };
  events.forEach((event, i) => {
    const after = events[i + 1];
    if ('days' in event) {
      const days = event.days === 'others' ? [0, 1, 2, 3, 4, 5, 6].filter((day) => !shut.has(day) && !open[day]!.length && !waiting.includes(day)) : [...event.days];
      if (early.length && !waiting.length && !(after && !('days' in after))) early.forEach((span) => give(days, span)); else waiting.push(...days);
      return;
    }
    const span: Span | null = 'hours' in event ? event.hours : ((to) => (to > usual ? [usual, to] as Span : null))(event.until.minutes < NOON && (event.until.half === 'pm' || event.until.minutes <= usual) ? event.until.minutes + NOON : event.until.minutes);
    if (!span) return;
    if (waiting.length) { give(waiting, span); last = waiting; waiting = []; } else if (last.length && i > 0 && !('days' in events[i - 1]!)) give(last, span); else early.push(span);
  });
  // Hours without days are of every day but Sunday, which is when nearly everybody rests.
  if (early.length && open.every((spans) => !spans.length)) early.forEach((span) => give([1, 2, 3, 4, 5, 6], span));
  return open;
}
/** In order, without repeating, and with the time for lunch taken out. */
function tidy(spans: readonly Span[], rest: Span | null): Span[] {
  const sorted = [...spans].sort((a, b) => a[0] - b[0]).filter((span, i, all) => i === 0 || span[0] >= all[i - 1]![1]);
  return rest === null ? sorted : sorted.flatMap(([from, to]) => (rest[0] > from && rest[1] < to ? [[from, rest[0]], [rest[1], to]] as Span[] : [[from, to]] as Span[]));
}

/** What a service usually takes, only to have something to begin with: they look at it before saving. */
const LASTS: ReadonlyArray<readonly [beginning: string, minutes: number]> = [['acrilic', 120], ['tinte', 120], ['mecha', 150], ['alisad', 150], ['pedicur', 60], ['manicur', 60], ['maquillaj', 60], ['corte', 40], ['barba', 20], ['ceja', 15], ['aceite', 30], ['freno', 60], ['llanta', 30], ['clase', 60], ['foto', 60]];
const HALF_HOUR = 30;
const COINS = new Set(['$', 'c', 'q', 'l', 'pesos', 'peso', 'cordobas', 'cordoba', 'quetzales', 'quetzal', 'lempiras', 'lempira', 'dolares', 'dolar', 'colones', 'balboas', 'bolas', 'varos', 'dollars', 'usd']);
const UNITS: Readonly<Record<string, number>> = table({ minuto: 1, minutos: 1, min: 1, mins: 1, minutes: 1, hora: 60, horas: 60, hour: 60, hours: 60, h: 60 });
const NUMBERS: Readonly<Record<string, number>> = table({ una: 1, un: 1, media: 0.5, dos: 2, tres: 3, cuatro: 4, half: 0.5, an: 1, one: 1, two: 2, three: 3 });
/** Words that carry a price or join two things, and are no part of a name. */
const GLUE = new Set(['el', 'la', 'los', 'las', 'a', 'al', 'por', 'en', 'cobro', 'cobramos', 'cuesta', 'cuestan', 'vale', 'valen', 'sale', 'son', 'es', 'precio', 'dura', 'duran', 'tarda', 'tardo', 'demora', 'demoro', 'hago', 'hacemos', 'ofrezco', 'ofrecemos', 'tambien', 'y', 'e', 'atiendo', 'atendemos', 'abro', 'abrimos', 'trabajo', 'desde', 'como', 'unos', 'unas', 'de', 'the', 'and', 'for', 'takes', 'costs', 'i', 'do', 'at', 'cada', 'uno', 'cierro', 'cerramos', 'closed', 'open', 'con', 'cita', 'que', 'mi', 'tengo', 'una', 'un', 'barberia', 'salon', 'taller', 'se', 'llama', 'mas', 'menos', 'servicio', 'servicios', 'su', 'mis', 'precios', 'almuerzo', 'almorzar', 'para', 'del', 'dia', 'dias', 'hola', 'roxi', 'horario', 'demas', 'los', 'no', 'ni', 'soy', 'yo', 'todo', 'toda', 'hora', 'am', 'pm', 'm', 'p', 'manana', 'tarde', 'noche', 'pero', 'solo', 'mecanico', 'barbero', 'estilista']);
/** "Unas" is glue, and "uñas" is what somebody paints: without the accents they are the same word. */
const isGlue = (word: string): boolean => GLUE.has(plain(word)) && !word.toLowerCase().normalize('NFC').includes('ñ');
const LONGEST_NAME = 5;

function servicesIn(rest: readonly string[]): ToldService[] {
  const found: Array<{ name: string[]; price?: number; minutes?: number }> = [];
  let name: string[] = [];
  let price: number | undefined;
  let minutes: number | undefined;
  /** "Cobro 150 el corte": the price comes first. */
  let priceFirst = false;
  const trim = (list: string[]) => { const out = [...list]; while (out.length && isGlue(out[0]!)) out.shift(); while (out.length && isGlue(out.at(-1)!)) out.pop(); return out; };
  const close = () => { const clean = trim(name); if (clean.length && clean.length <= LONGEST_NAME && (price !== undefined || minutes !== undefined)) found.push({ name: clean, ...(price === undefined ? {} : { price }), ...(minutes === undefined ? {} : { minutes }) }); name = []; price = undefined; minutes = undefined; };
  for (let at = 0; at < rest.length; at += 1) {
    const word = plain(rest[at]!);
    if (!word) { if (price !== undefined || minutes !== undefined) close(); else name = []; continue; }
    if (COINS.has(word)) continue;
    const unit = UNITS[plain(rest[at + 1] ?? '')];
    const digit = word[0]! >= '0' && word[0]! <= '9';
    const long = unit ? (digit ? parseAmount(word.replace(TAIL, '')) : NUMBERS[word]) : undefined;
    if (unit && long !== undefined && long > 0) {
      const half = plain(rest[at + 2] ?? '') === 'y' && plain(rest[at + 3] ?? '') === 'media' && unit === 60;
      const lasts = Math.round(long * unit + (half ? 30 : 0));
      // Minutes after a service that is already closed by its price are of that one.
      if (minutes === undefined && (trim(name).length || price !== undefined)) minutes = lasts;
      at += half ? 3 : 1;
      continue;
    }
    if (digit) {
      const value = parseAmount(word.replace(TAIL, ''));
      if (!Number.isFinite(value) || value <= 0) continue;
      if (!trim(name).length && price === undefined) { priceFirst = true; price = value; continue; }
      if (price !== undefined) { close(); if (priceFirst) price = value; continue; }
      price = value;
      continue;
    }
    // A name begins after a price: the one before is complete.
    if (!priceFirst && price !== undefined && !isGlue(rest[at]!)) close();
    name.push(rest[at]!);
  }
  close();
  return found.map((one) => { const said = one.name.join(' '); return { name: capital(said.toLocaleLowerCase('es')).slice(0, 40), minutes: one.minutes ?? usually(said), ...(one.price === undefined ? {} : { price: one.price }) }; });
}
function usually(name: string): number {
  const all = LASTS.filter(([beginning]) => plain(name).split(' ').some((word) => word.startsWith(beginning))).map(([, minutes]) => minutes);
  return all.length ? all.reduce((sum, minutes) => sum + minutes, 0) : HALF_HOUR;
}

const TRADES: ReadonlyArray<readonly [trade: TurnTrade, beginnings: readonly string[]]> = [
  ['pets', ['canina', 'canino', 'perro', 'mascota', 'gato', 'dog', 'grooming']],
  ['moto', ['moto', 'motos', 'motocicleta', 'motorcycle']], ['mechanic', ['mecanic', 'taller', 'carro', 'aceite', 'frenos', 'llanta', 'mechanic', 'garage']], ['nails', ['unas', 'manicur', 'pedicur', 'acrilic', 'nails', 'nail']],
  ['barber', ['barber', 'barba', 'peluquer', 'haircut', 'beard', 'cortarme', 'recorte']], ['hair', ['salon', 'tinte', 'alisad', 'mechas', 'peinad', 'estilist', 'hair']], ['beauty', ['maquill', 'pestan', 'cejas', 'facial', 'makeup']],
  ['tailor', ['costur', 'sastre', 'modist', 'tailor']], ['classes', ['clases', 'clase', 'lesson', 'tutor']], ['photo', ['fotograf', 'fotos', 'photo']], ['repair', ['reparar', 'reparacion', 'reparo', 'electricista', 'fontanero', 'plomero', 'repair']],
  ['barber', ['corte', 'pelo', 'cabello']],
];
const tradeIn = (said: readonly string[]): TurnTrade | undefined => TRADES.find(([, beginnings]) => said.some((word) => beginnings.some((one) => (one.length > 5 ? word.startsWith(one) : word === one || word === `${one}s`))))?.[0];

/** What they said about how they work: their days, their hours, what they do and what it costs. */
export function howTheyWork(text: string): Told {
  const raw = words(regular(text));
  const said = raw.map((word) => plain(word).replace(TAIL, ''));
  const { week, rest } = weekIn(said, raw);
  const trade = tradeIn(said);
  const called = firstOf(said, ['se llama', 'called']);
  let name: string | undefined;
  if (called) {
    let end = called.end;
    while (end < said.length && end - called.end < LONGEST_NAME && !(said[end]! in DAYS) && !['atiendo', 'abro', 'abrimos', 'y', 'de', 'desde', 'estoy', 'queda', 'hago'].includes(said[end]!) && Number.isNaN(Number(said[end]!))) end += 1;
    name = raw.slice(called.end, end).join(' ') || undefined;
    for (let i = called.at; i < end; i += 1) rest[i] = '';
  }
  return { ...(week ? { week } : {}), services: servicesIn(rest), ...(trade ? { trade } : {}), ...(name ? { name: capital(name) } : {}) };
}

// What they want --------------------------------------------------------------------
const TURN = ['turno', 'turnos', 'cita', 'citas', 'reserva', 'reservas', 'hora', 'espacio', 'cupo', 'campo', 'lugar', 'appointment', 'appointments', 'booking', 'slot'];
const GET = ['reservar', 'reservo', 'reservame', 'apartar', 'aparto', 'apartame', 'agendar', 'agendo', 'agendame', 'sacar', 'saco', 'pedir', 'pido', 'quiero', 'necesito', 'busco', 'hacer', 'conseguir', 'apartas', 'reservas', 'agendas', 'hay', 'tienen', 'tendran', 'book', 'get', 'make', 'need', 'want'];
/** An appointment for a paper or with a doctor is something else, and there are guides about it. */
const NOT_HERE = ['pasaporte', 'cedula', 'dpi', 'dui', 'dni', 'visa', 'embajada', 'consulado', 'migracion', 'medico', 'medica', 'doctor', 'doctora', 'clinica', 'hospital', 'dentista', 'psicologo', 'psicologa', 'salud', 'licencia', 'banco', 'notario', 'abogado', 'juzgado', 'seguro', 'inss', 'ihss', 'igss', 'isss', 'passport', 'doctor', 'embassy', 'recuerdame', 'recordame', 'avisame', 'avion', 'vuelo', 'hotel', 'bus', 'mesa', 'restaurante'];
/** The shift of a job. */
const SHIFT = ['trabajo', 'jefe', 'jefa', 'empresa', 'fabrica', 'maquila', 'zona', 'guardia', 'noche', 'nocturno', 'farmacia', 'vigilante', 'enfermera', 'extra', 'extras', 'shift', 'rotativo'];
const OFFERS = ['que me reserven', 'que la gente reserve', 'que reserven', 'que mis clientes reserven', 'mis clientes reserven', 'mis clientes saquen', 'mis clientas reserven', 'clientes que reserven', 'dar turnos', 'doy turnos', 'dar citas', 'doy citas', 'atiendo con cita', 'atiendo por cita', 'atiendo con citas', 'trabajo con cita', 'trabajo con citas', 'atiendo por turnos', 'agenda de turnos', 'agenda de citas', 'agenda para mi negocio', 'agenda para mi barberia', 'agenda para mi salon', 'agenda para mi taller', 'hacer mi agenda', 'abrir mi agenda de', 'recibir reservas', 'recibir citas', 'organizar mis citas', 'organizar mis turnos', 'let people book', 'take bookings', 'take appointments', 'i work by appointment', 'booking page', 'appointment book'];
const MINE = ['mis turnos', 'mi turno', 'que turnos tengo', 'cuantos turnos tengo', 'tengo turno', 'tengo turnos', 'quien sigue', 'a quien atiendo', 'mis citas de hoy', 'cuantas citas tengo', 'my turns', 'my bookings', 'who is next', 'cancelar mi turno', 'cambiar mi turno'];
const PAID = ['gano', 'ganaba', 'salario', 'sueldo', 'me pagan', 'me pagaban', 'liquidacion', 'despidieron'];

const CLIENTS = ['clientes', 'clientas', 'clientela', 'la gente', 'mis alumnos', 'clients', 'customers'];
const THEY_BOOK = ['reserv', 'apart', 'saqu', 'agend', 'book'];
const OWN_SHOP = ['tengo una barberia', 'tengo un salon', 'tengo un taller', 'tengo un negocio', 'tengo mi barberia', 'tengo mi salon', 'tengo mi taller', 'tengo mi negocio', 'en mi barberia', 'en mi salon', 'en mi taller', 'en mi negocio', 'mi propio negocio', 'soy barbero', 'soy barbera', 'soy mecanico', 'soy estilista', 'soy manicurista', 'i have a barber', 'i have a salon', 'my shop'];
/** What is done to somebody with an appointment, said without the word "turno": "quiero cortarme el pelo mañana". */
const DONE_TO_ME = [
  'cortarme el pelo', 'cortarme el cabello', 'cortarle el pelo', 'cortarle el cabello', 'corte de pelo', 'corte de cabello', 'recortarme', 'arreglarme el pelo', 'arreglarme el cabello', 'arreglarme la barba', 'arreglarme las unas', 'cortarme la barba', 'afeitarme',
  'hacerme las unas', 'hacerme unas', 'ponerme unas', 'pintarme las unas', 'manicure', 'pedicure', 'tenirme', 'pintarme el pelo', 'alisarme', 'hacerme mechas', 'hacerme un tinte', 'peinarme', 'hacerme las cejas', 'depilarme', 'ponerme pestanas', 'maquillarme',
  'cut my hair', 'get a haircut', 'need a haircut', 'my nails done', 'do my nails',
];
const WHERE = ['donde', 'quien', 'quienes', 'where', 'who'];
/** They want to do it themselves, or it is an ad. */
const NOT_BY_OTHERS = ['como', 'aprender', 'aprendo', 'curso', 'vendo', 'vender', 'yo mismo', 'yo misma', 'maquina', 'how', 'learn'];
export function turnIn(text: string): TurnSaid | null {
  const said = words(text).map((word) => plain(word).replace(TAIL, ''));
  const has = (phrases: readonly string[]) => firstOf(said, phrases) !== null;
  if (has(PAID)) return null;
  const told = () => { const one = howTheyWork(text); return one.week || one.services.length ? one : null; };
  if (has(OFFERS) || (has(CLIENTS) && said.some((word) => THEY_BOOK.some((one) => word.startsWith(one)))) || (has(OWN_SHOP) && has(TURN) && !has(SHIFT) && !has(NOT_HERE))) return { how: 'offer', told: told() };
  // "Atiendo de lunes a sábado de 8 a 6, corte 150": nobody says that to their diary for another reason.
  if ((has(['atiendo', 'atendemos']) || (has(OWN_SHOP) && has(['abro', 'abrimos']))) && !text.includes('?')) { const one = told(); if (one?.week && one.services.length) return { how: 'offer', told: one }; }
  if (has(NOT_HERE)) return null;
  const work = has(SHIFT);
  if (has(MINE) && !work) return { how: 'mine' };
  const trade = tradeIn(said);
  const turn = has(TURN);
  const strong = has(['turno', 'turnos', 'reserva', 'reservar', 'reservo', 'apartar', 'agendar', 'book']);
  if (has(['quien atiende con cita', 'quien da turnos', 'quienes dan turnos', 'donde atienden con cita', 'who takes bookings'])) return { how: 'find', ...(trade ? { trade } : {}) };
  const done = has(DONE_TO_ME) && (has(GET) || has(WHERE)) && !has(NOT_BY_OTHERS);
  if (!done && (!(turn || strong) || work || !has(GET))) return null;
  // "Quiero una cita" may be with anybody; with the barber, or a turn, it is this.
  if (!done && !trade && !(strong && turn)) return null;
  const at = placeIn(words(text), new Set(['barberia', 'salon', 'taller', 'linea', 'la']));
  return { how: 'find', ...(trade ? { trade } : {}), ...(at ? { place: at.name } : {}) };
}
