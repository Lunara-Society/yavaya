import { SEARCH_RULES } from '@/config/business-rules';
import type { ListingCondition } from '@/server/domains/mercadito/rules';
import { coinOf } from '@/server/domains/roxi/writing/notebook';
import { PIECE, read, type Quantity } from '@/server/domains/roxi/writing/read';
import { table } from '@/server/domains/roxi/writing/table';
import { plain } from '@/server/domains/roxi/guides/listen';
import { fold, hasDigit, keyOf, phrase, whole, WORD, written } from './letters';
import { LITTLE, THINGS } from './names';

/**
 * What somebody is looking for, from what they wrote: "busco una refri que no sea usada, hasta 5 mil córdobas" is a fridge, by any
 * of its names, not a used one, for 5,000 córdobas at most. Nothing is guessed out of sight: what was understood is said on the
 * page, and each part can be taken off (docs/SEARCH.md). No model and nobody else sees it: it is lists and rules, on our server.
 */

/** One thing that has to be there, by any of its names. */
export type Group = {
  /** As it was written. */
  said: string;
  /** The word itself, spelled as people spell it. */
  own: string;
  /** The word or any other name of it. */
  any: string;
  /** Other names, to say on the page: in Spanish, and in English. */
  others: { es: readonly string[]; en: readonly string[] };
  /** It has a line of its own in names.ts: it is a thing, and not how it is. "Deed" is what is done with a thing: rent, repair, work. */
  thing: boolean; deed?: true;
  /** What the seller may have marked instead of writing it. */
  conditions?: readonly ListingCondition[];
};
export type PartKind = 'most' | 'least' | 'between' | 'without' | 'cheapest';
/** Something understood beyond the words, and the search without it. */
export type Part = { kind: PartKind; what?: string; rest: string };
export type Look = {
  /** As it was written, and all that is left when none of it is a word: "%". */
  query: string;
  groups: readonly Group[];
  without: readonly Group[];
  least?: number;
  most?: number;
  /** The currency that was said: "USD", a lone "$", or none. */
  coin?: string;
  cheapest: boolean;
  parts: readonly Part[];
  /** Their words, apart: how it has to be ("usada hasta 5 mil"), and the sentence without that. For Roxi, who hears whole sentences. */
  limits: string;
  bare: string;
};

// Names -------------------------------------------------------------------------
type Thing = { es: string[]; en: string[]; kinds: string[]; deed: boolean };
/** The names of one line are words with "_" between them. */
const listed = (text: string | undefined): string[] => (text ?? '').split(' ').filter(Boolean).map((name) => name.replaceAll('_', ' '));
const parted = (name: string): string[] => fold(name).split(' ');
const BOOK: readonly Thing[] = THINGS.map((line) => {
  const deed = line.startsWith('~');
  const [names, kinds] = line.slice(deed ? 1 : 0).split('>');
  const [es, en] = names!.split('|');
  return { es: listed(es), en: listed(en), kinds: listed(kinds), deed };
});
/** What goes between the words of a name: "silla de ruedas", "silla para carro". */
const JOINS = new Set(['de', 'del', 'para']);
const nameKey = (words: readonly string[]): string => words.filter((word) => !JOINS.has(word)).map(keyOf).join(' ');
const BY_NAME = new Map<string, Thing[]>();
for (const thing of BOOK) for (const key of new Set([...thing.es, ...thing.en].map((name) => nameKey(parted(name))))) BY_NAME.set(key, [...(BY_NAME.get(key) ?? []), thing]);
const LONGEST_NAME = 5;
/** Whether it is a word we know, and so not a typing mistake. */
export const isKnown = (word: string): boolean => BY_NAME.has(keyOf(word));
/** Each name that is one word, for a mistake to be compared with. */
export const KNOWN_WORDS: readonly string[] = [...new Set(BOOK.flatMap(({ es, en }) => [...es, ...en]).filter((name) => !name.includes(' ')).map(fold))];

