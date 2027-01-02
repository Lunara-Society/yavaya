import { pointAt, type Thing } from './engine';
import { CAMERA, PICTURE } from './places';
import { lifeAt, type Life } from './hour';
import { CORNERS, NAMED, NAMES, WALKS, WAYS } from './streets';
import { WINDOWS } from './windows';

/**
 * Who goes about the city at night (docs/LOOK.md, "Life"): cars, taxis, pickups, mototaxis, motorbikes, the yellow buses, the
 * carriages of Granada, boats on the lake, food stalls that smoke, and people on foot. They go along the real streets at the speed
 * that each of them has, turn where streets cross, and the houses hide them. And in the houses somebody puts a light out, and after
 * a while lights it again.
 *
 * They are drawings (tools/ciudad/gente.py). None of them is somebody, none stands for a sale or a trip, and nothing counts them.
 */
export const SHEET = { width: 1024, height: 512, /** Points of the sheet in one metre, and how much of a cell is under the feet of what stands in it. */ metre: 10, under: 0.24 } as const;
type Kind = 'car' | 'taxi' | 'pickup' | 'mototaxi' | 'moto' | 'bus' | 'coach' | 'boat' | 'stall' | 'man' | 'woman' | 'child';
/** Where each one is on the sheet: left, top, width, height, how many turns from going away to coming, and the moments of its step. */
export const CELLS: Readonly<Record<Kind, readonly [number, number, number, number, number, number]>> = {
  bus: [0, 0, 112, 76, 9, 1], coach: [0, 76, 76, 52, 9, 1], boat: [0, 128, 84, 48, 9, 1], stall: [756, 128, 44, 48, 1, 1], car: [0, 176, 64, 44, 9, 1], taxi: [0, 220, 64, 44, 9, 1], pickup: [0, 264, 64, 44, 9, 1],
  mototaxi: [576, 264, 48, 44, 9, 1], moto: [0, 308, 40, 40, 9, 1], man: [360, 308, 16, 26, 5, 4], woman: [680, 308, 16, 26, 5, 4], child: [0, 348, 16, 26, 5, 4],
};
/** Metres a second, half of its length, how strong its lamps are, and how often one of them is met. */
const DRIVE: Readonly<Partial<Record<Kind, readonly [speed: number, half: number, lamps: number, often: number]>>> = {
  car: [8, 2.1, 1, 5], taxi: [8.5, 2.1, 1, 4], pickup: [7.5, 2.5, 1, 3], mototaxi: [5.5, 1.1, 0.7, 4], moto: [9, 0.8, 0.75, 4], bus: [6.5, 4.9, 1.25, 2], coach: [2.3, 2.6, 0.3, 2],
};
const ON_FOOT = ['man', 'woman', 'man', 'woman', 'child'] as const;
type Way = readonly [from: number, to: number];
type Mover = { kind: Kind; way: Way; gone: number; speed: number; side: number; clock: number; /** Where it looks, in radians. */ turn: number; foot: boolean; /** Which of all of them it is, from 0 to 1: the last ones only go out when there are many. */ rank: number };

const corner = (i: number): readonly [number, number] => [CORNERS[i * 2]!, CORNERS[i * 2 + 1]!];
const pairs = (flat: readonly number[]): Way[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2]!, flat[i * 2 + 1]!] as const);
const long = ([a, b]: Way): number => { const [p, q] = [corner(a), corner(b)]; return Math.hypot(q[0] - p[0], q[1] - p[1]); };
const facing = ([a, b]: Way): number => { const [p, q] = [corner(a), corner(b)]; return Math.atan2(q[1] - p[1], q[0] - p[0]); };
const TAU = Math.PI * 2;
/** The short way round from one direction to another. */
const between = (from: number, to: number): number => ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

/** Which streets leave each corner. */
function leaving(ways: readonly Way[]): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const [a, b] of ways) { out.set(a, [...(out.get(a) ?? []), b]); out.set(b, [...(out.get(b) ?? []), a]); }
  return out;
}

