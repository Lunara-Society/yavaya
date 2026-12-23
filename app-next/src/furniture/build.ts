/**
 * "Hacé tu mueble": from the measures somebody dials to every board of a bench, a table or a shelf, where it goes and in which
 * step. Metres; x is along the piece, y is up, z is towards who looks. Boards are never sawn along: they are used as wide as they
 * are sold, so that a hand saw is enough. The wood itself is in lumber.ts, and what it carries in strength.ts.
 */
import { WOOD, type Stock } from './lumber.ts';

export type Kind = 'bench' | 'table' | 'shelf';
/** Centimetres, as people say them. `boards` is how many boards wide the top is; `levels` how many shelves. */
export type Measures = { long: number; high: number; boards: number; levels: number; middle: boolean };
export type Role = 'leg' | 'tie' | 'beam' | 'cross' | 'low' | 'top' | 'side' | 'rest' | 'level' | 'wall' | 'back' | 'slant';
export type Point = readonly [number, number, number];
export type Piece = {
  role: Role;
  stock: Stock;
  /** Along its grain. */
  long: number;
  at: Point;
  /** Where its length and its width lie; its thickness is what is left. */
  grain: 'x' | 'y' | 'z';
  wide: 'x' | 'y' | 'z';
  /** Turned around z, for the one that goes slanted. */
  lean?: number;
  /** The step in which it is put, and where it comes from. */
  step: number;
  from: Point;
  /** Screws that hold it, and how long they are in inches. */
  screws: { many: number; inches: number };
};

const CM = 100;
/** Between two boards of a top: it lets the wood swell. */
const GAP = 0.004;
/** From the end of a top to its legs. */
const INSET = 0.1;
/** Of what ties the legs together, over the floor. */
const LOW = 0.12;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const { board, batten, post } = WOOD;

/** How deep it is, from how many boards it has. */
export const deepOf = (kind: Kind, boards: number): number => (kind === 'shelf' ? board.wide : boards * board.wide + (boards - 1) * GAP);

/** What the legs stand at, along the piece. */
export function legsAt(long: number, middle: boolean): number[] {
  const end = long / 2 - INSET;
  return middle ? [-end, 0, end] : [-end, end];
}

/** No board of a top goes further than this without something under it. */
const REST_EVERY = 0.4;
/** From the middle of a leg to the first cross-piece: past the leg, so that a screw can get in through the beam. */
const PAST_LEG = post.wide / 2 + batten.thick / 2 + 0.02;
/** Where the cross-pieces under a top go: between each two pairs of legs, never more than that apart. */
export function crossesAt(legs: readonly number[]): number[] {
  return legs.slice(1).flatMap((end, i) => {
    const [from, to] = [legs[i]! + PAST_LEG, end - PAST_LEG];
    const spaces = Math.max(1, Math.ceil((to - from) / REST_EVERY));
    return range(spaces + 1).map((n) => from + ((to - from) * n) / spaces);
  });
}

/** A bench or a table: frames of two legs, two beams between them, cross-pieces from one beam to the other, and boards on top. */
function onLegs({ long, high, boards, middle }: { long: number; high: number; boards: number; middle: boolean }): Piece[] {
  const deep = deepOf('bench', boards);
  const under = high - board.thick;
  const legZ = deep / 2 - post.thick / 2;
  const beamZ = legZ - post.thick;
  const legs = legsAt(long, middle);
  const beamLong = long - 2 * INSET + post.wide;
  const frames = legs.flatMap((x): Piece[] => [
    ...[-1, 1].map((side): Piece => ({ role: 'leg', stock: post, long: under, at: [x, under / 2, side * legZ], grain: 'y', wide: 'x', step: 1, from: [0, 0, side * 0.34], screws: { many: 0, inches: 0 } })),
    { role: 'tie', stock: batten, long: deep, at: [x + Math.sign(x || 1) * (post.wide / 2 + batten.thick / 2), LOW, 0], grain: 'z', wide: 'y', step: 1, from: [Math.sign(x || 1) * 0.3, 0, 0], screws: { many: 4, inches: 2 } },
  ]);
  const beams = [-1, 1].map((side): Piece => ({ role: 'beam', stock: post, long: beamLong, at: [0, under - post.wide / 2, side * beamZ], grain: 'x', wide: 'y', step: 2, from: [0, 0.3, -side * 0.02], screws: { many: legs.length * 2, inches: 3 } }));
  const inside = 2 * beamZ - post.thick;
  const crosses = crossesAt(legs).map((x): Piece => ({ role: 'cross', stock: batten, long: inside, at: [x, under - batten.wide / 2, 0], grain: 'z', wide: 'y', step: 3, from: [0, 0.2, 0], screws: { many: 4, inches: 3 } }));
  const low: Piece = { role: 'low', stock: batten, long: beamLong + 2 * batten.thick, at: [0, LOW + batten.wide / 2 + batten.thick / 2, 0], grain: 'x', wide: 'z', step: 4, from: [0, 0.1, 0], screws: { many: legs.length * 2, inches: 2 } };
  const tops = range(boards).map((i): Piece => ({ role: 'top', stock: board, long, at: [0, high - board.thick / 2, -deep / 2 + board.wide / 2 + i * (board.wide + GAP)], grain: 'x', wide: 'z', step: 5, from: [0, 0.46 + i * 0.03, (i - (boards - 1) / 2) * 0.08], screws: { many: crosses.length * 2, inches: 2 } }));
  return [...frames, ...beams, ...crosses, low, ...tops];
}