const MOST_NAMES = 24;
function groupOf(words: readonly string[], things: readonly Thing[] = []): Group {
  const own = phrase(words.filter((word) => !JOINS.has(word)));
  const mine = nameKey(words);
  const others = (pick: 'es' | 'en') => [...new Set(things.flatMap((thing) => thing[pick]))].filter((name) => nameKey(parted(name)) !== mine);
  // All of them, those of the same root too: "barbero" is not how "barber" is written.
  const names = things.flatMap(({ es, en, kinds }) => [...es, ...en, ...kinds]);
  const any = [...new Set([own, ...names.map((name) => phrase(parted(name).filter((word) => !JOINS.has(word))))])].slice(0, MOST_NAMES);
  return { said: words.join(' '), own: whole(own), any: whole(any.join('|')), others: { es: others('es'), en: others('en') }, thing: things.length > 0, ...(things.some(({ deed }) => deed) ? { deed: true as const } : {}) };
}

// How it is ---------------------------------------------------------------------
type State = 'new' | 'used' | 'broken';
const STATES: Readonly<Record<string, State>> = table({
  nuevo: 'new', nueva: 'new', nuevos: 'new', nuevas: 'new', new: 'new', usado: 'used', usada: 'used', usados: 'used', usadas: 'used', used: 'used', segunda: 'used', secondhand: 'used',
  roto: 'broken', rota: 'broken', rotos: 'broken', rotas: 'broken', danado: 'broken', danada: 'broken', dañado: 'broken', dañada: 'broken', dañados: 'broken', dañadas: 'broken', malo: 'broken', mala: 'broken', broken: 'broken',
});
/** What the seller marks on the form when it is so. "Like new" is both: nearly new, and used by somebody. */
const MARKED: Readonly<Record<State, readonly ListingCondition[]>> = { new: ['new', 'like_new'], used: ['used', 'like_new'], broken: ['for_parts'] };
/** For what is not wanted, only what surely is so: "que no sea usada" still shows what is like new. */
const SURELY: Readonly<Record<State, readonly ListingCondition[]>> = { new: ['new'], used: ['used', 'for_parts'], broken: ['for_parts'] };
const UNTOUCHED = new Set(['uso', 'usar', 'estrenar', 'abrir']);
const CHEAP = new Set(['barato', 'barata', 'baratos', 'baratas', 'economico', 'economica', 'economicos', 'economicas', 'cheap', 'cheapest', 'cheaper']);

// Prices ------------------------------------------------------------------------
/** What is said right before a price, the longest first. */
const UP_TO = ['no cuesten mas de', 'no cueste mas de', 'no valgan mas de', 'no valga mas de', 'no pasen de', 'no pase de', 'no suba de', 'not more than', 'por debajo de', 'debajo de', 'abajo de', 'no mas de', 'menos de', 'maximo de', 'maximo', 'hasta', 'tope', 'less than', 'up to', 'no more than', 'under', 'below', 'max'].map((cue) => cue.split(' '));
const FROM = ['por encima de', 'a partir de', 'arriba de', 'mas de', 'minimo de', 'minimo', 'desde', 'more than', 'at least', 'over', 'above', 'from'].map((cue) => cue.split(' '));
/** Or right after it: "1500 o menos". */
const OR_LESS = ['o menos', 'maximo', 'para abajo', 'or less', 'max', 'tope'].map((cue) => cue.split(' '));
const OR_MORE = ['o mas', 'para arriba', 'minimo', 'or more'].map((cue) => cue.split(' '));
/** Words around a price that say nothing by themselves. */
const AROUND = new Set(['que', 'cueste', 'cuesten', 'valga', 'valgan', 'precio', 'presupuesto', 'pase', 'pasen', 'baje', 'bajen', 'price', 'budget', 'costing']);
const COIN_WORDS = new Set(['$', 'usd', 'dolar', 'dolares', 'dollar', 'dollars', 'cordoba', 'cordobas', 'quetzal', 'quetzales', 'lempira', 'lempiras', 'lps', 'colon', 'colones', 'balboa', 'balboas', 'peso', 'pesos', 'varos', 'bolas', 'pisto']);
const COIN_LETTERS = new Set(['c', 'us', 'u', 'q', 'l', 'lps', 'usd', 'mx']);
/** What may follow a bare number when it is a price: the end, or one of these. "Hasta 5000 kilómetros" is no price. */
const GOES_ON = new Set(['en', 'que', 'y', 'o', 'con', 'para', 'nuevo', 'nueva', 'usado', 'usada', 'pero', 'no', 'maximo', 'max', 'in', 'and', 'or']);
const [OLDEST, NEWEST] = [1980, 2035];
/** "2015" is the year of a car; "2000" is what a telephone costs. */
const isYear = (value: number): boolean => Number.isInteger(value) && value >= OLDEST && value <= NEWEST && value % 100 !== 0;