/** A street with its name, and its pieces: the middle of each, half of it as a step, and how far it is from where it was touched. */
export type Street = { name: string; pieces: { at: readonly [number, number, number]; along: readonly [number, number]; away: number }[] };
/** The street that passes at so many metres or less from a point, if the map knows its name (streets.ts). */
export function streetAt(x: number, y: number, metres: number): Street | null {
  const pieces = pairs([...WAYS, ...WALKS]).map((way, i) => {
    const [[ax, ay], [bx, by]] = [corner(way[0]), corner(way[1])];
    const [dx, dy] = [bx - ax, by - ay];
    const k = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return { name: NAMED[i]!, off: Math.hypot(x - ax - dx * k, y - ay - dy * k), at: [(ax + bx) / 2, (ay + by) / 2, 0.2] as const, along: [dx / 2, dy / 2] as const };
  });
  const nearest = pieces.filter(({ name, off }) => name >= 0 && off <= metres).sort((a, b) => a.off - b.off)[0];
  if (!nearest) return null;
  return { name: NAMES[nearest.name]!, pieces: pieces.filter(({ name }) => name === nearest.name).map(({ at, along }) => ({ at, along, away: Math.max(0, Math.hypot(at[0] - x, at[1] - y) - Math.hypot(...along)) })) };
}

/** A piece of the way that a light runs: its middle, half of it as a step, and how far from the beginning it is. */
export type Step = { at: readonly [number, number, number]; along: readonly [number, number]; gone: number };
/** How long a piece is; how far from the last corner the light still goes on to the place itself; and how near two corners are for it to go from one to the other. */
const [PIECE, ASIDE, BESIDE] = [9, 70, 45] as const;
/**
 * The shortest way from one point to another along the real streets, in pieces of a few metres: what runs over it is a light, and
 * nobody is told that it is a way to walk. Empty when no street goes near the place: the lake and the fields have none here.
 */
export function wayTo(from: readonly [number, number], to: readonly [number, number]): Step[] {
  const all = [...new Set([...WAYS, ...WALKS])];
  // Where a street ends beside the path of a square, somebody on foot goes on, though the map does not join the two.
  const beside = all.flatMap((a) => all.filter((b) => b > a && long([a, b]) < BESIDE).map((b): Way => [a, b]));
  const next = leaving([...pairs([...WAYS, ...WALKS]), ...beside]);
  const off = (i: number, [x, y]: readonly [number, number]) => Math.hypot(corner(i)[0] - x, corner(i)[1] - y);
  const nearest = (point: readonly [number, number]) => [...next.keys()].reduce((best, i) => (off(i, point) < off(best, point) ? i : best));
  const [first, last] = [nearest(from), nearest(to)];
  if (off(last, to) > ASIDE * 2) return [];
  // From the nearest corner that is still open, over and over, until it is the last one.
  const [far, by, open] = [new Map([[first, 0]]), new Map<number, number>(), new Set([first])];
  for (let here = first; open.size && here !== last; ) {
    here = [...open].reduce((best, i) => (far.get(i)! < far.get(best)! ? i : best));
    open.delete(here);
    for (const there of next.get(here)!) { const gone = far.get(here)! + long([here, there]); if (gone < (far.get(there) ?? Infinity)) { far.set(there, gone); by.set(there, here); open.add(there); } }
  }
  if (!far.has(last)) return [];
  const corners: (readonly [number, number])[] = off(last, to) < ASIDE ? [to] : [];
  for (let i: number | undefined = last; i !== undefined; i = by.get(i)) corners.unshift(corner(i));
  const steps: Step[] = [];
  let gone = 0;
  for (const [i, b] of corners.slice(1).entries()) {
    const a = corners[i]!;
    const whole = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const many = Math.max(1, Math.round(whole / PIECE));
    for (let k = 0; k < many; k += 1) { const m = (k + 0.5) / many; steps.push({ at: [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, 0.3], along: [(b[0] - a[0]) / many / 2, (b[1] - a[1]) / many / 2], gone: gone + whole * m }); }
    gone += whole;
  }
  return steps;
}

/** Where the boats go, in the open water, and where the stalls stand: at the corners of the park, on La Calzada and before the market. */
const LAKE: readonly (readonly [number, number])[] = [[430, -140], [520, -300], [610, -470], [700, -640], [640, -830], [560, -930], [630, -1150], [720, -1330], [830, -1560], [900, -1300], [860, -1000], [800, -760], [690, -430], [540, -190]];
const STALLS: readonly (readonly [number, number])[] = [[-1, 72], [-66, -51], [-4, -41], [-61, 74], [-90, -302], [-112, -301], [-136, -303]];
const SMOKE = [0.2, 0.19, 0.17] as const;
/** Each window in metres, with the time that it takes to go round and where in it it begins. It is dark a sixth of that time, and the rest of the hours that it is dark it is because they have gone to sleep: `sleeps` says who goes first. */
const HOMES = Array.from({ length: WINDOWS.length / 5 }, (_, i) => { const [x, y, w, h, far] = WINDOWS.slice(i * 5, i * 5 + 5) as [number, number, number, number, number]; const metre = far / CAMERA.zoom / 1000; return { at: pointAt(x / 1000, y / 1000, far), wide: w * 2 * metre, tall: (h * 2 * metre) / PICTURE.ratio, round: 38 + ((i * 29) % 60), from: (i * 0.618) % 1, sleeps: (i * 0.7549) % 1 }; });
const DARK = 0.17;
const [WHITE, RED, LAMP] = [[1, 0.86, 0.6], [1, 0.13, 0.05], [1, 0.66, 0.3]] as const;