/** A shelf: two sides, a batten under every end, the shelves on them, and at the back what keeps it square. */
function onSides({ long, high, levels, middle }: { long: number; high: number; levels: number; middle: boolean }): Piece[] {
  const inside = long - 2 * board.thick;
  const heights = levelsAt(high, levels);
  const sides = [-1, 1].map((side): Piece => ({ role: 'side', stock: board, long: high, at: [side * (long / 2 - board.thick / 2), high / 2, 0], grain: 'y', wide: 'z', step: 1, from: [side * 0.34, 0, 0], screws: { many: 0, inches: 0 } }));
  const rests = heights.flatMap((y) => [-1, 1].map((side): Piece => ({ role: 'rest', stock: batten, long: board.wide - batten.thick, at: [side * (inside / 2 - batten.thick / 2), y - board.thick - batten.wide / 2, batten.thick / 2], grain: 'z', wide: 'y', step: 1, from: [side * 0.16, 0, 0], screws: { many: 3, inches: 1.5 } })));
  const shelves = heights.map((y): Piece => ({ role: 'level', stock: board, long: inside, at: [0, y - board.thick / 2, 0], grain: 'x', wide: 'z', step: 2, from: [0, 0, 0.46], screws: { many: 4, inches: 1.5 } }));
  const walls = middle ? heights.slice(1).map((y, i): Piece => { const tall = y - board.thick - heights[i]!; return { role: 'wall', stock: board, long: tall, at: [0, heights[i]! + tall / 2, 0], grain: 'y', wide: 'z', step: 3, from: [0, 0, 0.4], screws: { many: 4, inches: 1.5 } }; }) : [];
  const behind = -board.wide / 2 - batten.thick / 2;
  const backs = [heights[0]! - board.thick - batten.wide / 2, high - batten.wide / 2].map((y): Piece => ({ role: 'back', stock: batten, long, at: [0, y, behind], grain: 'x', wide: 'y', step: 4, from: [0, 0, -0.34], screws: { many: 4, inches: 1.5 } }));
  const [low, top] = [backs[0]!.at[1] + batten.wide / 2, backs[1]!.at[1] - batten.wide / 2];
  // Cut a little short, so that its corners stay behind the piece.
  const across = Math.hypot(inside, top - low) - batten.wide;
  const slant: Piece = { role: 'slant', stock: batten, long: across, at: [0, (low + top) / 2, behind], grain: 'x', wide: 'y', lean: Math.atan2(top - low, inside), step: 4, from: [0, 0, -0.5], screws: { many: levels + 2, inches: 1.5 } };
  return [...sides, ...rests, ...shelves, ...walls, ...backs, slant];
}

/** The first shelf is off the floor, where the water runs when it is mopped, and the last one closes it. */
const FIRST = 0.1;
export function levelsAt(high: number, levels: number): number[] {
  const last = high - batten.wide - GAP;
  return range(levels).map((i) => FIRST + board.thick + ((last - FIRST - board.thick) * i) / (levels - 1));
}

export function build(kind: Kind, { long, high, boards, levels, middle }: Measures): Piece[] {
  const metres = { long: long / CM, high: high / CM, boards, levels, middle };
  return kind === 'shelf' ? onSides(metres) : onLegs(metres);
}

/** A cut, as it is said to who saws: how many, of what, how long, and the letter that is written on each one. */
export type Cut = { letter: string; role: Role; stock: Stock; long: number; many: number };
const LETTERS = 'ABCDEFGHIJKLMN';
const MILLIMETRES = 1000;
export function cutsOf(pieces: readonly Piece[]): Cut[] {
  const grouped = pieces.reduce((all, { role, stock, long }) => {
    const key = `${role}:${stock.key}:${Math.round(long * MILLIMETRES)}`;
    const before = all.get(key);
    return all.set(key, before ? { ...before, many: before.many + 1 } : { letter: '', role, stock, long, many: 1 });
  }, new Map<string, Cut>());
  return [...grouped.values()].map((cut, i) => ({ ...cut, letter: LETTERS[i]! }));
}
export const letterOf = (cuts: readonly Cut[], { role, long }: Piece): string => cuts.find((cut) => cut.role === role && Math.abs(cut.long - long) < 1 / MILLIMETRES)?.letter ?? '';
