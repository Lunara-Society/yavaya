import { CUT_RULES, CUT_UNITS, type CutThing, type CutUnit } from '@/config/cuts';
import type { Job } from '@/ui/cuts/link';
import type { Piece } from '@/ui/cuts/plan';
import { read } from './read';
import { table } from './table';

/**
 * "Tengo varillas de 6 metros y necesito 8 de 1.20 y 5 de 85 cm" (docs/CUTS.md): how long the ones that are bought are, and what has
 * to come out of them. Lengths are heard as people say them: "un metro veinte", "metro y medio", "20 pies".
 */
export type CutsOrder = { how: 'plan'; job: Job } | { how: 'one'; job: Job; length: number } | { how: 'ask' };

const THINGS: Readonly<Record<string, CutThing>> = table({
  varilla: 'rod', varillas: 'rod', hierro: 'rod', hierros: 'rod', cabilla: 'rod', cabillas: 'rod', rod: 'rod', rods: 'rod', rebar: 'rod', rebars: 'rod',
  tubo: 'tube', tubos: 'tube', cano: 'tube', canos: 'tube', pvc: 'tube', pipe: 'tube', pipes: 'tube', tube: 'tube', tubes: 'tube',
  tabla: 'board', tablas: 'board', regla: 'board', reglas: 'board', cuarton: 'board', cuartones: 'board', madera: 'board', liston: 'board', listones: 'board', board: 'board', boards: 'board',
  angular: 'other', angulares: 'other', perfil: 'other', perfiles: 'other', platina: 'other', platinas: 'other', barra: 'other', barras: 'other', manguera: 'other', cable: 'other', riel: 'other', rieles: 'other', perlin: 'other', perlines: 'other', bar: 'other', bars: 'other',
});
const UNITS: Readonly<Record<string, CutUnit | 'mm'>> = table({
  m: 'm', mt: 'm', mts: 'm', mtrs: 'm', metro: 'm', metros: 'm', meter: 'm', meters: 'm', metre: 'm', metres: 'm', cm: 'cm', cms: 'cm', centimetro: 'cm', centimetros: 'cm', centimeters: 'cm', centimetres: 'cm', mm: 'mm', milimetros: 'mm',
  pulgada: 'in', pulgadas: 'in', pulg: 'in', inch: 'in', inches: 'in', pie: 'ft', pies: 'ft', ft: 'ft', foot: 'ft', feet: 'ft',
});
const TENTHS_OF_A_MM = 10;
/** They want to cut, or to know how many come out. */
const CUT = new Set(['cortar', 'corto', 'corte', 'cortes', 'cortarlas', 'cortarlos', 'cortarla', 'cortarlo', 'necesito', 'ocupo', 'sacar', 'saco', 'salen', 'sale', 'piezas', 'pedazos', 'trozos', 'tramos', 'desperdicio', 'desperdiciar', 'cut', 'cuts', 'need', 'pieces', 'waste']);
const HOW_MANY = new Set(['cuantos', 'cuantas', 'many']);
const COMES_OUT = new Set(['salen', 'sale', 'saco', 'sacar', 'sacan', 'caben', 'get', 'come']);
/** To buy or to sell them is something else. */
const NOT_IT = new Set(['vendo', 'vender', 'vendi', 'busco', 'cuesta', 'cuestan', 'precio', 'pelo', 'cabello', 'luz', 'agua', 'internet', 'recuerdame', 'recordame']);

type Length = { at: number; end: number; value: number; unit?: CutUnit; /** How many, said right before. */ count?: number; one?: boolean };

