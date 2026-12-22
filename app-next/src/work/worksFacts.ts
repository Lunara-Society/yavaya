/** What a room of blocks takes to build. The figures and where they come from: docs/hogar/MATERIALS-AND-MEASURES.md. */
export type Works = {
  wide: number; long: number; high: number;
  doors: number; windows: number;
  /** Centimetres of the block: 15 or 20. */
  block: 15 | 20;
  /** Centimetres of concrete floor; 0 leaves the floor as it is. */
  floor: number;
  coats: number;
  perGallon: number;
  /** Extra for what breaks, in percent. */
  waste: number;
  /** Kilos in a bag of cement. */
  bag: number;
};
export type Shopping = { wall: number; floor: number; blocks: number; bags: number; sand: number; gravel: number; paint: number };

export const START: Works = { wide: 4, long: 5, high: 2.6, doors: 1, windows: 2, block: 15, floor: 8, coats: 2, perGallon: 30, waste: 5, bag: 42.5 };

const DOOR = 0.9 * 2.1;
const WINDOW = 1.2 * 1;
const BLOCKS_PER_M2 = 12.5;
const MORTAR = { 15: { cement: 7.5, sand: 0.022 }, 20: { cement: 10, sand: 0.028 } } as const;
const CONCRETE = { cement: 350, sand: 0.56, gravel: 0.84 };
const SIDES = 2;

const up = (value: number, step: number) => Number((Math.ceil(value / step - 1e-9) * step).toFixed(2));

export function shopping(works: Works): Shopping {
  const wall = Math.max(0, 2 * (works.wide + works.long) * works.high - works.doors * DOOR - works.windows * WINDOW);
  const floor = works.wide * works.long;
  const concrete = (floor * works.floor) / 100;
  const extra = 1 + works.waste / 100;
  const mortar = MORTAR[works.block];
  return {
    wall: Number(wall.toFixed(1)),
    floor: Number(floor.toFixed(1)),
    blocks: Math.ceil(wall * BLOCKS_PER_M2 * extra),
    // Bags, sand and paint are bought whole: always enough, never a decimal nobody sells.
    bags: Math.ceil(((wall * mortar.cement + concrete * CONCRETE.cement) * extra) / works.bag),
    sand: up((wall * mortar.sand + concrete * CONCRETE.sand) * extra, 0.25),
    gravel: up(concrete * CONCRETE.gravel * extra, 0.25),
    paint: works.coats === 0 ? 0 : up((wall * SIDES * works.coats) / works.perGallon, 0.5),
  };
}

/** One wall, without doors or windows: its blocks, and the bags of cement to lay them. */
export function wallOf(area: number, { block, waste, bag }: Pick<Works, 'block' | 'waste' | 'bag'> = START): { blocks: number; bags: number } {
  const extra = 1 + waste / 100;
  return { blocks: Math.ceil(area * BLOCKS_PER_M2 * extra), bags: Math.ceil((area * MORTAR[block].cement * extra) / bag) };
}