const says = (pieces: readonly string[], at: number, cue: readonly string[]): boolean => at >= 0 && cue.every((word, i) => pieces[at + i] === word);
const cueBefore = (pieces: readonly string[], end: number, cues: ReadonlyArray<readonly string[]>): number => { const cue = cues.find((words) => says(pieces, end - words.length, words)); return cue ? cue.length : 0; };
const cueAfter = (pieces: readonly string[], at: number, cues: ReadonlyArray<readonly string[]>): number => cues.find((words) => says(pieces, at, words))?.length ?? 0;

type Money = { value: number; coin?: string; from: number; to: number; named: boolean };
/** One amount with its coin, and which pieces it takes. */
function moneyAt(pieces: readonly string[], quantity: Quantity): Money | null {
  const between = ['entre', 'between'].includes(quantity.before[0] ?? '');
  if (quantity.unit || quantity.size || quantity.percent || quantity.watts || (quantity.people && !between)) return null;
  let [from, to, value] = [quantity.at, quantity.end, quantity.value];
  const thousands = pieces[to] === 'k';
  if (thousands) { to += 1; value *= 1_000; }
  let coin = coinOf(quantity);
  if (pieces[from - 1] === '$') from -= 1;
  const letter = pieces[from - 1] ?? '';
  const signed = from < quantity.at;
  if (COIN_LETTERS.has(letter) && (signed || letter !== 'l')) { from -= 1; if (letter.startsWith('us') || letter === 'u') coin = 'USD'; }
  if (COIN_WORDS.has(pieces[to] ?? '')) to += 1;
  return { value, coin, from, to, named: from < quantity.at || to > quantity.end };
}

type Range = { least?: number; most?: number; coin?: string; from: number; to: number };
function priceIn(pieces: readonly string[], quantities: readonly Quantity[]): Range | null {
  const wide = (from: number, to: number) => { let at = from; while (AROUND.has(pieces[at - 1] ?? '') || (['de', 'no', 'por'].includes(pieces[at - 1] ?? '') && AROUND.has(pieces[at - 2] ?? ''))) at -= 1; return { from: at, to }; };
  const alone = (to: number) => pieces[to] === undefined || GOES_ON.has(pieces[to]!);
  for (let i = 0; i < quantities.length; i += 1) {
    const one = moneyAt(pieces, quantities[i]!);
    if (!one) continue;
    // "Entre 100 y 200", "de 100 a 200 dólares".
    const two = quantities[i + 1] ? moneyAt(pieces, quantities[i + 1]!) : null;
    const pair = ['entre', 'between'].includes(pieces[one.from - 1] ?? '');
    if (two && two.from - one.to <= 1 && ['y', 'a', 'and', 'to', 'hasta', undefined].includes(two.from === one.to ? undefined : pieces[one.to]) && two.value > one.value) {
      if (one.named || two.named || (pair && alone(two.to) && one.value >= SEARCH_RULES.priceFrom && !(isYear(one.value) && isYear(two.value)))) {
        const start = pair || ['de', 'from', 'desde'].includes(pieces[one.from - 1] ?? '') ? one.from - 1 : one.from;
        return { least: one.value, most: two.value, coin: two.coin ?? one.coin, ...wide(start, two.to) };
      }
      continue;
    }
    const price = one.named || (one.value >= SEARCH_RULES.priceFrom && !isYear(one.value) && alone(one.to));
    if (!price) continue;
    const [less, more] = [cueBefore(pieces, one.from, UP_TO), cueBefore(pieces, one.from, FROM)];
    if (less) return { most: one.value, coin: one.coin, ...wide(one.from - less, one.to) };
    if (more) return { least: one.value, coin: one.coin, ...wide(one.from - more, one.to) };
    const [orLess, orMore] = [cueAfter(pieces, one.to, OR_LESS), cueAfter(pieces, one.to, OR_MORE)];
    if (orMore) return { least: one.value, coin: one.coin, ...wide(one.from, one.to + orMore) };
    // "Celular 100 dólares": what they have to spend.
    if (orLess || one.named) return { most: one.value, coin: one.coin, ...wide(one.from, one.to + orLess) };
  }
  return null;
}

