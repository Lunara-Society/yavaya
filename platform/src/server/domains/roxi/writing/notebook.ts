import { plain, sound } from '../guides/listen';
import type { EntryKind } from '../business';
import { dayIn, iso, read, type Quantity } from './read';
import { capital, findWords, firstOf, words } from './text';
import { table } from './table';

/**
 * The notebook of whoever sells: "hoy vendí 1800", "doña María me debe 200", "¿cuánto llevo esta semana?". Read by exact
 * words and not by what she learned: it is money, and she says back what she understood before writing anything down.
 * Nothing is stored here (reply.ts writes it in business.ts and fiado.ts, with a yes).
 */
export type Noted = {
  kind: EntryKind;
  /** As a number: "1800". */
  amount?: string;
  /** Only when they said it: otherwise it is the money of where they live. */
  currency?: string;
  /** What the thing sold had cost them. */
  cost?: string;
  /** Who owes, or who is owed. */
  who?: string;
  note?: string;
  /** The day it happened, when it was not today. */
  day?: string;
};
export type Lacks = 'amount' | 'who';
/** `said`: the period was named, and not chosen here. */
export type BookQuestion = { ask: 'owed'; who?: string } | { ask: 'owe' } | { ask: 'sums'; period: 'day' | 'yesterday' | 'week' | 'month'; said: boolean };

/** Compared by how they sound: "me deve" and "bendi 500" are written every day. */
const heardAs = (phrases: readonly string[]): string[] => phrases.map((phrase) => phrase.split(' ').map(sound).join(' '));
const soundsOf = (raw: readonly string[]): string[] => raw.map(sound);

const ORDERS = heardAs(['anotame que', 'anota que', 'anotate que', 'anotale', 'anotame', 'anotate', 'anota', 'apuntame que', 'apunta que', 'apuntale', 'apuntame', 'apunta', 'cargale', 'registrame', 'registra', 'agrega a mi libreta', 'agrega a la libreta', 'pone en mi libreta', 'pon en mi libreta', 'write down that', 'write down']);
/** They are telling a problem or asking something, and not what to write down. */
const TROUBLE = heardAs(['no', 'nadie', 'como', 'cuanto', 'cuanta', 'cuantos', 'cuando', 'porque', 'mucho', 'mucha', 'caro', 'cara', 'demasiado', 'estafa', 'estafaron', 'malo', 'mala', 'robaron', 'multa', 'devolver', 'devolucion', 'garantia', 'quiero', 'queria', 'quisiera', 'puedo', 'debo hacer', 'salario', 'sueldo', 'quincena', 'liquidacion', 'aguinaldo', 'vacaciones', 'horas', 'pension', 'prestamo', 'interes', 'intereses', 'demandar', 'policia', 'necesito', 'somos', 'eramos', 'entre todos', 'dividir', 'not', 'how']);

const I_OWE = heardAs(['le debo', 'les debo', 'quede debiendo', 'quedamos debiendo', 'me fiaron', 'saque fiado', 'i owe']);
const I_PAID = heardAs(['le abone', 'les abone', 'abone a', 'le pague lo que le debia', 'le pague la deuda', 'pague la deuda', 'le cancele']);
const OWED = heardAs(['me quedo debiendo', 'me quedaron debiendo', 'me queda debiendo', 'me debe', 'me deben', 'se llevo fiado', 'se llevaron fiado', 'llevo fiado', 'le di fiado', 'les di fiado', 'di fiado', 'le fie', 'les fie', 'fie', 'owes me']);
const PAID = heardAs(['me pago', 'me pagaron', 'me abono', 'me abonaron', 'me cancelo', 'paid me']);
const SOLD = heardAs(['vendi', 'vendimos', 'he vendido', 'hemos vendido', 'venta de', 'ventas de', 'una venta', 'unas ventas', 'hice en ventas', 'hoy hice', 'hoy hicimos', 'i sold']);
const SPENT = heardAs(['gaste', 'gastamos', 'pague', 'pagamos', 'compre', 'compramos', 'inverti', 'invertimos', 'un gasto', 'gasto de', 'gastos de', 'i spent']);
const FOR_SALE = heardAs(['mercaderia', 'mercancia', 'inventario', 'surtido', 'producto', 'productos', 'insumos', 'materiales', 'para vender', 'para revender', 'para la venta', 'para la pulperia', 'para el negocio', 'para mi negocio', 'para la tienda', 'para el puesto', 'surti', 'surtimos']);
const COST = heardAs(['me costaron', 'me costo', 'me habia costado', 'me salio en', 'me salieron en', 'que costo', 'costo']);
const EACH = heardAs(['cada uno', 'cada una', 'c u', 'each']);

