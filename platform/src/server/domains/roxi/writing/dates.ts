import { plain } from '../guides/listen';
import { dayIn } from './read';
import { DIGITS, findWords, firstOf, words } from './text';
import { table } from './table';

/**
 * "Mi licencia se vence el 3 de marzo", "¿cuándo se me vence la cédula?", and "me fue bien" the day after
 * (docs/roxi/DATES.md). It only reads: reply-dates.ts answers, and items.ts keeps and tells.
 */
export type Expires = { /** As she says it back: "tu licencia". */ what: string; many?: true; /** "2027-03-03". */ day?: string; /** They said the month and not the day. */ month?: true };
export type ExpiryOrder = ({ how: 'says' } & Expires) | ({ how: 'when' } & Expires) | { how: 'list' };

const ENDS = ['se me van a vencer', 'se me va a vencer', 'se van a vencer', 'se va a vencer', 'se me vencen', 'se me vence', 'se me venza', 'se me venzan', 'se vencen', 'se vencera', 'se vence', 'se venza', 'se venzan', 'me vence', 'me vencen', 'vencera', 'vencen', 'vence', 'venza', 'se caduca', 'caducan', 'caduca', 'caduque', 'expiran', 'expira', 'expire', 'expires', 'runs out', 'es valida hasta', 'es valido hasta', 'esta vigente hasta', 'is valid until'];
/** What has a date written on it. Without a date they have to name one of these: "me vence el sueño" is something else. */
const PAPERS = ['cedula', 'dpi', 'dui', 'dni', 'identidad', 'pasaporte', 'licencia', 'visa', 'residencia', 'permiso', 'seguro', 'carne', 'carnet', 'matricula', 'circulacion', 'contrato', 'garantia', 'record', 'antecedentes', 'marchamo', 'placa', 'placas', 'tarjeta', 'certificado', 'solvencia', 'papeles', 'poliza', 'plan', 'suscripcion', 'passport', 'license', 'licence', 'insurance', 'permit', 'contract', 'warranty', 'card', 'id'];
/** They ask about something else, and the guides know: "¿qué hago si se me vence la cédula?". */
const OTHERWISE = ['que hago', 'que pasa', 'si se me', 'si se', 'cuanto cuesta', 'cuanto vale', 'cuanto cobran', 'donde', 'como', 'puedo', 'multa', 'me debe', 'me deben', 'le debo', 'debo', 'what happens', 'how much', 'where', 'how do'];
const WHEN = ['cuando', 'que dia', 'que fecha', 'cuanto falta', 'cuanto me falta', 'when'];
const ALL = ['que papeles', 'que se me vence', 'que cosas', 'cuales papeles', 'que documentos', 'what expires', 'what papers', 'which papers'];
const OWN: Readonly<Record<string, string>> = table({ mi: 'tu', mis: 'tus', my: 'your' });
const DETERMINERS = new Set(['mi', 'mis', 'el', 'la', 'los', 'las', 'my', 'the']);
const MANY = new Set(['mis', 'los', 'las']);
/** Where the name of the thing cannot go on, on either side. */
const EDGE = new Set(['que', 'y', 'de que', 'porque', 'pero', 'en', 'dentro', 'hasta', 'hoy', 'manana', 'pasado', 'este', 'esta', 'proximo', 'proxima', 'antes', 'cuando', 'para', 'por', 'recordame', 'recuerdame', 'avisame', 'acordate', 'acuerdate', 'on', 'in', 'when', 'does', 'before', 'that', 'pronto', 'soon', 'ya', 'se', 'me', 'tengo', 'dia']);
const CALENDAR = new Set(['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'setiembre', 'octubre', 'noviembre', 'diciembre', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'mes', 'ano', 'semana', 'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
const LONGEST = 7;
const stops = (word: string | undefined): boolean => word === undefined || EDGE.has(word) || CALENDAR.has(word) || DIGITS.test(word[0]!);

/** From "la" of "la licencia de la moto" to where its name ends. */
function thing(raw: readonly string[], said: readonly string[], from: number, end: number): Expires | null {
  for (let at = from; at < end; at += 1) {
    if (!DETERMINERS.has(said[at]!) || stops(said[at + 1])) continue;
    let to = at + 1;
    while (to < end && to - at < LONGEST && !stops(said[to])) to += 1;
    // "El pasaporte el 2 de mayo": the last "el" is of the day.
    while (to > at + 2 && DETERMINERS.has(said[to - 1]!)) to -= 1;
    return { what: raw.slice(at, to).map((word) => OWN[plain(word)] ?? (/* "La", at the start of what they wrote. */ DETERMINERS.has(plain(word)) ? word.toLowerCase() : word)).join(' '), ...(MANY.has(said[at]!) ? { many: true as const } : {}) };
  }
  return null;
}

/** "Mis placas", typed on the page, is "tus placas" when she says it. */
export function saidBack(title: string): Pick<Expires, 'what' | 'many'> {
  const [first = '', ...rest] = title.trim().split(' ');
  const word = plain(first);
  return { what: [OWN[word] ?? (DETERMINERS.has(word) ? word : first), ...rest].join(' '), ...(MANY.has(word) ? { many: true as const } : {}) };
}

/** As it is printed on a card. Matches "03/2028"; rejects "03/05/2028". Tester: https://regex101.com/?flavor=javascript&regex=%5E%280%3F%5B1-9%5D%7C1%5B0-2%5D%29%5C%2F%2820%5Cd%7B2%7D%29%24 */
const MONTH_YEAR = /^(0?[1-9]|1[0-2])\/(20\d{2})$/;
const DATE_ALONE = 31;
/** The day that it says, and whether it was only the month. */
export function expiryDay(text: string, today: Date): Pick<Expires, 'day' | 'month'> | null {
  const raw = words(text);
  const card = raw.map((word) => MONTH_YEAR.exec(word)).find(Boolean);
  if (card) return { day: `${card[2]}-${card[1]!.padStart(2, '0')}-01`, month: true };
  const found = dayIn(text, today, 'future');
  if (!found) return null;
  const said = raw.map((word) => plain(word));
  const named = said.findIndex((word) => CALENDAR.has(word));
  // "En marzo de 2027": a month, and no number next to it that could be the day.
  const month = named >= 0 && found.date.getUTCDate() === 1 && !said.some((word, i) => i !== named && Math.abs(i - named) <= 2 && (word === 'primero' || word === 'uno' || (Number(word) > 0 && Number(word) <= DATE_ALONE)));
  return { day: found.date.toISOString().slice(0, 10), ...(month ? { month: true as const } : {}) };
}

export function expiryIn(text: string, today: Date): ExpiryOrder | null {
  const raw = words(text);
  const said = raw.map((word) => plain(word));
  if (firstOf(said, ALL) && (firstOf(said, ENDS) || findWords(said, 'expires') >= 0)) return { how: 'list' };
  const ends = firstOf(said, ENDS);
  if (!ends || firstOf(said, OTHERWISE)) return null;
  const what = thing(raw, said, 0, ends.at) ?? thing(raw, said, ends.end, said.length);
  if (!what) return null;
  const paper = plain(what.what).split(' ').some((word) => PAPERS.includes(word));
  if (firstOf(said, WHEN)) return paper ? { how: 'when', ...what } : null;
  // "Recuérdame el 1 de marzo que se vence el 30 de abril": the day that comes after is the one it runs out on.
  const day = expiryDay(raw.slice(ends.end).join(' '), today) ?? expiryDay(raw.slice(0, ends.at).join(' '), today);
  return day || paper ? { how: 'says', ...what, ...day } : null;
}

// The day after --------------------------------------------------------------------
/** What somebody comes back from with something to tell. */
const EVENTS = ['entrevista', 'examen', 'examenes', 'cita', 'reunion', 'presentacion', 'exposicion', 'audicion', 'partido', 'viaje', 'graduacion', 'boda', 'operacion', 'cirugia', 'audiencia', 'juicio', 'prueba', 'concurso', 'carrera', 'interview', 'exam', 'test', 'appointment', 'meeting', 'presentation', 'trip', 'wedding', 'graduation'];
/** Something to do for it, and not the thing itself: "comprar el regalo de la boda". Matches "comprar", "llamar"; rejects "cita". Tester: https://regex101.com/?flavor=javascript&regex=%5Ba-z%5D%7B2%7D%28%3F%3Aar%7Cer%7Cir%29%28%3F%3Ase%7Cle%7Cles%7Clo%7Cla%29%3F%24 */
const ERRAND = /[a-z]{2}(?:ar|er|ir)(?:se|le|les|lo|la)?$/;
const GOING = new Set(['ir', 'tener', 'estar', 'llegar', 'asistir', 'presentar']);
/** Is this reminder about something that one asks about afterwards? */
export function isEvent(title: string): boolean {
  const said = words(title).map((word) => plain(word));
  return firstOf(said, EVENTS) !== null && !(ERRAND.test(said[0] ?? '') && !GOING.has(said[0]!)) && !['call', 'buy', 'pay'].includes(said[0] ?? '');
}

export type Went = 'well' | 'badly' | 'so';
/** Said by itself, or as the answer to "¿cómo te fue?". */
const TOLD: ReadonlyArray<readonly [Went, readonly string[]]> = [
  ['badly', ['no me fue bien', 'me fue mal', 'me fue muy mal', 'me fue pesimo', 'me fue horrible', 'me fue fatal', 'salio mal', 'salio todo mal', 'no salio bien', 'no pase el examen', 'no aprobe', 'no me dieron el trabajo', 'no me contrataron', 'it went badly', 'did not go well']],
  ['so', ['me fue mas o menos', 'me fue regular', 'salio mas o menos']],
  ['well', ['me fue bien', 'me fue muy bien', 'me fue super', 'me fue excelente', 'me fue de maravilla', 'me fue genial', 'salio bien', 'salio todo bien', 'salio excelente', 'pase el examen', 'aprobe', 'me dieron el trabajo', 'me contrataron', 'it went well', 'got the job']],
];
/** Only when she had just asked. */
const ANSWERED: ReadonlyArray<readonly [Went, readonly string[]]> = [
  ['badly', ['no muy bien', 'nada bien', 'mal', 'pesimo', 'horrible', 'fatal', 'no pase', 'no quede', 'no me lo dieron', 'perdi', 'perdimos', 'bad', 'badly']],
  ['so', ['mas o menos', 'regular', 'ahi va', 'normal', 'asi asi', 'so so']],
  ['well', ['bien', 'super', 'excelente', 'genial', 'de maravilla', 'perfecto', 'buenisimo', 'pase', 'quede', 'me lo dieron', 'gane', 'ganamos', 'good', 'great', 'well', 'fine']],
];
export function wentIn(text: string, asked: boolean): Went | null {
  const said = words(text).map((word) => plain(word));
  if (said.some((word) => DIGITS.test(word[0]!)) || text.includes('?')) return null;
  return [...TOLD, ...(asked ? ANSWERED : [])].find(([, phrases]) => firstOf(said, phrases))?.[0] ?? null;
}