const FRONT = CAMERA.at;

/** What it looks like from here: which of its turns, and whether it is the other side of that one. */
export function look(kind: Kind, at: readonly [number, number], turn: number, step = 0): Pick<Thing, 'cell' | 'turned' | 'wide' | 'tall' | 'under'> & { /** From -1, it goes away, to 1, it comes. */ comes: number } {
  const [left, top, w, h, turns] = CELLS[kind];
  // Seen from where whoever looks is: 0 is straight away from them, and it grows to their right.
  const away = Math.atan2(at[1] - FRONT[1], at[0] - FRONT[0]);
  const round = between(turn, away);
  const which = Math.round((Math.abs(round) / Math.PI) * (turns - 1));
  const x = left + (step * turns + which) * w;
  return { cell: [x / SHEET.width, top / SHEET.height, (x + w) / SHEET.width, (top + h) / SHEET.height], turned: round < 0, wide: w / SHEET.metre, tall: h / SHEET.metre, under: SHEET.under, comes: -Math.cos(round) };
}

export class Traffic {
  private readonly streets = pairs(WAYS);
  private readonly walks = pairs(WALKS);
  private readonly next = leaving(this.streets);
  private readonly nextOnFoot = leaving(this.walks);
  private readonly movers: Mover[] = [];
  private readonly boats: { leg: number; gone: number; speed: number; turn: number; lake: readonly (readonly [number, number])[] }[] = [];
  private now = 0;
  /** How many of all of them are about, and which windows are lit: what the hour says (hour.ts). Until somebody says it, an evening. */
  life: Life = lifeAt(18);
  /** How much of the lamps is lit, and how light the day is (sky.ts): a car by day is seen whole, and has its lamps out. */
  lamps = 1;
  bright = 0;

  /** `cars` and `people`: how many of each. A telephone with little strength is given fewer. */
  constructor(cars: number, people: number, private readonly chance: () => number = Math.random) {
    const drivers = (Object.entries(DRIVE) as [Kind, readonly [number, number, number, number]][]).flatMap(([kind, [, , , often]]) => Array.from({ length: often }, () => kind));
    const pick = <T,>(from: readonly T[]): T => from[Math.floor(this.chance() * from.length)]!;
    /** By its length, so that they are as far apart on a long street as on a short one. */
    const one = (ways: readonly Way[]): Way => { let left = this.chance() * ways.reduce((sum, way) => sum + long(way), 0); const way = ways.find((each) => (left -= long(each)) <= 0) ?? ways[0]!; return this.chance() < 0.5 ? way : [way[1], way[0]]; };
    for (let i = 0; i < cars; i += 1) {
      const kind = pick(drivers); const way = one(this.streets);
      this.movers.push({ kind, way, gone: this.chance() * long(way), speed: DRIVE[kind]![0] * (0.8 + this.chance() * 0.4), side: 1.7, clock: 0, turn: facing(way), foot: false, rank: i / cars });
    }
    for (let i = 0; i < people; i += 1) {
      const way = one(this.walks);
      this.movers.push({ kind: pick(ON_FOOT), way, gone: this.chance() * long(way), speed: 0.9 + this.chance() * 0.5, side: (this.chance() - 0.5) * 5, clock: this.chance() * 9, turn: facing(way), foot: true, rank: i / people });
    }
    for (let i = 0; i < 5; i += 1) this.boats.push({ leg: Math.floor((i * LAKE.length) / 5), gone: 0, speed: 3.4 + this.chance() * 1.6, turn: 0, lake: i % 2 ? [...LAKE].reverse() : LAKE });
    this.go(0.01);
  }

