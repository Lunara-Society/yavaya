/**
 * The wood that lumber yards of Central America sell: its name, its inches, and lengths by the vara. Sizes from the stock list of
 * Corporación El Triunfo (El Salvador) and the names and "pulgada vara" from the PRAMECLIN manual (Nicaragua): docs/hogar/FURNITURE.md.
 * In metres it is a little less than its inches, as it is once it has been planed, so that nothing comes out too weak.
 */
export type Stock = { key: 'board' | 'batten' | 'post'; inches: readonly [number, number]; thick: number; wide: number };
export const WOOD = {
  board: { key: 'board', inches: [1, 10], thick: 0.02, wide: 0.24 },
  batten: { key: 'batten', inches: [1, 3], thick: 0.02, wide: 0.07 },
  post: { key: 'post', inches: [2, 4], thick: 0.045, wide: 0.095 },
} as const satisfies Record<string, Stock>;

export const VARA = 0.836;
export const LENGTHS: readonly number[] = [3, 4, 5, 6];
/** What a saw eats at each cut. */
const SAW = 0.004;
const FEET_IN_VARA = 2.75;
const INCHES_IN_FOOT = 12;

/** One board from the yard and what is cut from it. */
export type Plank = { stock: Stock; varas: number; cuts: Array<{ letter: string; long: number }>; left: number };
type Wanted = { letter: string; stock: Stock; long: number; many: number };

const room = (plank: Plank) => plank.varas * VARA - plank.cuts.reduce((sum, { long }) => sum + long + SAW, 0);

/** The longest first, each on the first board where it still fits: near the best there is, and easy to follow with a pencil. */
function laid(stock: Stock, pieces: ReadonlyArray<{ letter: string; long: number }>, varas: number): Plank[] {
  return [...pieces].sort((a, b) => b.long - a.long).reduce<Plank[]>((planks, piece) => {
    const place = planks.find((plank) => room(plank) >= piece.long);
    if (!place) return [...planks, { stock, varas, cuts: [piece], left: 0 }];
    return planks.map((plank) => (plank === place ? { ...plank, cuts: [...plank.cuts, piece] } : plank));
  }, []);
}
/** Each board as short as what is cut from it allows. */
const trimmed = (plank: Plank): Plank => {
  const varas = LENGTHS.find((length) => room({ ...plank, varas: length }) >= -SAW) ?? plank.varas;
  return { ...plank, varas, left: Math.max(0, room({ ...plank, varas })) };
};
const wood = (planks: readonly Plank[]): number => planks.reduce((sum, { varas }) => sum + varas, 0);

/** Which boards to buy: every length is tried, and the one that wastes least wins. */
export function planksFor(cuts: readonly Wanted[]): Plank[] {
  return Object.values(WOOD).flatMap((stock) => {
    const pieces = cuts.filter((cut) => cut.stock.key === stock.key).flatMap(({ letter, long, many }) => Array.from({ length: many }, () => ({ letter, long })));
    if (pieces.length === 0) return [];
    const longest = Math.max(...pieces.map(({ long }) => long));
    return LENGTHS.filter((varas) => varas * VARA >= longest).map((varas) => laid(stock, pieces, varas).map(trimmed)).reduce((best, next) => (wood(next) < wood(best) ? next : best));
  });
}

/** "2 tablas de 4 varas": the same boards said once. */
export type Bought = { stock: Stock; varas: number; many: number };
export function shopping(planks: readonly Plank[]): Bought[] {
  return planks.reduce<Bought[]>((list, { stock, varas }) => {
    const same = list.find((item) => item.stock.key === stock.key && item.varas === varas);
    return same ? list.map((item) => (item === same ? { ...item, many: item.many + 1 } : item)) : [...list, { stock, varas, many: 1 }];
  }, []);
}

/** The measure wood is sold by: inches of thickness, times inches of width, times varas. */
export const inchesOf = (planks: readonly Plank[]): number => planks.reduce((sum, { stock: { inches: [thick, wide] }, varas }) => sum + thick * wide * varas, 0);
/** The same wood in board feet, for where it is sold so. */
export const feetOf = (inches: number): number => (inches * FEET_IN_VARA) / INCHES_IN_FOOT;
