import { plain } from '../roxi/guides/listen';
import type { FoodId, Unit } from './foods';
import type { Priced } from './price';
import { dayOf, readSheet, type Row } from './sheet';

/**
 * Nicaragua: what each thing of the basic basket cost in the month, the average of the whole country, as its statistics
 * office (INIDE) publishes it in an Excel file (docs/roxi/PRICES.md). The names and the units are those of the file; what is
 * not here (rent, light, water, bus, clothes) is not something that somebody buys by asking how much it is.
 */
export const INIDE_PAGE = 'https://www.inide.gob.ni/Home/canasta';
const SITE = 'https://www.inide.gob.ni';
export const INIDE = 'INIDE';

/** Name in the file, its unit there, and which one it is here. Both have to be the same, or it is not read: a pound that became a kilo would be a lie. */
const THINGS: ReadonlyArray<readonly [name: string, unit: string, food: FoodId, as: Unit]> = [
  ['arroz', 'libra', 'rice', 'lb'], ['frijol', 'libra', 'beans_red', 'lb'], ['azucar', 'libra', 'sugar', 'lb'], ['aceite', 'litro', 'oil', 'l'],
  ['posta de res', 'libra', 'beef', 'lb'], ['posta de cerdo', 'libra', 'pork', 'lb'], ['carne de aves', 'libra', 'chicken', 'lb'], ['chuleta de pescado', 'libra', 'fish', 'lb'],
  ['leche', 'litro', 'milk', 'l'], ['huevos', 'docena', 'eggs', 'dozen'], ['queso seco', 'libra', 'cheese', 'lb'],
  ['tortilla', 'libra', 'tortillas', 'lb'], ['pinolillo', 'libra', 'pinolillo', 'lb'], ['pastas alimenticias', 'libra', 'pasta', 'lb'], ['pan', 'libra', 'bread', 'lb'],
  ['tomate de cocinar', 'libra', 'tomato', 'lb'], ['cebolla blanca', 'libra', 'onion', 'lb'], ['papas', 'libra', 'potato', 'lb'], ['ayote', 'libra', 'squash', 'lb'],
  ['chiltoma', 'libra', 'pepper', 'lb'], ['platano verde', 'libra', 'plantain', 'lb'], ['naranja', 'libra', 'orange', 'lb'], ['repollo', 'libra', 'cabbage', 'lb'],
  ['jabon de lavar ropa', 'unidad', 'laundry_soap', 'each'], ['detergente en polvo', 'bolsita de 40 gramos', 'detergent', 'sachet'], ['pasta dental', 'unidad de 115 grs', 'toothpaste', 'tube'],
  ['fosforos', 'cajita de 40 cerillos', 'matches', 'matchbox'], ['escoba', 'unidad', 'broom', 'each'], ['papel higienico', 'rollos', 'toilet_paper', 'roll'], ['jabon de bano', 'unidad', 'bath_soap', 'each'],
  ['toallas sanitarias', 'bolsa de 10 unid', 'pads', 'pads'], ['desodorante nacional', 'unidad', 'deodorant', 'each'], ['cepillo dental', 'unidad', 'toothbrush', 'each'], ['gas butano', '25 libras', 'gas', 'cylinder'],
];
const TOTAL = 'total canasta basica';

export type Month = { month: string; prices: Priced[]; /** What the whole basket costs, in cents. */ basket: number };
const cents = (value: number): number => Math.round(value * 100);
const say = (cell: unknown): string => (typeof cell === 'string' ? plain(cell).trim() : '');

/** One file. The month comes from inside it: the name of the file has been written in six ways. */
export function readBasket(file: Buffer, most: number): Month {
  const rows: Row[] = readSheet(file, most);
  const serial = rows.slice(0, 8).map((row) => row.E).find((cell): cell is number => typeof cell === 'number' && cell > 40_000 && cell < 80_000);
  if (serial === undefined) throw new Error('no month inside');
  const month = dayOf(serial).toISOString().slice(0, 7);
  const prices = rows.flatMap((row): Priced[] => {
    const thing = THINGS.find(([name, unit]) => say(row.B) === name && say(row.C) === unit);
    return thing && typeof row.E === 'number' && row.E > 0 ? [{ country: 'ni', food: thing[2], kind: 'shop', place: 'country', unit: thing[3], amount: cents(row.E), currency: 'NIO', month, source: 'inide', origin: INIDE }] : [];
  });
  const total = rows.find((row) => say(row.B) === TOTAL)?.F;
  if (prices.length < THINGS.length / 2 || typeof total !== 'number') throw new Error(`only ${prices.length} of ${THINGS.length} things were understood`);
  return { month, prices, basket: cents(total) };
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** A link to a month. Matches "/docs/CanastaB/canastab/CB2026/CBNov2026.xlsx"; rejects the old ".xls", which is another format. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=href%3D%22%28%5C%2Fdocs%5C%2FCanastaB%5C%2F%5B%5Cw%2F.-%5D%2A%3FCB%28%5Cd%7B4%7D%29%5C%2FCB_%3F%28%5BA-Za-z%5D%7B3%7D%29%5BA-Za-z%5D%2A%5Cd%7B2%2C4%7D%5C.xlsx%29%22 */
const LINK = /href="(\/docs\/CanastaB\/[\w/.-]*?CB(\d{4})\/CB_?([A-Za-z]{3})[A-Za-z]*\d{2,4}\.xlsx)"/g;
/** The files that the page offers, the newest first, with the month that each one says it is. */
export function linksIn(page: string): Array<{ url: string; month: string }> {
  return [...page.matchAll(LINK)].flatMap(([, path, year, name]) => { const at = MONTHS.indexOf(name!.toLowerCase()); return at < 0 ? [] : [{ url: SITE + path, month: `${year}-${String(at + 1).padStart(2, '0')}` }]; }).sort((a, b) => (a.month < b.month ? 1 : -1));
}
