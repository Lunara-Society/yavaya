import { CUT_RULES } from '@/config/cuts';

/**
 * How to cut it (docs/CUTS.md). It runs on the telephone of whoever asks, and in Roxi's answers. Everything is whole numbers
 * (config/cuts.ts), so "8 pieces of 0.75 from 6 metres" is not lost to a rounding.
 *
 * First it fills each bar as well as it can; then it tries other orders; and then, when it is not yet as few as it could be, it goes
 * through every way that matters. It says that fewer will not do only when that has been proved.
 */
export type Piece = { length: number; count: number };
/** Bars that are cut alike: `pieces` one after the other, the longest first, and what is left. */
export type Cut = { times: number; pieces: readonly number[]; left: number };
export type Plan = {
  bars: number;
  cuts: readonly Cut[];
  /** It is proved that fewer bars are not enough. */
  surely: boolean;
  /** How many it takes to cut each length out of bars of its own, as is often done. */
  apart: number;
  longestLeft: number;
};

type Kind = { size: number; count: number };
/** A number between 0 and 1, the same ones each time: whoever asks twice is told the same. */
function dice(seed: number): () => number {
  let state = seed;
  return () => { state = (state * 1_103_515_245 + 12_345) % 2_147_483_648; return state / 2_147_483_648; };
}

/** Of what remains, what fills `room` best: how many of each. The first kind that remains always goes in. */
function fill(kinds: readonly Kind[], left: readonly number[], room: number, steps: { left: number }): number[] {
  const first = left.findIndex((count) => count > 0);
  const best = { used: -1, take: kinds.map(() => 0) };
  const take = kinds.map(() => 0);
  const go = (at: number, used: number): boolean => {
    if (used > best.used) { best.used = used; best.take = [...take]; }
    if (used === room || at === kinds.length || steps.left <= 0) return used === room;
    steps.left -= 1;
    const { size } = kinds[at]!;
    const already = at === first ? 1 : 0;
    for (let many = Math.min(left[at]! - already, Math.floor((room - used) / size)); many >= 0; many -= 1) {
      take[at] = many + already;
      if (go(at + 1, used + many * size)) return true;
    }
    take[at] = already;
    return false;
  };
  take[first] = 1;
  go(first, kinds[first]!.size);
  return best.take;
}

/** Bars filled one after the other, in the order of `kinds`. */
function inTurn(kinds: readonly Kind[], room: number, how: (left: readonly number[]) => number[]): number[][] {
  const left = kinds.map(({ count }) => count);
  const bars: number[][] = [];
  while (left.some((count) => count > 0)) {
    const take = how(left);
    take.forEach((many, i) => { left[i]! -= many; });
    bars.push(take);
  }
  return bars;
}

/** Fewer than this is impossible: by how much there is in all, and by the pieces that cannot share a bar. */
function atLeast(kinds: readonly Kind[], room: number): number {
  const total = kinds.reduce((sum, { size, count }) => sum + size * count, 0);
  let least = Math.ceil(total / room);
  for (const { size: small } of [{ size: 0 }, ...kinds]) {
    if (small * 2 > room) continue;
    let [alone, half, inHalf, few] = [0, 0, 0, 0];
    for (const { size, count } of kinds) {
      if (size > room - small) alone += count;
      else if (size * 2 > room) { half += count; inHalf += count * size; }
      else if (size >= small) few += count * size;
    }
    least = Math.max(least, alone + half + Math.max(0, Math.ceil((few - (half * room - inHalf)) / room)));
  }
  return least;
}

