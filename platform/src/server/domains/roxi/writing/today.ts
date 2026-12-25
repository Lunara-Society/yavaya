import { plain } from '../guides/listen';
import { hourIn } from './read';
import { findWords, firstOf, words } from './text';

/**
 * "Necesito a alguien para cargar una mudanza hoy, pago 400", "me quedaron 12 nacatamales a 30", "¿hay chambas hoy?"
 * (docs/TODAY.md). She prepares the notice and they publish it on its page.
 */
export type TodaySaid = { how: 'look'; kind: 'work' | 'food' } | { how: 'put'; kind: 'work' | 'food'; title: string; amount?: string; until?: string };

const TODAY = ['hoy', 'hoy mismo', 'ahora', 'ahorita', 'ya mismo', 'esta tarde', 'esta noche', 'esta manana', 'para ya', 'today', 'right now', 'tonight', 'this afternoon'];
const CHAMBAS = ['chambita', 'chambitas', 'chamba hoy', 'chambas hoy', 'chamba para hoy', 'chambas para hoy', 'chambas de hoy', 'trabajo para hoy', 'trabajos para hoy', 'trabajo de hoy', 'trabajo de un dia', 'trabajo por dia', 'trabajo hoy', 'trabajos hoy', 'jale para hoy', 'brete para hoy', 'camaron para hoy', 'work for today', 'work today', 'jobs today'];
const LAST = ['ultimos del dia', 'comida de ultima hora', 'comida barata hoy', 'comida barata cerca', 'comida que sobra', 'food left', 'cheap food today'];
const NEEDS = ['necesito a alguien', 'necesito alguien', 'necesito una persona', 'necesito quien', 'necesito un muchacho', 'necesito una muchacha', 'necesito ayudante', 'necesito un ayudante', 'necesito a una persona', 'busco a alguien', 'busco alguien', 'busco quien', 'busco una persona', 'busco ayudante', 'ocupo a alguien', 'ocupo alguien', 'ocupo una persona', 'ocupo quien', 'i need someone', 'i need somebody', 'looking for someone'];
const LEFT = ['me quedaron', 'me quedan', 'me sobraron', 'me sobran', 'me sobro', 'me quedo', 'se me quedaron', 'se me quedo', 'i have left', 'i have leftover'];
/** What is cooked to be sold today. "Me quedan 3 cuotas" is no food. */
const FOOD = ['nacatamal*', 'tamal*', 'comida*', 'almuerzo*', 'plato*', 'pupusa*', 'tortilla*', 'pan', 'panes', 'gallopinto', 'pollo*', 'baho', 'vigoron*', 'sopa*', 'quesillo*', 'enchilada*', 'empanada*', 'baleada*', 'elote*', 'pastel*', 'repocheta*', 'taco*', 'hamburguesa*', 'fritanga', 'postre*', 'queque*', 'arroz', 'desayuno*', 'cena*', 'garnacha*', 'atol*', 'fruta*', 'verdura*', 'tomate*', 'platano*', 'food', 'meal*', 'bread'];
const PAYS = ['pago', 'pagan', 'pagamos', 'le pago', 'les pago', 'doy', 'los doy', 'las doy', 'los dejo', 'las dejo', 'lo dejo', 'a', 'por', 'cada', 'c', 'for', 'i pay'];
const LONGEST = 70;
const isFood = (word: string): boolean => FOOD.some((name) => (name.endsWith('*') ? word.startsWith(name.slice(0, -1)) : word === name));

/** What comes after "pago" or "a", and is no hour and no count: "pago 400", "a 30 cada uno". */
function amountIn(said: readonly string[]): string | undefined {
  for (let at = said.length - 1; at > 0; at -= 1) {
    const value = Number(said[at]!.replaceAll(',', ''));
    if (!(value > 0)) continue;
    const [before, twice] = [said[at - 1]!, said[at - 2] ?? ''];
    if (before === 'las' || before === 'la' || said[at]!.includes(':')) continue;
    if (PAYS.includes(before) || before === '$' || (PAYS.includes(twice) && ['como', 'unos', 'hasta', '$'].includes(before))) return String(value);
  }
  return undefined;
}

export function todayIn(text: string): TodaySaid | null {
  const raw = words(text);
  const said = raw.map((word) => plain(word));
  const has = (phrases: readonly string[]) => firstOf(said, phrases) !== null;
  const need = firstOf(said, NEEDS);
  const now = has(TODAY);
  // For somebody who lives in, or for every day, there is Trabajo.
  if (need && now && !has(['fijo', 'permanente', 'todos los dias', 'por mes', 'al mes', 'que me preste', 'que me ayude con dinero'])) {
    const from = said[need.end] === 'para' || said[need.end] === 'que' || said[need.end] === 'to' ? need.end + 1 : need.end;
    return put('work', raw, said, from, text);
  }
  const left = firstOf(said, LEFT);
  if (left && said.slice(left.end).some(isFood) && !text.includes('?')) return put('food', raw, said, left.end, text);
  if (has(LAST) || (now && has(['comida barata', 'que comida hay', 'cheap food']))) return { how: 'look', kind: 'food' };
  return has(CHAMBAS) && !has(['tuve', 'perdi', 'me duele', 'recordame', 'recuerdame']) ? { how: 'look', kind: 'work' } : null;
}

const ENDS = new Set(['pago', 'pagan', 'pagamos', 'doy', 'dejo', 'hoy', 'ahora', 'ahorita', 'hasta', 'para', 'cerca', 'today', 'pay', 'i']);
function put(kind: 'work' | 'food', raw: readonly string[], said: readonly string[], from: number, text: string): TodaySaid {
  let end = from;
  while (end < said.length && !ENDS.has(said[end]!) && !(said[end] === 'a' && Number(said[end + 1]) > 0) && !(said[end] === 'a' && ['las', 'la'].includes(said[end + 1] ?? '') && Number((said[end + 2] ?? '').split(':')[0]) > 0) && !(said[end] === 'esta' && ['tarde', 'noche', 'manana'].includes(said[end + 1] ?? ''))) end += 1;
  while (end > from && ['los', 'las', 'lo', 'y', 'que', 'por', 'a', 'de', 'les', 'le', 'me'].includes(said[end - 1]!)) end -= 1;
  const title = raw.slice(from, end).join(' ').slice(0, LONGEST);
  const amount = amountIn(said);
  // "Hasta las 8" is when it ends; "a las 2" is when they are needed, and the notice is of no use after it.
  const until = findWords(said, 'hasta') >= 0 || kind === 'work' ? hourIn(text) : null;
  return { how: 'put', kind, title: title ? title[0]!.toLocaleUpperCase('es') + title.slice(1) : '', ...(amount ? { amount } : {}), ...(until ? { until } : {}) };
}
