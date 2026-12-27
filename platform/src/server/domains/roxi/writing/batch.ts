import { BATCH_RULES, type BatchUnit } from '@/config/batch';
import { cleanName } from '@/ui/batch/link';
import { sameKind, type Amount, type Batch, type Part } from '@/ui/batch/sum';
import { plain } from '../guides/listen';
import { read } from './read';
import { table } from './table';
import { words } from './text';

/**
 * "Para 20 nacatamales uso 10 libras de masa y 5 de cerdo; tengo 25 de masa y 8 de cerdo, ¿cuántos me salen?" (docs/BATCH.md): what it
 * takes, for how many, and what there is. Nothing is guessed: without what it takes there is no sum, and she asks for it.
 */
export type BatchOrder = { how: 'plan'; batch: Batch } | { how: 'ask'; said: string };

const UNITS: Readonly<Record<string, BatchUnit>> = table({
  libra: 'lb', libras: 'lb', lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb', onza: 'oz', onzas: 'oz', oz: 'oz', ounce: 'oz', ounces: 'oz', kilo: 'kg', kilos: 'kg', kg: 'kg', kgs: 'kg', gramo: 'g', gramos: 'g', gr: 'g', grs: 'g', g: 'g', grams: 'g',
  arroba: 'arroba', arrobas: 'arroba', quintal: 'qq', quintales: 'qq', qq: 'qq', litro: 'l', litros: 'l', lt: 'l', lts: 'l', l: 'l', litre: 'l', litres: 'l', liter: 'l', liters: 'l', mililitros: 'ml', ml: 'ml',
  taza: 'cup', tazas: 'cup', cup: 'cup', cups: 'cup', cucharada: 'tbsp', cucharadas: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', cucharadita: 'tsp', cucharaditas: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  galon: 'gal', galones: 'gal', gallon: 'gal', gallons: 'gal', docena: 'dozen', docenas: 'dozen', dozen: 'dozen', unidad: 'one', unidades: 'one',
});
/** What it takes. */
const TAKES = new Set(['uso', 'usa', 'usamos', 'usan', 'lleva', 'llevan', 'llevo', 'ocupo', 'ocupa', 'ocupan', 'ocupamos', 'pongo', 'echo', 'requiere', 'use', 'uses', 'takes', 'take']);
/** What there is. */
const THERE_IS = new Set(['tengo', 'tenemos', 'hay', 'quedan', 'queda', 'compre', 'have', 'got']);
const COMES_OUT = new Set(['salen', 'sale', 'saco', 'sacamos', 'hago', 'hacemos', 'hacen', 'rinde', 'rinden', 'da', 'hacer', 'sacar', 'make', 'makes', 'alcanza', 'alcanzan', 'puedo']);
const WANTS = new Set(['quiero', 'queremos', 'necesito', 'necesitamos', 'somos', 'seremos', 'want', 'need', 'encargaron', 'pidieron']);
const HOW_MANY = new Set(['cuantos', 'cuantas', 'many']);
const HOW_MUCH = new Set(['cuanto', 'cuanta', 'much']);
const EACH = new Set(['cada', 'por', 'per', 'each']);
const A = new Set(['un', 'una', 'uno', 'one', 'a']);
/** A sale, a reminder and a list have another place. */
const NOT_IT = new Set(['vendo', 'vendi', 'vender', 'vendemos', 'cuesta', 'cuestan', 'precio', 'cobro', 'cobrar', 'gano', 'apunta', 'anota', 'recuerdame', 'recordame', 'avisame', 'lista', 'busco', 'comprame', 'pastilla', 'pastillas', 'medicina', 'jarabe', 'dosis', 'insulina', 'suero', 'inyeccion', 'vacuna', 'pill', 'pills', 'medicine']);
/** Where the name of a thing ends. */
const ENDS = new Set([...TAKES, ...THERE_IS, ...COMES_OUT, ...WANTS, ...HOW_MANY, ...HOW_MUCH, ...EACH, 'y', 'e', 'o', 'con', 'para', 'si', 'pero', 'que', 'me', 'nos', 'en', 'es', 'son', 'solo', 'ya', 'and', 'for', 'if', 'but', 'i', 'can', 'do', 'does', 'mas', 'entonces', 'and']);
const NAME_WORDS = 3;
/** "Un bus lleva 40 personas y somos 120": how many buses is another sum, that goes up where this one goes down. */
const PEOPLE = new Set(['persona', 'personas', 'pasajero', 'pasajeros', 'nino', 'ninos', 'alumnos', 'estudiantes', 'invitados', 'gente', 'adultos', 'people', 'passengers', 'guests', 'kids']);
/** Between "quiero" and the number: "quiero hacer para 35". */
const BETWEEN = new Set(['hacer', 'para', 'sacar', 'me', 'to', 'make', 'for']);
const ENGLISH = new Set(['use', 'uses', 'take', 'takes', 'have', 'got', 'make', 'makes']);
const VOWELS = 'aeiouáéíóú';
const NO_ACCENT: Readonly<Record<string, string>> = table({ á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' });
/** "Tortilla" told for one, and forty come out: "tortillas". "Lata de leche": "latas de leche"; "galón": "galones". */
function several(name: string, english: boolean): string {
  const [first = '', ...rest] = name.split(' ');
  // "Harina dulce" changes both, and that is left as it was said.
  if (!first || first.endsWith('s') || (rest.length && rest[0] !== 'de')) return name;
  const [end, before] = [first.at(-1)!, first.at(-2) ?? ''];
  const many = english || VOWELS.includes(end) ? `${first}s` : end === 'z' ? `${first.slice(0, -1)}ces` : `${first.slice(0, -2)}${NO_ACCENT[before] ?? before}${end}es`;
  return [many, ...rest].join(' ');
}


type Side = 'takes' | 'there_is' | null;
type Told = Amount & { name: string; key: string; side: Side; at: number; end: number };
type Target = { value: number; what: string; at: number; kind?: 'makes' | 'want' };

/** `before`: what they had said when she asked for what was missing. */
export function batchIn(text: string, before = ''): BatchOrder | null {
  const all = `${before} ${text}`.trim();
  const { pieces, quantities } = read(all);
  if (quantities.some(({ money }) => money) || pieces.some((piece) => NOT_IT.has(piece))) return null;
  // Told as it was written, with its accents: "maíz".
  const written = words(all);
  const word = (at: number): string => (written.length === pieces.length ? written[at]! : pieces[at]!).toLowerCase();
  const numbers = new Map(quantities.map(({ at, end, value }) => [at, { value, end }]));
  /** Up to three words that say what it is: "harina de maíz". */
  const nameAt = (start: number): { name: string; key: string; end: number } => {
    let end = start;
    while (end < pieces.length && end - start < NAME_WORDS && !ENDS.has(pieces[end]!) && !numbers.has(end) && !(pieces[end]! in UNITS) && !(A.has(pieces[end]!))) end += 1;
    while (end > start && ['de', 'del', 'la', 'el', 'of', 'me', 'the'].includes(pieces[end - 1]!)) end -= 1;
    return { name: cleanName(Array.from({ length: end - start }, (_, i) => word(start + i)).join(' ')), key: pieces.slice(start, end).join(' '), end };
  };

  const told: Told[] = [];
  const targets: Target[] = [];
  let side: Side = null;
  let last: BatchUnit | null = null;
  let [asked, asksWhat] = [false, ''];
  for (let at = 0; at < pieces.length; at += 1) {
    const piece = pieces[at]!;
    const next = pieces[at + 1] ?? '';
    if (TAKES.has(piece)) { side = 'takes'; continue; }
    if (THERE_IS.has(piece)) { side = 'there_is'; continue; }
    if (HOW_MANY.has(piece)) {
      // "¿Cuántos litros salen de un galón?" is another sum.
      if (next in UNITS) return null;
      asked = true;
      const { name } = nameAt(at + 1);
      if (name && !targets.some(({ what }) => what)) targets.push({ value: 0, what: name, at });
      // "¿Cuántas salen de 10 libras?": what comes after is what there is.
      side = 'there_is';
      continue;
    }
    if (HOW_MUCH.has(piece)) { asked = true; asksWhat ||= nameAt(at + 1).name; side = null; continue; }
    if (piece === 'me' && next.startsWith('alcanza')) { asked = true; continue; }
    // "Cada pulsera lleva", "por tortilla", "si una lleva": it is told for one.
    if (EACH.has(piece) && (next in UNITS || numbers.has(at + 1)) === false) {
      const from = A.has(next) ? at + 2 : at + 1;
      const { name, end } = nameAt(from);
      if (A.has(next) || (name && (piece !== 'por' || told.length > 0))) { targets.push({ value: 1, what: name, at, kind: 'makes' }); at = Math.max(at, end - 1); }
      continue;
    }
    // An amount: "10 libras de masa", "media libra", "una taza", "5 de cerdo", "6 huevos".
    const [previous, second] = [pieces[at - 1] ?? '', pieces[at - 2] ?? ''];
    const out = COMES_OUT.has(previous);
    const forSome = previous === 'para' || previous === 'for' || (out && (second === 'para' || second === 'for'));
    const [number, half] = [numbers.get(at), piece === 'media' || piece === 'medio' ? 0.5 : piece === 'cuarto' ? 0.25 : 0];
    const single = !number && A.has(piece);
    if (!number && !half && !single) continue;
    let end = number?.end ?? at + 1;
    let value = number?.value ?? (half || 1);
    if (half === 0.25 && pieces[end] === 'de') end += 1;
    const unit = UNITS[pieces[end] ?? ''];
    if (unit) {
      end += 1;
      // "Un pollo de 4 libras" is one chicken, and how big it is.
      if (previous === 'de' && told.at(-1)?.unit === 'one' && told.at(-1)!.end === at - 1) continue;
      // "Me salen 20 tazas", "para un galón de fresco uso": what comes out is measured too.
      if (number && (out || forSome)) {
        const inside = pieces[end] === 'de' || pieces[end] === 'of' ? nameAt(end + 1) : null;
        targets.push({ value, what: cleanName(inside?.name ? `${word(end - 1)} ${word(end)} ${inside.name}` : word(end - 1)), at, ...(out && !forSome ? { kind: 'makes' as const } : {}) });
        at = Math.max(at, (inside?.end ?? end) - 1);
        continue;
      }
      if (pieces[end] === 'y' && (pieces[end + 1] === 'media' || pieces[end + 1] === 'medio')) { value += 0.5; end += 2; }
      const named = pieces[end] === 'de' || pieces[end] === 'of' ? nameAt(end + 1) : { name: '', key: '', end };
      told.push({ value, unit, ...named, side, at });
      last = unit;
      at = Math.max(at, named.end - 1);
      continue;
    }
    if (half) continue;
    // "Si una lleva", "una tortilla lleva".
    if (single) {
      const { name, end: to } = nameAt(end);
      if (TAKES.has(pieces[to] ?? '')) { targets.push({ value: 1, what: name, at, kind: 'makes' }); at = to - 1; } else if (side && name) { told.push({ value: 1, unit: 'one', name, key: pieces.slice(end, to).join(' '), side, at, end: to }); at = to - 1; }
      continue;
    }
    // "5 de cerdo", after "10 libras de masa": in what was said last.
    if (pieces[end] === 'de' && last) { const named = nameAt(end + 1); told.push({ value, unit: last, ...named, side, at }); at = Math.max(at, named.end - 1); continue; }
    const thing = nameAt(end);
    let back = at - 1;
    while (back >= 0 && BETWEEN.has(pieces[back]!)) back -= 1;
    const wants = WANTS.has(pieces[back] ?? '');
    if (forSome || wants || out) { targets.push({ value, what: thing.name, at, ...(wants ? { kind: 'want' as const } : out && !forSome ? { kind: 'makes' as const } : {}) }); at = Math.max(at, thing.end - 1); continue; }
    if (side && thing.name) { told.push({ value, unit: 'one', ...thing, side, at }); last = 'one'; at = Math.max(at, thing.end - 1); }
  }

  // "Para 20 uso": what is said right before what it takes is for how many. "Con una libra hago 8" too. The rest is what they want.
  const isUse = (at: number) => TAKES.has(pieces[at]!);
  const counted = targets.filter(({ value }) => value > 0);
  const free = counted.filter(({ kind }) => !kind);
  const isTold = () => counted.some(({ kind }) => kind === 'makes');
  for (const target of free) {
    const following = pieces.findIndex((piece, at) => at > target.at && (isUse(at) || THERE_IS.has(piece) || HOW_MANY.has(piece) || HOW_MUCH.has(piece) || WANTS.has(piece)));
    if (following >= 0 && isUse(following) && !isTold()) target.kind = 'makes';
  }
  // "Uso media libra de queso para 4 quesillos": right after what it takes.
  if (!isTold()) { const after = free.find((target) => told.filter(({ at }) => at < target.at).at(-1)?.side === 'takes'); if (after) after.kind = 'makes'; }
  for (const target of free) target.kind ??= 'want';
  const makes = counted.find(({ kind }) => kind === 'makes');
  const loose = told.filter(({ side: where }) => where === null);
  // "Con una libra de queso hago 8 quesillos": nobody said "uso", and it is what it takes.
  if (makes) for (const one of loose) one.side = 'takes'; else for (const one of loose) one.side = 'there_is';
  const takes = told.filter(({ side: where }) => where === 'takes');
  const thereIs = told.filter(({ side: where }) => where === 'there_is');
  if (takes.some(({ key }) => PEOPLE.has(key.split(' ')[0]!))) return null;
  // "Cada hijo lleva 2 mudas y tengo 3 hijos": three of what it is told for are the ones that they want.
  const same = (one: string, other: string): boolean => one !== '' && other !== '' && (one.startsWith(other) || other.startsWith(one));
  const theirs = makes?.value === 1 ? thereIs.find(({ unit, key }) => unit === 'one' && same(key, plain(makes.what))) : undefined;
  const want = counted.find((target) => target.kind === 'want' && target !== makes) ?? (theirs ? { value: theirs.value, what: theirs.name } : undefined);
  const english = pieces.some((piece) => ENGLISH.has(piece));
  // Said for several, before for one.
  const called = targets.filter(({ what: name }) => name).sort((a, b) => Number(a.value === 1) - Number(b.value === 1))[0];
  const what = called ? (called.value === 1 ? several(called.what, english) : called.what) : '';

  const comes = pieces.some((piece) => COMES_OUT.has(piece));
  if (!takes.length || !makes) return asked && comes && thereIs.length > 0 && told.some(({ unit }) => unit !== 'one') && !before ? { how: 'ask', said: text.trim().slice(0, 300) } : null;
  const parts = takes.slice(0, BATCH_RULES.parts).map(({ value, unit, name, key }): Part => {
    // Without its name it is the same thing only when there is one of each.
    const stock = thereIs.find((one) => sameKind(one.unit, unit) && (same(one.key, key) || (takes.length === 1 && thereIs.length === 1 && (key === '' || one.key === ''))));
    const thing = name || stock?.name || (takes.length === 1 ? asksWhat : '');
    return { name: unit === 'one' && value === 1 ? several(thing, english) : thing, use: { value, unit }, ...(stock ? { have: { value: stock.value, unit: stock.unit } } : {}) };
  });
  const isKnown = parts.some(({ have }) => have);
  if (!isKnown && !want) return null;
  if ([makes.value, want?.value ?? 1, ...parts.flatMap(({ use, have }) => [use.value, have?.value ?? 1])].some((value) => value <= 0 || value > BATCH_RULES.most)) return null;
  return { how: 'plan', batch: { what, makes: makes.value, parts, ...(want ? { want: Math.ceil(want.value) } : {}) } };
}