  /** So many seconds go by. */
  go(seconds: number): void {
    this.now += seconds;
    for (const one of this.movers) {
      one.clock += seconds;
      one.gone += one.speed * seconds;
      for (let left = long(one.way); one.gone >= left; left = long(one.way)) {
        one.gone -= left;
        one.way = this.onward(one);
      }
      one.turn += between(one.turn, facing(one.way)) * Math.min(1, seconds * (one.foot ? 5 : 3.2));
    }
    for (const boat of this.boats) {
      const [from, to] = [boat.lake[boat.leg]!, boat.lake[(boat.leg + 1) % boat.lake.length]!];
      boat.gone += boat.speed * seconds;
      if (boat.gone >= Math.hypot(to[0] - from[0], to[1] - from[1])) { boat.gone = 0; boat.leg = (boat.leg + 1) % boat.lake.length; }
      boat.turn += between(boat.turn, Math.atan2(to[1] - from[1], to[0] - from[0])) * Math.min(1, seconds * 0.5);
    }
  }

  /** At a corner most go straight on, and nobody turns back unless the street ends there. */
  private onward({ way: [from, at], foot, way }: Mover): Way {
    const ways = (foot ? this.nextOnFoot : this.next).get(at) ?? [from];
    const free = ways.filter((to) => to !== from);
    if (!free.length) return [at, from];
    const ahead = facing(way);
    const weights = free.map((to) => Math.exp(Math.cos(between(ahead, facing([at, to]))) * (foot ? 0.8 : 2.2)));
    let left = this.chance() * weights.reduce((sum, one) => sum + one, 0);
    return [at, free[weights.findIndex((one) => (left -= one) <= 0)] ?? free[0]!];
  }

  private where({ way, gone, side, turn }: Mover): [number, number] {
    const [a, b] = [corner(way[0]), corner(way[1])];
    const k = Math.min(1, gone / (long(way) || 1));
    // Everybody keeps to the right of where they are going.
    return [a[0] + (b[0] - a[0]) * k + Math.sin(turn) * side, a[1] + (b[1] - a[1]) * k - Math.cos(turn) * side];
  }