// What is not wanted --------------------------------------------------------------
const NOT = ['que no sean', 'que no sea', 'que no esten', 'que no este', 'que no tengan', 'que no tenga', 'que no diga', 'no quiero', 'nada de', 'todo menos', 'excepto', 'except', 'not'].map((cue) => cue.split(' '));
const NOT_YET = new Set(['un', 'una', 'de', 'muy', 'el', 'la', 'los', 'las', 'a', 'the']);
/** "-honda", as some search engines have it. Matches the "-honda" of "moto -honda"; rejects "pick-up". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%28%3F%3C%3D%5E%7C%5Cs%29-%28%5Ba-z%C3%B1%5D%7B3%2C%7D%29 */
const MINUS = /(?<=^|\s)-([a-zñ]{3,})/g;

type Span = { from: number; to: number };
/** `off`: what to take out so that the search is without it, and the rest of the sentence still stands. */
type Unwanted = { word: string; spans: Span; off: Span };
function unwantedIn(pieces: readonly string[], raw: (at: number) => string): Unwanted[] {
  const found: Unwanted[] = [];
  for (let at = 0; at < pieces.length; at += 1) {
    const cue = NOT.find((words) => says(pieces, at, words))?.length ?? (pieces[at] === 'no' && (pieces[at + 1] ?? '') in STATES ? 1 : 0);
    if (!cue) continue;
    let [start, next] = [at, at + cue];
    for (;;) {
      while (NOT_YET.has(pieces[next] ?? '')) next += 1;
      if (pieces[next] === undefined) break;
      // "De segunda mano" is one thing.
      const end = pieces[next] === 'segunda' && pieces[next + 1] === 'mano' ? next + 2 : next + 1;
      const more = pieces[end] === 'ni';
      found.push({ word: raw(next), spans: { from: start, to: end }, off: more ? { from: next, to: end + 1 } : { from: start, to: end } });
      if (!more) { next = end; break; }
      [start, next] = [end, end + 1];
    }
    at = next - 1;
  }
  return found;
}

// All of it -----------------------------------------------------------------------
const JOIN_YEARS = new Set(['al', 'a', 'y', 'hasta', 'to']);
/** Measures that go stuck to their number: "125 cc" and "125cc". */
const MEASURES = new Set(['gb', 'tb', 'mb', 'cc', 'hp', 'kg', 'lb', 'lbs', 'w', 'v', 'mm', 'cm', 'mts', 'km', 'lts', 'btu']);
const INCHES = new Set(['pulgada', 'pulgadas', 'pulg', 'inch', 'inches']);
/** Spaces left where something was taken out. Matches "  "; rejects " ". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cs%7B2%2C%7D */
const GAPS = /\s{2,}/g;
/** What is left hanging at an edge. Matches the ", " of ", casa"; rejects "casa". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5E%5B%5Cs%2C.%3B-%5D%2B%7C%5B%5Cs%2C.%3B-%5D%2B%24 */
const EDGES = /^[\s,.;-]+|[\s,.;-]+$/g;

const looked = new Map<string, Look>();
const KEPT = 500;
/** The same search is asked by every page of its results, and by everybody who saved it. */
export function understand(said: string): Look {
  // An address may bring any number of letters; the box takes these.
  const query = said.trim().slice(0, SEARCH_RULES.maxLetters);
  const known = looked.get(query);
  if (known) return known;
  const look = lookOf(query);
  if (looked.size >= KEPT) looked.clear();
  looked.set(query, look);
  return look;
}

/** The same for a whole message to Roxi, which may be long: what it asks for may come at its end. */
export const inMessage = (message: string): Look => lookOf(message.slice(0, SEARCH_RULES.maxMessage));