/** Whoever pays a wage is no customer: what they owe is another matter, with a guide of its own. */
const EMPLOYERS = ['jefe', 'jefa', 'patron', 'patrona', 'empresa', 'trabajo', 'compania', 'fabrica', 'zona', 'gobierno', 'banco', 'seguro', 'inss', 'igss', 'ihss', 'isss', 'ex', 'inquilino', 'inquilina', 'boss', 'company'];
/** "Un amigo", "mis clientes": nobody to write down by name. */
const CROWD = ['clientes', 'cliente', 'personas', 'gente', 'amigos', 'vecinos', 'people'];
const SOMEBODY = ['un', 'una', 'unos', 'unas', 'mis', 'los', 'las', 'varios', 'varias', 'muchos', 'todos', 'alguien', 'gente', 'ellos', 'a', 'someone', 'people'];
/** Where a name stops. */
const EDGE = new Set(['que', 'y', 'e', 'hoy', 'ayer', 'anteayer', 'hola', 'roxi', 'porque', 'pero', 'ahora', 'tambien', 'por', 'para', 'en', 'desde', 'este', 'esta', 'con', 'cuando', 'ya', 'me', 'le', 'les', 'se', 'lo', 'buenas', 'buenos', 'oye', 'mira', 'and', 'that', 'today', 'yesterday', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']);
const [LONGEST_NAME, LONGEST_NOTE, LONGEST_STORY] = [6, 8, 20];

const COINS: Readonly<Record<string, string>> = { ni: 'NIO', gt: 'GTQ', hn: 'HNL', cr: 'CRC' };
const DOLLARS = ['dolar', 'dolares', 'dollars', 'usd'];
/** What letter goes before the "$" or the number, at home: "C$ 300", "Q100". */
const LETTERS: Readonly<Record<string, string>> = table({ c: 'NIO', q: 'GTQ', l: 'HNL', lps: 'HNL' });
/** The money that was said with an amount, or none. "Pesos" is what many call the money of wherever they are, and a lone "$" depends on the country (ready.ts, `moneyFor`). */
export function coinOf({ before, after, country }: Quantity): string | undefined {
  if (DOLLARS.includes(after[0] ?? '')) return 'USD';
  if (country) return COINS[country];
  const letter = before[0] === '$' ? before[1] : before[0];
  if (letter && letter in LETTERS) return LETTERS[letter];
  return before[0] === '$' || after[0] === '$' ? '$' : undefined;
}

const text = (value: number): string => String(Math.round(value * 100) / 100);
const free = ({ unit, percent, people, size, watts, value }: Quantity) => !unit && !percent && !people && !size && !watts && value > 0;

/** Which of the numbers is the money: "20 tortillas en 100", "3 gallinas a 150 cada una". */
function amountIn(all: readonly Quantity[], heard: readonly string[]): { amount: string; quantity: Quantity; by?: Quantity } | null {
  const usable = all.filter(free);
  const cued = usable.filter(({ before }) => ['en', 'por', 'a', '$', 'son', 'fueron', 'eran', 'es'].includes(before[0] ?? ''));
  const quantity = usable.find(({ money }) => money) ?? cued[cued.length - 1] ?? (usable.length === 1 ? usable[0] : undefined);
  // "500 de pan y 200 de leche": how much it was in all is for them to say.
  if (!quantity) return null;
  const by = firstOf(heard, EACH) ? usable.find((one) => one !== quantity && Number.isInteger(one.value)) : undefined;
  return { amount: text(quantity.value * (by?.value ?? 1)), quantity, ...(by ? { by } : {}) };
}

/** The words of a name from here on, or up to here. */
function nameAfter(raw: readonly string[], said: readonly string[], from: number): { name: string; from: number; end: number } | null {
  let end = from;
  while (end < said.length && end - from < LONGEST_NAME && !EDGE.has(said[end]!) && !isAmount(said[end]!) && !(end > from && said[end] === 'de' && !['la', 'el', 'los', 'las', 'don', 'dona'].includes(said[end + 1] ?? ''))) end += 1;
  return end > from ? { name: raw.slice(from, end).join(' '), from, end } : null;
}
function nameBefore(raw: readonly string[], said: readonly string[], to: number, start: number): { name: string; from: number; end: number } | null {
  let from = to;
  while (from > start && to - from < LONGEST_NAME && !EDGE.has(said[from - 1]!) && !isAmount(said[from - 1]!)) from -= 1;
  return from < to ? { name: raw.slice(from, to).join(' '), from, end: to } : null;
}
const NUMBERS = new Set(['mil', 'cien', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos', 'diez', 'quince', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa']);
const isAmount = (word: string): boolean => '0123456789$'.includes(word[0]!) || NUMBERS.has(word);

/** "doña maria" → "Doña Maria"; "la vecina de la esquina" → "La vecina de la esquina". */
const TITLES = ['don', 'dona', 'doña', 'sr', 'sra', 'senor', 'senora', 'señor', 'señora', 'nino', 'nina'];
export function asName(name: string): string {
  const parts = name.trim().split(' ');
  // "Al vecino": the "a" was of the verb.
  if (plain(parts[0] ?? '') === 'al') parts[0] = 'el';
  const titled = TITLES.includes(plain(parts[0] ?? ''));
  return parts.length === 1 || titled || parts.every((part) => part !== part.toLocaleLowerCase('es')) ? parts.map((part) => (part.length > 2 || part === parts[0] ? capital(part) : part)).join(' ') : capital(parts.join(' '));
}
const isSomebody = (name: string): boolean => { const said = plain(name).split(' '); return SOMEBODY.includes(said[0]!) || said.some((word) => EMPLOYERS.includes(word) || CROWD.includes(word)); };

const LOOSE = new Set(['de', 'del', 'en', 'por', 'a', 'y', 'que', 'con', 'un', 'una', 'la', 'el', 'los', 'las', 'fiado', 'hoy', 'ayer', 'anteayer', 'mas', 'total', 'son', 'fueron', 'me', 'le', 'lo', 'se', 'cosas', 'ventas', 'venta', 'gasto', 'gastos', 'and', 'of', 'for', 'today']);
const COIN_WORDS = new Set(['cordoba', 'cordobas', 'quetzal', 'quetzales', 'lempira', 'lempiras', 'lps', 'colon', 'colones', 'balboa', 'balboas', 'peso', 'pesos', 'dolar', 'dolares', 'usd', 'dollars', '$', 'c', 'q', 'l', 'varos', 'pisto', 'plata', 'reales']);

/** What is left once the money, the name and the day are out: "frijoles", "3 gallinas". */
function noteFrom(raw: readonly string[], said: readonly string[], gone: ReadonlySet<number>): string | undefined {
  const kept = raw.map((word, i) => ({ word, plain: said[i]!, i })).filter(({ i, plain: one }) => !gone.has(i) && !COIN_WORDS.has(one));
  while (kept.length && LOOSE.has(kept[0]!.plain)) kept.shift();
  while (kept.length && LOOSE.has(kept[kept.length - 1]!.plain)) kept.pop();
  return kept.slice(0, LONGEST_NOTE).map(({ word }) => word).join(' ') || undefined;
}

const KINDS: ReadonlyArray<readonly [EntryKind, readonly string[]]> = [['i_owe', I_OWE], ['i_paid', I_PAID], ['owed_to_me', OWED], ['paid_to_me', PAID], ['sale', SOLD], ['expense', SPENT]];
/** After these the name comes with an "a": "le fié 200 a Carlos". Before the others, the name is who did it. */
const TO_THEM = new Set([...heardAs(['le fie', 'les fie', 'fie', 'le di fiado', 'les di fiado', 'di fiado']), ...I_OWE, ...I_PAID]);

/** What to write down, or null when they are not telling something to be written down. */
export function noteIn(message: string, today: Date): Noted | null {
  const raw = words(message);
  const said = raw.map((word) => plain(word));
  const heard = soundsOf(raw);
  const order = firstOf(heard, ORDERS);
  // "¿Me debe algo doña María?" is a question, unless she was told to write.
  if (!order && (message.includes('?') || said.length > LONGEST_STORY || TROUBLE.some((word) => findWords(heard, word) >= 0))) return null;
  const { quantities } = read(message);
  const start = order?.end ?? 0;
  const found = KINDS.map(([kind, phrases]) => ({ kind, at: firstOf(heard, phrases) })).find(({ at }) => at);
  // "Anotale 200 a Carlos."
  const kind = found?.kind ?? (order && findWords(said, 'a', start) >= 0 && quantities.some(free) ? 'owed_to_me' : null);
  if (!kind) return null;
  const verb = found?.at ?? { at: start, end: start };
  const phrase = heard.slice(verb.at, verb.end).join(' ');

  const costAt = kind === 'sale' ? firstOf(heard, COST) : null;
  const usable = costAt ? quantities.filter(({ at }) => at < costAt.at) : quantities;
  const paid = amountIn(usable, heard);
  const several = !paid && usable.filter(free).length > 1;
  // Without an amount there is nothing to write, unless she was told to.
  if (!paid && !order && !several) return null;
  const cost = costAt ? quantities.find(({ at }) => at >= costAt.end) : undefined;

  const gone = new Set<number>();
  const take = (at: number, end: number) => { for (let i = at; i < end; i += 1) gone.add(i); };
  take(0, start);
  take(verb.at, verb.end);
  if (paid) {
    take(paid.quantity.at - (['en', 'por', 'a'].includes(said[paid.quantity.at - 1] ?? '') ? 1 : 0), paid.quantity.end);
    if (paid.by) { const each = firstOf(heard, EACH)!; take(each.at, each.end); }
  }
  if (costAt) take(costAt.at, said.length);

  let who: string | undefined;
  if (kind !== 'sale' && kind !== 'expense') {
    const toThem = !found || TO_THEM.has(phrase);
    const to = said.findIndex((word, i) => i >= verb.at && (word === 'a' || word === 'al') && said[i + 1] !== undefined && !isAmount(said[i + 1]!));
    const coin = paid && COIN_WORDS.has(said[paid.quantity.end] ?? '') ? 1 : 0;
    const name = (toThem || verb.at === start ? null : nameBefore(raw, said, verb.at, start))
      ?? (to >= 0 ? nameAfter(raw, said, said[to] === 'al' ? to : to + 1) : null)
      ?? (toThem ? null : nameAfter(raw, said, verb.end) ?? (paid ? nameAfter(raw, said, paid.quantity.end + coin) : null));
    if (name) {
      const employer = said.slice(name.from, name.end).some((word) => EMPLOYERS.includes(word));
      // "Un amigo me debe" and "mi jefe me debe" want advice, and have it.
      if (employer || (isSomebody(name.name) && !order)) return null;
      if (!isSomebody(name.name)) { who = asName(name.name); take(name.from, name.end); }
      if (to >= 0 && to < name.from) gone.add(to);
    } else if (!toThem && !order) return null;
  }

  // Once the name is out: Julio is also a month.
  const rest = raw.map((_, i) => i).filter((i) => !gone.has(i));
  const happened = dayIn(rest.map((i) => raw[i]).join(' '), today, 'past');
  happened?.used.forEach((i) => gone.add(rest[i]!));
  const note = noteFrom(raw, said, gone);
  const currency = paid ? coinOf(paid.quantity) : undefined;
  return {
    kind: kind === 'expense' && firstOf(heard, FOR_SALE) ? 'stock' : kind,
    ...(paid ? { amount: paid.amount } : {}),
    ...(currency ? { currency } : {}),
    ...(cost ? { cost: text(cost.value) } : {}),
    ...(who ? { who } : {}),
    ...(note ? { note } : {}),
    ...(happened && happened.date < today ? { day: iso(happened.date) } : {}),
  };
}

export const lacks = (noted: Noted): Lacks | null => (!noted.amount ? 'amount' : (noted.kind === 'owed_to_me' || noted.kind === 'paid_to_me') && !noted.who ? 'who' : null);

/** The answer to what she asked, or a correction of what she understood: "eran 250", "fue ayer", "es doña Rosa". */
export function correct(noted: Noted, message: string, today: Date, asked: Lacks | null): Noted | null {
  const raw = words(message);
  const said = raw.map((word) => plain(word));
  const paid = amountIn(read(message).quantities, soundsOf(raw));
  const happened = dayIn(message, today, 'past');
  const next: Noted = { ...noted };
  if (paid) { next.amount = paid.amount; const coin = coinOf(paid.quantity); if (coin) next.currency = coin; }
  if (happened && happened.date <= today && said.length <= 5) { if (happened.date < today) next.day = iso(happened.date); else delete next.day; }
  const person = noted.kind === 'owed_to_me' || noted.kind === 'paid_to_me' || noted.kind === 'i_owe' || noted.kind === 'i_paid';
  if (asked === 'who' || (person && !paid && !happened && ['es', 'era', 'fue', 'a'].includes(said[0] ?? ''))) {
    const lead = said.findIndex((word) => !['es', 'era', 'fue', 'a', 'se', 'llama', 'no', 'para'].includes(word));
    const name = lead >= 0 ? nameAfter(raw, said, lead) : null;
    if (name) next.who = asName(name.name);
  }
  return JSON.stringify(next) === JSON.stringify(noted) ? null : next;
}

const WHO_OWES = heardAs(['quien me debe', 'quienes me deben', 'quien me esta debiendo', 'a quien le fie', 'a quienes les fie', 'cuanto me deben', 'mi libreta', 'la libreta', 'mis fiados', 'lista de fiados', 'lista de fiado', 'who owes me']);
const ONE_OWES = heardAs(['cuanto me debe', 'cuanto debe', 'cuanto le falta a', 'how much does']);
const I_OWE_Q = heardAs(['cuanto debo', 'a quien le debo', 'que debo', 'mis deudas de la libreta']);
const HOW_GOES = heardAs(['cuanto vendi', 'cuanto vendimos', 'cuanto he vendido', 'cuanto llevo vendido', 'cuanto llevo hoy', 'cuanto llevo esta semana', 'cuanto llevo este mes', 'cuanto hice', 'mis ventas', 'ventas de hoy', 'ventas del mes', 'ventas de la semana', 'cuanto gaste', 'cuanto he gastado', 'mis gastos', 'como va mi negocio', 'como va el negocio', 'como va mi venta', 'como va la pulperia', 'como va mi pulperia', 'como me fue hoy', 'como me fue en la venta', 'como voy hoy', 'como voy esta semana', 'como voy este mes', 'resumen del dia', 'resumen de hoy', 'resumen del mes', 'resumen de la semana', 'cuanto gane hoy', 'cuanto gane esta semana', 'cuanto gane este mes', 'how much did i sell', 'my sales', 'how is my business going', 'how is my business']);

/** What may go along with the question. With anything else it is about something else: "mis ventas están flojas" wants advice. */
const ALONG = new Set('ver quiero quisiera muestrame mostrame ensename dime decime saber puedes podes roxi hola por favor porfa hoy ayer esta este semana mes dia en el la de del y total ahora ahorita todos todas mi mis negocio libreta pulperia tienda puesto venta ventas hasta gente clientes cliente cuanto cuantos cuanta como va fue i me did sell this week month today yesterday so far is going business show'.split(' '));

/** Something they ask of what is written down, or null. */
export function askedOfBook(message: string): BookQuestion | null {
  const raw = words(message);
  const said = raw.map((word) => plain(word));
  const heard = soundsOf(raw);
  if (said.length > 12) return null;
  const one = firstOf(heard, ONE_OWES);
  if (one && said.slice(0, one.at).every((word) => ALONG.has(word))) {
    const name = nameAfter(raw, said, one.end);
    // "¿Cuánto me debe mi jefe?" is about a wage.
    if (name) return isSomebody(name.name) ? null : { ask: 'owed', who: asName(name.name) };
  }
  const alone = (found: { at: number; end: number } | null) => found !== null && said.every((word, i) => (i >= found.at && i < found.end) || ALONG.has(word));
  if (alone(firstOf(heard, WHO_OWES))) return { ask: 'owed' };
  if (alone(firstOf(heard, I_OWE_Q))) return { ask: 'owe' };
  if (!alone(firstOf(heard, HOW_GOES))) return null;
  const has = (...some: string[]) => some.some((word) => said.includes(word));
  return { ask: 'sums', period: has('ayer', 'yesterday') ? 'yesterday' : has('semana', 'week') ? 'week' : has('mes', 'month') ? 'month' : 'day', said: has('ayer', 'semana', 'mes', 'hoy', 'dia', 'yesterday', 'week', 'month', 'today') };
}