  /**
   * Everything that there is to draw now: first what lies on the street, then what stands on it from far to near, and the lights
   * over them. `full`: with the drawings, and not only their lights. `awake`: how much of it there is yet at each place, from 0 to 1.
   */
  things(full = true, awake?: (x: number, y: number) => number): Thing[] {
    const [pools, standing, lights] = [[] as Thing[], [] as (Thing & { far: number })[], [] as Thing[]];
    /** With fewer about at this hour the last of them are not there, and nobody comes or goes at once. */
    let about = 1;
    const many = (of: number, rank: number) => Math.min(1, Math.max(0, (of * 1.08 - rank) * 14));
    const here = (thing: Thing): Thing | null => { const k = (awake ? awake(thing.at[0], thing.at[1]) : 1) * about; if (k >= 1) return thing; if (k <= 0.01) return null; const [r, g, b, a] = thing.tone; return { ...thing, tone: thing.cell ? [r, g, b, a * k] : [r * k, g * k, b * k, a] }; };
    const stand = (thing: Thing) => { const one = here(thing); if (one) standing.push({ ...one, far: Math.hypot(one.at[0] - FRONT[0], one.at[1] - FRONT[1]) }); };
    const lie = (thing: Thing) => { const one = here(thing); if (one) pools.push(one); };
    const shine = (thing: Thing) => { const one = here(thing); if (one) lights.push(one); };
    const own = 1 + this.bright * 1.05;
    const light = (at: readonly [number, number, number], size: number, [r, g, b]: readonly [number, number, number], strong: number) => { const power = strong * this.lamps; if (power > 0.02) shine({ at, wide: size, tall: size, under: 0.5, cell: null, tone: [r * power, g * power, b * power, 0] }); };
    for (const one of this.movers) {
      about = many(one.foot ? this.life.people : this.life.cars, one.rank);
      if (!about) continue;
      const [x, y] = this.where(one);
      const away = Math.hypot(x - FRONT[0], y - FRONT[1]);
      if (one.foot) {
        if (!full || away > 900) continue;
        const { comes: _, ...drawn } = look(one.kind, [x, y], one.turn, Math.floor(one.clock * 3.4 * (one.kind === 'child' ? 1.3 : 1)) % CELLS[one.kind][5]);
        stand({ at: [x, y, 0.2], ...drawn, tone: [1.2 * own, 1.1 * own, own, 1] });
        continue;
      }
      const [, half, lamps] = DRIVE[one.kind]!;
      const [dx, dy] = [Math.cos(one.turn), Math.sin(one.turn)];
      const { comes, ...drawn } = look(one.kind, [x, y], one.turn);
      if (full && away < 950) stand({ at: [x, y, 0.1], ...drawn, tone: [0.8 * own, 0.76 * own, 0.72 * own, 1] });
      // From far only its lamps are seen, and they are drawn larger than they are, as any lamp is at night.
      const size = Math.max(3.2, away * 0.0082) * (0.75 + lamps * 0.3);
      const ahead = [x + dx * half, y + dy * half, 0.8] as const;
      light(ahead, size * (1 + Math.max(0, comes) * 0.45), WHITE, lamps * (0.26 + Math.max(0, comes) ** 1.3 * 0.95));
      light([x - dx * half, y - dy * half, 0.85], size * 0.86, RED, lamps * Math.max(0, -comes) * 1.05);
      if (one.kind === 'bus') light([x, y, 2], 9, LAMP, 0.16);
      if (away < 1200 && this.lamps > 0.02) lie({ at: [x + dx * (half + 8.5), y + dy * (half + 8.5), 0.1], along: [dx * 10, dy * 10], wide: 8, tall: 1, under: 0.5, cell: null, tone: [WHITE[0] * 0.44 * lamps * this.lamps, WHITE[1] * 0.44 * lamps * this.lamps, WHITE[2] * 0.44 * lamps * this.lamps, 0] });
    }
    about = 1;
    for (const boat of this.boats) {
      const [from, to] = [boat.lake[boat.leg]!, boat.lake[(boat.leg + 1) % boat.lake.length]!];
      const k = boat.gone / (Math.hypot(to[0] - from[0], to[1] - from[1]) || 1);
      const at = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, -1.6 + Math.sin(this.now * 1.1 + boat.leg) * 0.12] as const;
      const away = Math.hypot(at[0] - FRONT[0], at[1] - FRONT[1]);
      const { comes: _, ...drawn } = look('boat', [at[0], at[1]], boat.turn);
      if (full) stand({ at, ...drawn, tone: [0.9 * own, 0.84 * own, 0.76 * own, 1] });
      light([at[0], at[1], 1.2], Math.max(6, away * 0.009), LAMP, 0.8);
      if (this.lamps > 0.02) lie({ at, wide: Math.max(3, away * 0.0042), tall: Math.max(16, away * 0.022), under: 1, cell: null, kind: 'streak', tone: [LAMP[0] * 0.5 * this.lamps, LAMP[1] * 0.5 * this.lamps, LAMP[2] * 0.5 * this.lamps, 0] });
    }
    if (full) for (const [i, [x, y]] of STALLS.entries()) {
      about = many(this.life.stalls, i / STALLS.length);
      const [left, top, w, h] = CELLS.stall;
      stand({ at: [x, y, 0.2], wide: w / SHEET.metre, tall: h / SHEET.metre, under: SHEET.under, cell: [left / SHEET.width, top / SHEET.height, (left + w) / SHEET.width, (top + h) / SHEET.height], tone: [0.95 * own, 0.9 * own, 0.84 * own, 1] });
      light([x, y, 1.6], 8.5, LAMP, 0.42 + 0.06 * Math.sin(this.now * 5.3 + i * 2) + 0.04 * Math.sin(this.now * 11.7 + i));
      shine({ at: [x, y, 1.6], wide: 6.5, tall: 15, under: 0, cell: null, kind: 'steam', tone: [SMOKE[0], SMOKE[1], SMOKE[2], i / STALLS.length] });
    }
    const asleep = (this.life.dark - DARK) / (1 - DARK);
    // By day a window is only glass: there is no light to put out.
    const dark = this.lamps < 0.05 ? [] : HOMES.flatMap(({ at, wide, tall, round, from, sleeps }): Thing[] => {
      const k = (this.now / round + from) % 1;
      const out = Math.min(1, Math.max((asleep - sleeps) * 60, k > DARK ? 0 : Math.min(k, DARK - k) * round * 9));
      return out <= 0.01 ? [] : [{ at, wide, tall, under: 0.5, cell: null, kind: 'shade', tone: [0, 0, 0, out * 0.94 * this.lamps] }];
    });
    return [...dark, ...pools, ...standing.sort((a, b) => b.far - a.far), ...lights];
  }
}
