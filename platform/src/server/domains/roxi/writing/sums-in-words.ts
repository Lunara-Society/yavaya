import { ENDINGS, isPayCountry, PAY_COUNTRIES, type Ending } from '../guides/pay';
import type { Given } from '../guides/sum-answer';
import type { SumKind } from '../guides/sum-kinds';
import { plain } from '../guides/listen';
import { countryIn, dayIn, iso, lasting, read, shift, type Quantity, type Unit } from './read';

/**
 * What each of Roxi's sums needs, how to find it in what somebody wrote, and in which order to ask for the rest. The
 * sums themselves are in guides/sum-answer.ts: here nobody multiplies, except to turn a fortnight's wage into a month's.
 */
export type Slot = 'country' | 'monthly' | 'start' | 'ending' | 'end' | 'target' | 'when' | 'get' | 'pay' | 'times' | 'materials' | 'units' | 'hours' | 'hourly' | 'total' | 'people' | 'first' | 'second' | 'watts' | 'hoursDay' | 'rate';
export type Asked = { today: Date; country?: string; /** She just asked for this one, so a bare number is the answer. */ slot?: Slot };

export const ORDER: Partial<Record<SumKind, readonly Slot[]>> = {
  year_end_pay: ['country', 'monthly', 'start'],
  leaving_job: ['country', 'ending', 'monthly', 'start', 'end'],
  saving: ['target', 'when'],
  loan: ['get', 'pay', 'times'],
  price: ['materials', 'units', 'hours', 'hourly'],
  split: ['total', 'people'],
  cheaper: ['first', 'second'],
  power: ['watts', 'hoursDay', 'rate'],
};

const has = (given: Given, ...keys: string[]): boolean => keys.every((key) => (given[key] ?? '') !== '');
export function missing(kind: SumKind, given: Given): Slot | null {
  const known: Record<Slot, boolean> = {
    country: has(given, 'country'), monthly: has(given, 'monthly'), start: has(given, 'start'), ending: has(given, 'ending'), end: has(given, 'end'),
    target: has(given, 'target'), when: has(given, 'by') || has(given, 'each'), get: has(given, 'get'), pay: has(given, 'pay'), times: has(given, 'times'),
    materials: has(given, 'materials'), units: has(given, 'units'), hours: has(given, 'hours'), hourly: has(given, 'hourly') || given.hours === '0',
    total: has(given, 'total'), people: has(given, 'people'), first: has(given, 'price1', 'amount1'), second: has(given, 'price2', 'amount2'),
    watts: has(given, 'watts'), hoursDay: has(given, 'hours'), rate: has(given, 'rate'),
  };
  return ORDER[kind]?.find((slot) => !known[slot]) ?? null;
}

/** A year has 24 fortnights of wages, not 24.35. */
const DAYS: Record<Unit, number> = { year: 365.25, month: 30.4375, fortnight: 30.4375 / 2, week: 7, day: 1, hour: 1 / 24, minute: 1 / 1_440 };
type Every = 'day' | 'week' | 'fortnight' | 'month';
const EVERY_WORDS: Record<Every, readonly string[]> = { week: ['semana', 'semanal', 'semanales', 'semanas', 'week', 'weekly'], fortnight: ['quincena', 'quincenal', 'quincenales', 'quincenas'], month: ['mes', 'mensual', 'mensuales', 'meses', 'month', 'monthly'], day: ['diario', 'diarios', 'dia', 'dias', 'day', 'daily'] };
/** "350 a la semana": how often, from the words right after an amount. */
const everyAfter = (after: readonly string[]): Every | null => {
  const at = after.slice(0, 4);
  return (Object.keys(EVERY_WORDS) as Every[]).find((every) => at.some((word, i) => EVERY_WORDS[every].includes(word) && ['por', 'a', 'al', 'la', 'cada', 'el', 'per', 'every', 'the'].includes(at[i - 1] ?? (i === 0 ? 'el' : '')))) ?? null;
};
const near = (quantity: Quantity, words: readonly string[], within = 4) => quantity.before.slice(0, within).some((word) => words.some((one) => (one.endsWith('*') ? word.startsWith(one.slice(0, -1)) : word === one)));
/** A number that may be money: not a time, a size, a percent or a count of people. */
const free = ({ unit, percent, people, size, watts }: Quantity) => !unit && !percent && !people && !size && !watts;
const text = (value: number): string => String(Math.round(value * 100) / 100);