function lookOf(query: string): Look {
  const text = query.normalize('NFC').trim();
  const letters = fold(text);
  const flat = plain(text);
  const taken: Array<Span & { off?: Span; part: Omit<Part, 'rest'> }> = [];
  const without: Group[] = [];
  let range: Range | null = null;
  // Pieces and letters are counted alike, but for writing that is not ours: then it is only words.
  if (flat.length === letters.length) {
    const spans = [...flat.matchAll(PIECE)].map((match) => ({ from: match.index, to: match.index + match[0].length }));
    const { pieces, quantities } = read(text);
    const cut = ({ from, to }: Span): Span => ({ from: spans[from]!.from, to: spans[to - 1]!.to });
    range = priceIn(pieces, quantities);
    if (range) taken.push({ ...cut(range), part: { kind: range.least !== undefined && range.most !== undefined ? 'between' : range.most !== undefined ? 'most' : 'least' } });
    const unwanted = unwantedIn(pieces, (at) => letters.slice(spans[at]!.from, spans[at]!.to)).map(({ word, spans: at, off }) => ({ word, ...cut(at), off: cut(off) }));
    for (const match of letters.matchAll(MINUS)) { const at = { from: match.index, to: match.index + match[0].length }; unwanted.push({ word: match[1]!, ...at, off: at }); }
    for (const { word, from, to, off } of unwanted) {
      if (taken.some((other) => from < other.to && other.from < to)) continue;
      const state = STATES[word];
      without.push({ ...groupOf([word], state ? [] : BY_NAME.get(nameKey([word]))), ...(state ? { conditions: SURELY[state] } : {}) });
      taken.push({ from, to, off, part: { kind: 'without', what: word } });
    }
  }
  const left = [...letters].map((letter, i) => (taken.some(({ from, to }) => i >= from && i < to) ? ' ' : letter)).join('');
  const said = [...left.matchAll(WORD)].map((match) => ({ word: match[0], from: match.index, to: match.index + match[0].length }));

  const groups: Group[] = [];
  const states: Span[] = [];
  let cheapest = false;
  for (let at = 0; at < said.length; at += 1) {
    const { word } = said[at]!;
    const words = (to: number) => said.slice(at, to).map((one) => one.word);
    const after = (many: number) => said[at + many]?.word ?? '';
    const next = after(1);
    if (CHEAP.has(word)) {
      cheapest = true;
      taken.push({ from: said[at]!.from, to: said[at]!.to, part: { kind: 'cheapest' } });
      continue;
    }
    // "Sin estrenar" and "0 km" are new.
    if ((word === 'sin' && UNTOUCHED.has(next)) || (word === '0' && next === 'km') || word === '0km') {
      groups.push({ ...groupOf(['nuevo']), said: word === '0km' ? word : `${word} ${next}`, conditions: MARKED.new });
      at += word === '0km' ? 0 : 1;
      continue;
    }
    // "Del 2015 al 2020", "desde 2015": any of those years.
    const until = JOIN_YEARS.has(after(1)) && isYear(Number(after(2))) ? Number(after(2)) : null;
    const since = word === 'desde' || word === 'hasta';
    if ((isYear(Number(word)) && until && until > Number(word)) || (since && isYear(Number(after(1))))) {
      const year = Number(since ? after(1) : word);
      const [first, last] = since ? (word === 'desde' ? [year, NEWEST] : [OLDEST, year]) : [year, until!];
      const inside = Array.from({ length: last - first + 1 }, (_, i) => String(first + i)).join('|');
      groups.push({ said: words(at + (since ? 2 : 3)).join(' '), own: whole(inside), any: whole(inside), others: { es: [], en: [] }, thing: false });
      at += since ? 1 : 2;
      continue;
    }
    // "Mesa con 6 sillas": how many is for the ad to say. In "iPhone 8" the number is the thing.
    if (word.length === 1 && hasDigit(word) && (at === 0 || LITTLE.has(said[at - 1]!.word)) && !MEASURES.has(after(1))) continue;
    // "125 cc", "32 gb", "55 pulgadas".
    if (hasDigit(word) && (MEASURES.has(next) || INCHES.has(next))) {
      groups.push(INCHES.has(next) ? { ...groupOf([word]), said: `${word} ${next}` } : groupOf([word + next]));
      at += 1;
      continue;
    }
    // "Sin fiador": the ad says so too.
    if ((word === 'sin' || word === 'without') && next && !LITTLE.has(next)) {
      const inside = `(?:sin|ni|no|without|no\\s+se\\s+pide)\\s+(?:[a-zñ]+\\s+)?${written(next)}`;
      groups.push({ said: `${word} ${next}`, own: whole(inside), any: whole(inside), others: { es: [], en: [] }, thing: false });
      at += 1;
      continue;
    }
    // The longest name first: "silla de ruedas" is no chair.
    let end = Math.min(said.length, at + LONGEST_NAME);
    for (; end > at; end -= 1) if (!JOINS.has(said[end - 1]!.word) && (end - at === 1 || !JOINS.has(word)) && BY_NAME.has(nameKey(words(end)))) break;
    if (end > at && !(end - at === 1 && LITTLE.has(word))) {
      groups.push(groupOf(words(end), BY_NAME.get(nameKey(words(end)))));
      at = end - 1;
      continue;
    }
    const state = STATES[word];
    if (state) {
      groups.push({ ...groupOf(words(at + 1)), conditions: MARKED[state] });
      const second = word === 'segunda' && next === 'mano' ? 1 : 0;
      states.push({ from: said[at]!.from, to: said[at + second]!.to });
      at += second;
      continue;
    }
    if (!LITTLE.has(word)) groups.push(groupOf(words(at + 1)));
  }
  // Only little words, and nothing else was understood: then they are what is looked for.
  if (!groups.length && !taken.length) groups.push(...said.map(({ word }) => groupOf([word])));

  const parts = taken.map(({ part, off, ...all }) => ({ ...part, at: off ?? all })).map(({ at: { from, to }, ...part }) => ({ ...part, rest: `${text.slice(0, from)} ${text.slice(to)}`.replace(GAPS, ' ').replace(EDGES, '') }));
  const how = [...taken, ...states].sort((a, b) => a.from - b.from);
  const bare = [...text].map((letter, i) => (how.some(({ from, to }) => i >= from && i < to) ? ' ' : letter)).join('').replace(GAPS, ' ').trim();
  return {
    limits: how.map(({ from, to }) => text.slice(from, to)).join(' '), bare,
    query: text, groups: groups.slice(0, SEARCH_RULES.maxWords), without, cheapest, parts,
    ...(range?.least !== undefined ? { least: range.least } : {}), ...(range?.most !== undefined ? { most: range.most } : {}), ...(range?.coin ? { coin: range.coin } : {}),
  };
}