/** Whether it can be done with this many bars: every way that matters, or `null` when there were too many to go through. */
function within(kinds: readonly Kind[], room: number, bars: number): number[][] | false | null {
  const steps = { left: CUT_RULES.steps as number };
  const left = kinds.map(({ count }) => count);
  const spare = bars * room - kinds.reduce((sum, { size, count }) => sum + size * count, 0);
  if (spare < 0) return false;
  const done: number[][] = [];
  const go = (lost: number): boolean => {
    const first = left.findIndex((count) => count > 0);
    if (first < 0) return true;
    if (done.length === bars || steps.left <= 0) return false;
    // The longest that remains goes in some bar: it goes in this one. What else, in every way that leaves no room for another.
    const take = kinds.map(() => 0);
    const pick = (at: number, used: number): boolean => {
      steps.left -= 1;
      if (steps.left <= 0) return false;
      if (at === kinds.length) {
        const free = room - used;
        if (lost + free > spare || kinds.some(({ size }, i) => size <= free && left[i]! - take[i]! > 0)) return false;
        take.forEach((many, i) => { left[i]! -= many; });
        done.push([...take]);
        if (go(lost + free)) return true;
        done.pop();
        take.forEach((many, i) => { left[i]! += many; });
        return false;
      }
      const already = at === first ? 1 : 0;
      const { size } = kinds[at]!;
      for (let many = Math.min(left[at]! - already, Math.floor((room - used) / size)); many >= 0; many -= 1) {
        take[at] = many + already;
        if (pick(at + 1, used + many * size)) return true;
      }
      take[at] = already;
      return false;
    };
    take[first] = 1;
    return pick(first, kinds[first]!.size);
  };
  if (go(0)) return done;
  return steps.left <= 0 ? null : false;
}

/** `null` when some piece is longer than the bar, or there is nothing to cut. */
export function planCuts(bar: number, blade: number, wanted: readonly Piece[]): Plan | null {
  const counted = new Map<number, number>();
  for (const { length, count } of wanted) if (length > 0 && count > 0) counted.set(length, (counted.get(length) ?? 0) + count);
  if (!counted.size || Math.max(...counted.keys()) > bar) return null;
  // Each piece takes its cut with it, and the last one may need none: that is a bar with room for one more cut.
  const room = bar + blade;
  const kinds: Kind[] = [...counted].sort(([a], [b]) => b - a).map(([length, count]) => ({ size: length + blade, count }));
  const least = atLeast(kinds, room);

  /** With as many bars, the better one leaves one long piece that is still good for something, and not many short ones. */
  const worth = (bars: readonly number[][]): number => bars.reduce((sum, take) => sum + (room - take.reduce((used, many, i) => used + many * kinds[i]!.size, 0)) ** 2, 0);
  let best = inTurn(kinds, room, (left) => fill(kinds, left, room, { left: 4_000 }));
  const better = (other: number[][]) => { if (other.length < best.length || (other.length === best.length && worth(other) > worth(best))) best = other; };
  // The simplest way: of the longest, as many as go in, and so on.
  better(inTurn(kinds, room, (left) => { let free = room; return kinds.map(({ size }, i) => { const many = Math.min(left[i]!, Math.floor(free / size)); free -= many * size; return many; }); }));
  const random = dice(7);
  for (let i = 0; i < CUT_RULES.tries && best.length > least; i += 1) {
    // Now and then a kind is held back, and what is left of a bar goes to others.
    better(inTurn(kinds, room, (left) => {
      let free = room;
      const first = left.findIndex((count) => count > 0);
      return kinds.map(({ size }, k) => {
        const most = Math.min(left[k]!, Math.floor(free / size));
        const many = k === first ? Math.max(1, Math.round(most * (0.4 + 0.6 * random()))) : random() < 0.75 ? most : Math.floor(most * random());
        free -= many * size;
        return many;
      });
    }));
  }
  let surely = best.length === least;
  while (!surely) {
    const fewer = within(kinds, room, best.length - 1);
    if (fewer === null) break;
    if (fewer === false) surely = true;
    else { best = fewer; surely = best.length === least; }
  }

  const alike = new Map<string, Cut>();
  for (const take of best) {
    const pieces = take.flatMap((many, i) => Array.from({ length: many }, () => kinds[i]!.size - blade));
    const used = pieces.reduce((sum, length) => sum + length, 0);
    const left = Math.max(0, bar - used - blade * pieces.length);
    const key = pieces.join();
    const known = alike.get(key);
    alike.set(key, known ? { ...known, times: known.times + 1 } : { times: 1, pieces, left });
  }
  // The ones that are cut the most first, and the one with the most left at the end.
  const cuts = [...alike.values()].sort((a, b) => b.times - a.times || a.left - b.left);
  const apart = [...counted].reduce((sum, [length, count]) => sum + Math.ceil(count / outOfOne(bar, blade, length)), 0);
  return { bars: best.length, cuts, surely, apart, longestLeft: Math.max(...cuts.map(({ left }) => left)) };
}
/** How many of one length come out of one bar. */
export const outOfOne = (bar: number, blade: number, length: number): number => (length > 0 ? Math.floor((bar + blade) / (length + blade)) : 0);