const EARN = ['gano', 'ganaba', 'ganando', 'gana', 'sueldo', 'salario', 'pagan', 'pagaban', 'paga', 'pagaba', 'earn', 'earned', 'salary'];
const FIRED = ['despid*', 'despedi*', 'botaron', 'echaron', 'corrieron', 'sacaron', 'liquidaron', 'cerro', 'cerraron', 'descansaron', 'fired', 'laid', 'indemniza*'];
const FAULT = ['falta', 'faltas', 'fault'];
const LEFT = ['renunci*', 'renuncio', 'irme', 'voy', 'dejar', 'deje', 'fui', 'quit', 'resign*'];
const startsAny = (pieces: readonly string[], words: readonly string[]) => pieces.some((piece) => words.some((word) => (word.endsWith('*') ? piece.startsWith(word.slice(0, -1)) : piece === word)));

/** "300 el día": what a month comes to depends on the days they work, so it is asked and not worked out. */
export const paidByDay = (message: string): boolean => read(message).quantities.filter(free).some(({ after }) => everyAfter(after) === 'day');

/** Whatever this sum can use from a message, added to what was known. */
export function understand(kind: SumKind, message: string, before: Given, { today, country, slot }: Asked): Given {
  const given: Given = { ...before };
  const reading = read(message);
  const { pieces, quantities } = reading;
  const amounts = quantities.filter(free);
  const biggest = (list: readonly Quantity[]) => list.reduce<Quantity | undefined>((most, one) => (!most || one.value > most.value ? one : most), undefined);
  const put = (key: string, value: number | undefined | null) => { if (value !== undefined && value !== null && Number.isFinite(value)) given[key] = text(value); };
  /** Not a year, a day of the month or whatever else already said a date. */
  const notDates = (used: readonly number[]) => amounts.filter(({ at, value }) => !used.includes(at) && !(value >= 1950 && value <= 2100 && Number.isInteger(value) && slot === 'start'));

  switch (kind) {
    case 'year_end_pay':
    case 'leaving_job': {
      const said = countryIn(message, slot === 'country') ?? (has(given, 'country') ? undefined : country);
      if (isPayCountry(said)) given.country = said;
      const past = slot === 'monthly' ? null : dayIn(message, today, 'past');
      const wage = notDates(past?.used ?? []).find((one) => near(one, EARN)) ?? (slot === 'monthly' ? biggest(amounts.filter(({ value, before: [word] }) => !(value >= 1950 && value <= 2100 && ['desde', 'en', 'del', 'since', 'in'].includes(word ?? '')))) : undefined) ?? (has(given, 'monthly') || slot ? undefined : biggest(notDates(past?.used ?? []).filter(({ value }) => value >= 100)));
      if (wage) {
        const every = everyAfter(wage.after) ?? (startsAny(pieces, ['quincenal*']) ? 'fortnight' : null);
        // Twice a month, or 52 weeks in 12 months. By the day it is not turned into a month: how many days they work is not known.
        put('monthly', every === 'fortnight' ? wage.value * 2 : every === 'week' ? (wage.value * 52) / 12 : every === 'day' ? undefined : wage.value);
      }
      if (kind === 'leaving_job') {
        // "Por una falta probada": the word alone is not enough, for "me falta un mes de sueldo" has it too.
        if (pieces.some((piece, i) => FAULT.includes(piece) && (slot === 'ending' || ['grave', 'probada', 'laboral'].includes(pieces[i + 1] ?? '')))) given.ending = 'fault';
        else if (startsAny(pieces, FIRED)) given.ending = 'fired';
        else if (startsAny(pieces, LEFT) && (slot === 'ending' || !has(given, 'ending'))) given.ending = 'resigned';
        if (slot === 'end') {
          const last = pieces.includes('todavia') || pieces.includes('aun') || pieces.includes('sigo') ? { date: today } : (pieces.includes('fin') ? dayIn(message, today, 'future') : null) ?? past;
          if (last) given.end = iso(last.date);
          break;
        }
        const left = quantities.find(({ unit, before: words, after }) => unit === 'day' && [...words, ...after].some((word) => word.startsWith('vacacion')));
        if (left) put('vacation', left.value);
        if (!has(given, 'end') && pieces.some((piece) => piece === 'hoy' || piece === 'ayer') && startsAny(pieces, FIRED)) given.end = iso(dayIn(pieces.includes('ayer') ? 'ayer' : 'hoy', today, 'past')!.date);
      }
      if (slot !== 'monthly' && slot !== 'country' && (slot === 'start' || !has(given, 'start'))) {
        const long = lasting(reading);
        const worked = past && (slot === 'start' || long || startsAny(pieces, ['desde', 'entre', 'empece', 'since', 'started', 'comence']));
        const onlyYear = slot === 'start' && !past ? quantities.find(({ value }) => value >= 1950 && value <= today.getUTCFullYear()) : undefined;
        // "Cuatro años y me sacaron ayer": four years before yesterday.
        const years = long?.of.some(([, unit]) => unit === 'year' || unit === 'month') && slot !== 'start' ? long : null;
        if (years) given.start = iso(shift(given.end ? new Date(`${given.end}T00:00:00Z`) : today, years.of, -1));
        else if (worked && past.date < today && !(long && long.of.every(([, unit]) => unit === 'day' || unit === 'week') && slot !== 'start')) given.start = iso(past.date);
        else if (onlyYear) given.start = `${onlyYear.value}-01-01`;
      }
      break;
    }
    case 'saving': {
      const each = amounts.find((one) => near(one, ['guardar', 'guardo', 'guardando', 'aparto', 'apartar', 'ahorro', 'puedo', 'save'], 3) && (everyAfter(one.after) || pieces.some((piece, i) => piece === 'cada' && Object.values(EVERY_WORDS).flat().includes(pieces[i + 1] ?? '')))) ?? (slot === 'when' ? amounts.find((one) => everyAfter(one.after)) ?? (quantities.length === 1 && amounts.length === 1 && !dayIn(message, today, 'future') ? amounts[0] : undefined) : undefined);
      const by = slot === 'target' ? null : dayIn(message, today, 'future');
      const all = amounts.filter((one) => one !== each && !by?.used.includes(one.at));
      const have = all.find((one) => near(one, ['tengo', 'have', 'ahorrados'], 2)) ?? all.find((one) => ['ahorrados', 'guardados'].includes(one.after[0] ?? ''));
      const target = biggest(all.filter((one) => one !== have));
      if (slot === 'target' || !has(given, 'target')) put('target', target?.value);
      if (have) put('have', have.value);
      if (each) { put('each', each.value); given.every = everyAfter(each.after) ?? given.every ?? 'week'; delete given.by; }
      else if (by && by.date > today) { given.by = iso(by.date); delete given.each; }
      if (!each) { const every = (Object.keys(EVERY_WORDS) as Every[]).find((one) => pieces.some((piece, i) => EVERY_WORDS[one].includes(piece) && ['cada', 'por', 'la', 'al'].includes(pieces[i - 1] ?? ''))); if (every) given.every = every; }
      break;
    }
    case 'loan': {
      const back = amounts.find((one) => near(one, ['devolver', 'devuelvo', 'regresar', 'repay'], 3));
      const pay = back ?? amounts.find((one) => near(one, ['pago', 'pagar', 'pagaria', 'cuota', 'cuotas', 'letra', 'letras', 'pay'], 3)) ?? amounts.find((one) => everyAfter(one.after)) ?? (slot === 'pay' ? amounts[0] : undefined);
      const get = amounts.find((one) => one !== pay && near(one, ['prestan', 'presta', 'prestaron', 'ofrecen', 'dieron', 'dan', 'prestamo', 'saco', 'sacar', 'credito', 'borrow', 'vale', 'cuesta'], 4)) ?? (slot === 'get' ? amounts[0] : amounts.length === 2 && pay ? amounts.find((one) => one !== pay) : undefined);
      if (get) put('get', get.value);
      if (pay && pay !== get) {
        put('pay', pay.value);
        const every = everyAfter(pay.after);
        if (every) given.every = every;
        if (back) given.times = '1';
      }
      const long = quantities.find(({ unit, at }) => unit && unit !== 'hour' && unit !== 'minute' && at !== pay?.at);
      if (long) {
        // "40 semanas" of weekly payments are 40; "un año" of them, 52.
        const every = (given.every as Every | undefined) ?? (long.unit === 'year' ? 'month' : (long.unit as Every));
        given.every = every;
        put('times', Math.max(1, Math.round((long.value * DAYS[long.unit!]) / DAYS[every])));
      } else {
        const count = amounts.find(({ after, before: words }) => ['cuotas', 'pagos', 'letras', 'payments', 'veces'].includes(after[0] ?? '') || (words[0] === 'a' && ['plazos'].includes(after[0] ?? ''))) ?? (slot === 'times' ? amounts[0] : undefined);
        if (count) {
          put('times', count.value);
          // "4 pagos semanales".
          const every = (Object.keys(EVERY_WORDS) as Every[]).find((one) => EVERY_WORDS[one].includes(count.after[1] ?? ''));
          if (every) given.every = every;
        }
      }
      // "Tengo que pagar 3600 en 4 pagos", of 3000: 3600 is all of it, and each payment 900.
      const [each, whole, times] = [Number(given.pay), Number(given.get), Number(given.times)];
      if (pay && pay.after[0] === 'en' && times > 1 && each >= whole && whole > 0) put('pay', each / times);
      break;
    }
    case 'price': {
      const hours = quantities.find(({ unit }) => unit === 'hour');
      const hourly = amounts.find((one) => ['la', 'por'].includes(one.after[0] ?? '') && ['hora', 'hour'].includes(one.after[1] ?? '')) ?? (slot === 'hourly' ? amounts[0] : undefined);
      const units = amounts.find((one) => one !== hourly && (near(one, ['salen', 'sale', 'hago', 'hice', 'rinde', 'rinden', 'makes'], 2) || ['porciones', 'unidades', 'piezas', 'panes', 'tamales', 'pasteles', 'platos', 'pulseras', 'pieces'].includes(one.after[0] ?? ''))) ?? (slot === 'units' ? amounts[0] : undefined);
      const materials = amounts.find((one) => one !== hourly && one !== units && near(one, ['gasto', 'gaste', 'material', 'materiales', 'ingredientes', 'invierto', 'inverti', 'cuesta', 'cuestan', 'costo', 'spend'], 4)) ?? (slot === 'materials' ? amounts[0] : undefined);
      put('materials', materials?.value); put('units', units?.value); put('hourly', hourly?.value);
      if (hours && !(hourly && hours.at > hourly.at && hours.at - hourly.end <= 1)) put('hours', hours.value);
      else if (slot === 'hours') put('hours', startsAny(pieces, ['nada', 'no', 'ninguna']) && quantities.length === 0 ? 0 : quantities[0]?.value);
      given.gain ??= '30';
      break;
    }
    case 'split': {
      const people = quantities.find((one) => one.people) ?? amounts.find((one) => one.value <= 60 && Number.isInteger(one.value) && near(one, ['vamos', 'fuimos', 'van', 'iban', 'nosotros'], 4) || ['amigas', 'hermanos', 'cinco'].includes(one.after[0] ?? '')) ?? (slot === 'people' ? quantities[0] : undefined);
      const rest = quantities.filter((one) => one !== people && !one.percent && !one.unit);
      put('people', people?.value);
      if (slot === 'total' || !has(given, 'total')) put('total', biggest(rest.filter(({ value }) => slot === 'total' || value > (people?.value ?? 0)))?.value);
      put('tip', quantities.find(({ percent }) => percent)?.value);
      break;
    }
    case 'cheaper': {
      const sizes = quantities.filter(({ size }) => size);
      const prices = quantities.filter((one) => free(one));
      const one = (at: '1' | '2', size: Quantity | undefined, price: Quantity | undefined) => {
        if (!size?.size || !price) return;
        if (at === '2' && given.of1 && given.of1 !== size.size[0]) return;
        put(`price${at}`, price.value); put(`amount${at}`, size.size[1]); given[`of${at}`] = size.size[0];
      };
      if (sizes.length >= 2 && prices.length >= 2) { one('1', sizes[0], prices[0]); one('2', sizes[1], prices[1]); }
      else if (slot === 'first' || slot === 'second') {
        const at = slot === 'first' ? '1' : '2';
        if (sizes.length === 1) one(at, sizes[0], prices[0]);
        else if (prices.length === 2) { put(`price${at}`, prices[0]!.value); put(`amount${at}`, prices[1]!.value); }
      }
      break;
    }
    case 'power': {
      put('watts', (quantities.find(({ watts }) => watts) ?? (slot === 'watts' ? amounts[0] : undefined))?.value);
      put('hours', (quantities.find(({ unit }) => unit === 'hour') ?? (slot === 'hoursDay' ? quantities[0] : undefined))?.value);
      if (slot === 'hoursDay' && startsAny(pieces, ['todo', 'siempre', '24'])) given.hours = '24';
      if (slot === 'rate') put('rate', amounts[0]?.value);
      break;
    }
    case 'days': break;
  }
  return given;
}

/** The quick answers under a question, as keys: a country, or how a job ended. */
export const choices = (slot: Slot): { countries: readonly string[] } | { endings: readonly Ending[] } | null => (slot === 'country' ? { countries: PAY_COUNTRIES } : slot === 'ending' ? { endings: ENDINGS } : null);