/** Whether there is anything to look for. */
export const isEmpty = (look: Look): boolean => !look.groups.length && !look.parts.length;
/** What the search is about: the first thing with a name of its own, or else the first word. "Red bike" is about a bike, and "trabajo de mesero" about a waiter. */
export const mainOf = (look: Look): Group | undefined => look.groups.find(({ thing, deed }) => thing && !deed) ?? look.groups.find(({ thing }) => thing) ?? look.groups[0];
/** Whether it is about somewhere to live, to work or to sow, which people put on the board of Hogar as well as on the market. */
export const isPlace = (look: Look): boolean => { const main = mainOf(look); return main !== undefined && SOMEWHERE.some((thing) => thing.es.concat(thing.en).some((name) => nameKey(parted(name)) === nameKey(main.said.split(' ')))); };
const SOMEWHERE = BOOK.filter(({ es }) => ['casa', 'apartamento', 'cuarto', 'terreno', 'finca', 'local', 'bodega'].includes(es[0]!));
/** The same search with some words read as others. */
export const instead = (look: Look, words: ReadonlyMap<string, string>): Look => ({ ...look, groups: look.groups.map((group) => { const word = words.get(group.said); return word ? groupOf([word], BY_NAME.get(nameKey([word]))) : group; }) });
/** The same search at any price. */
export const anyPrice = (look: Look): Look => ({ ...look, least: undefined, most: undefined, coin: undefined });

/** Signs around a word. Matches the "¿" of "¿dónde" and the "?" of "gas?"; rejects "gas". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5E%5B%5E%5Cp%7BL%7D%5Cp%7BN%7D%5D%2B%7C%5B%5E%5Cp%7BL%7D%5Cp%7BN%7D%5D%2B%24 */
const SIGNS = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
/** "¿Dónde venden gas?" wants gas: the words that only ask are taken off both ends, and the rest stays as they wrote it. */
export function wantedIn(said: string): string {
  const words = said.split(' ').map((word) => word.replace(SIGNS, '')).filter(Boolean);
  const little = (word: string | undefined) => word !== undefined && LITTLE.has(fold(word));
  while (little(words[0])) words.shift();
  while (little(words.at(-1))) words.pop();
  return words.join(' ');
}