/** Each length that was said: "8 de 1.20", "5 piezas de 85 cm", "un tubo de 6 metros". */
function lengthsIn(pieces: readonly string[], numbers: ReadonlyMap<number, { value: number; end: number }>): Length[] {
  const found: Length[] = [];
  const numberAt = (at: number) => numbers.get(at) ?? (pieces[at] === 'un' || pieces[at] === 'una' ? { value: 1, end: at + 1 } : null);
  for (let at = 0; at < pieces.length; at += 1) {
    const number = numberAt(at);
    const half = pieces[at] === 'medio' && UNITS[pieces[at + 1] ?? ''] ? { value: 0.5, end: at + 1 } : null;
    // "Metro y medio" begins with the unit.
    const bare = !number && pieces[at] === 'metro' && pieces[at + 1] === 'y' ? { value: 1, end: at } : null;
    const start = number ?? half ?? bare;
    if (!start) continue;
    let end = start.end;
    let { value } = start;
    const unit = UNITS[pieces[end] ?? ''];
    // A number alone is a length only after "de": "8 de 1.20".
    if (!unit && (pieces[at - 1] !== 'de' && pieces[at - 1] !== 'of')) continue;
    if (unit) {
      end += 1;
      if (pieces[end] === 'y' && (pieces[end + 1] === 'medio' || pieces[end + 1] === 'media')) { value += 0.5; end += 2; }
      else if (pieces[end] === 'y' && pieces[end + 1] === 'cuarto') { value += 0.25; end += 2; }
      else if (unit === 'm') {
        // "Un metro veinte", "2 metros con 35".
        const more = numbers.get(pieces[end] === 'con' ? end + 1 : end);
        const after = more ? pieces[more.end] : undefined;
        if (more && Number.isInteger(value) && Number.isInteger(more.value) && more.value > 0 && more.value < 100 && after !== 'de' && after !== 'piezas' && after !== 'pedazos') { value += more.value / 100; end = more.end + (UNITS[after ?? ''] === 'cm' ? 1 : 0); }
      }
    }
    // Going back from "de": "5 piezas de", "8 de".
    let count: number | undefined;
    if (pieces[at - 1] === 'de' || pieces[at - 1] === 'of') {
      for (const [from, { value: many, end: to }] of numbers) if ((to === at - 1 || to === at - 2) && Number.isInteger(many) && many > 0 && !found.some((other) => from >= other.at && from < other.end)) count = many;
      if (count === undefined && ['una', 'un', 'one', 'a'].includes(pieces[at - 3] ?? '')) found.push({ at, end, value: unit === 'mm' ? value / 10 : value, unit: unit === 'mm' ? 'cm' : unit, one: true });
      else found.push({ at, end, value: unit === 'mm' ? value / 10 : value, unit: unit === 'mm' ? 'cm' : unit, count });
    } else found.push({ at, end, value: unit === 'mm' ? value / 10 : value, unit: unit === 'mm' ? 'cm' : unit });
    at = end - 1;
  }
  return found;
}

/** `asked`: she has just asked for the lengths, and this may be only that. */
export function cutsIn(text: string, asked = false): CutsOrder | null {
  const { pieces, quantities } = read(text);
  const name = pieces.findIndex((piece) => piece in THINGS);
  if (name < 0 || pieces.some((piece) => NOT_IT.has(piece)) || (!asked && !pieces.some((piece) => CUT.has(piece)))) return null;
  const numbers = new Map(quantities.map(({ at, end, value }) => [at, { value, end }]));
  const lengths = lengthsIn(pieces, numbers);
  // The bar is the length that comes right by its name: "varillas de 6 metros", "un tubo galvanizado de 20 pies", "20 foot rods".
  const near = ({ at, end }: Length) => (pieces[end] ?? '') in THINGS || pieces.slice(Math.max(0, at - 4), at).some((piece) => piece in THINGS);
  const bar = lengths.filter(near).sort((a, b) => b.value * CUT_UNITS[b.unit ?? 'm'] - a.value * CUT_UNITS[a.unit ?? 'm'])[0];
  const wantsSum = pieces.some((piece) => piece.startsWith('desperdici') || piece === 'waste') || (pieces.some((piece) => piece === 'cortar' || piece === 'cut') && lengths.length > 0);
  if (!bar) return wantsSum ? { how: 'ask' } : null;
  const unit: CutUnit = bar.unit ?? 'm';
  const long = Math.round(bar.value * CUT_UNITS[unit]);
  if (long <= 0 || long > CUT_RULES.longest) return null;
  /** A number without its unit is in the one of the bar, and when that does not fit, in centimetres: "8 de 1.20 y 5 de 85". */
  const measure = ({ value, unit: said }: Length): number => { const whole = Math.round(value * CUT_UNITS[said ?? unit]); return !said && whole > long ? Math.round(value * CUT_UNITS.cm) : whole; };
  const others = lengths.filter((length) => length !== bar);
  const wanted: Piece[] = others.filter(({ count }) => count !== undefined).map((length) => ({ length: measure(length), count: length.count! })).filter(({ length }) => length > 0);
  const thing = THINGS[pieces[name]!]!;
  const job: Job = { thing, unit, bar: long, blade: thing === 'board' ? 'saw' : 'disc', pieces: wanted };
  if (wanted.length && wanted.length <= CUT_RULES.lines && wanted.reduce((sum, { count }) => sum + count, 0) <= CUT_RULES.pieces) return { how: 'plan', job };
  // "¿Cuántos pedazos de 45 cm salen de un tubo de 6 metros?"
  const each = others[0] ? measure(others[0]) : 0;
  if (each > 0 && pieces.some((piece) => HOW_MANY.has(piece)) && pieces.some((piece) => COMES_OUT.has(piece))) return { how: 'one', length: each, job: { ...job, pieces: [{ length: each, count: 1 }] } };
  return wantsSum || others.length > 0 ? { how: 'ask' } : null;
}
/** In millimetres, for the sentence that says what the blade takes. */
export const bladeOf = (job: Job): number => CUT_RULES.blades[job.blade] / TENTHS_OF_A_MM;
