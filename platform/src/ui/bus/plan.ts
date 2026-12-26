import { BUS_RULES as R } from '@/config/business-rules';
import { meters, type Line, type Network, type Point } from './network';

/**
 * Which bus takes somebody from one place to another (docs/BUS.md): the ones that go without changing, and with one change when none does or
 * when it is much shorter. What it says in minutes is an estimate, and the page says so: in Managua nobody knows when the next one comes.
 */
export type Ride = { line: number; on: number; off: number; minutes: number; /** Others that go from the same stop, or from very near, and leave them as well: whichever comes first. */ also: Array<{ line: number; on: number; off: number }> };
export type Trip = { minutes: number; walks: Array<{ metres: number; minutes: number; from: Point; to: Point }>; rides: Ride[] };

const walkMinutes = (metres: number): number => (metres * R.detour) / R.walkPerMinute;
/** Minutes on the bus: the part of the road, of what the whole road takes. */
export const rideMinutes = (line: Line, on: number, off: number): number => ((line.far[off]! - line.far[on]!) / line.long) * line.min;

const CELL = 250;
/** The stops that are near each other, once for each network. */
const near = new WeakMap<Network, Array<Array<readonly [stop: number, metres: number]>>>();
function neighbours(network: Network) {
  const kept = near.get(network);
  if (kept) return kept;
  const cells = new Map<string, number[]>();
  const cell = ([lat, lon]: Point) => [Math.floor(lat / CELL), Math.floor(lon / CELL)] as const;
  for (const { id, at } of network.stops) { const key = cell(at).join(); cells.set(key, [...(cells.get(key) ?? []), id]); }
  const found = network.stops.map(({ at }) => {
    const [a, b] = cell(at); const list: Array<readonly [number, number]> = [];
    for (let i = a - 1; i <= a + 1; i += 1) for (let j = b - 1; j <= b + 1; j += 1) for (const id of cells.get(`${i},${j}`) ?? []) { const far = meters(at, network.stops[id]!.at); if (far <= R.changeWalk) list.push([id, far]); }
    return list;
  });
  near.set(network, found);
  return found;
}

type Leg = { cost: number; on: number; off: number };
/** The best ride of each line: what it costs to be at each of its stops, and from where. */
function best(line: Line, board: (nth: number) => number, leave: (nth: number) => number): Leg | null {
  let [held, on, found] = [Infinity, -1, null as Leg | null];
  for (let nth = 0; nth < line.stops.length; nth += 1) {
    const arrives = held + rideMinutes(line, 0, nth);
    const cost = arrives + leave(nth);
    if (on >= 0 && cost < (found?.cost ?? Infinity)) found = { cost, on, off: nth };
    const here = board(nth) - rideMinutes(line, 0, nth);
    if (here < held) [held, on] = [here, nth];
  }
  return found && found.cost < Infinity ? found : null;
}

export function plan(network: Network, from: Point, to: Point): Trip[] {
  // As near as possible first; if no bus passes there, further.
  for (const reach of R.reach) {
    const [starts, ends] = [new Map<number, number>(), new Map<number, number>()];
    for (const { id, at } of network.stops) { const [a, b] = [meters(from, at), meters(at, to)]; if (a <= reach) starts.set(id, a); if (b <= reach) ends.set(id, b); }
    const trips = starts.size && ends.size ? look(network, from, to, starts, ends) : [];
    if (trips.length) return trips;
  }
  return [];
}

function look(network: Network, from: Point, to: Point, starts: ReadonlyMap<number, number>, ends: ReadonlyMap<number, number>): Trip[] {
  const at = (stop: number) => network.stops[stop]!.at;
  const walk = (a: Point, b: Point) => { const metres = Math.round(meters(a, b)); return { metres, minutes: walkMinutes(metres), from: a, to: b }; };
  const board = (line: Line) => (nth: number) => { const metres = starts.get(line.stops[nth]!); return metres === undefined ? Infinity : walkMinutes(metres) + R.waitMinutes; };
  const leave = (line: Line) => (nth: number) => { const metres = ends.get(line.stops[nth]!); return metres === undefined ? Infinity : walkMinutes(metres); };
  const trip = (cost: number, rides: Ride[]): Trip => {
    const points: Point[] = [from, ...rides.flatMap(({ line, on, off }) => [at(network.lines[line]!.stops[on]!), at(network.lines[line]!.stops[off]!)]), to];
    return { minutes: Math.round(cost), rides, walks: Array.from({ length: rides.length + 1 }, (_, i) => walk(points[i * 2]!, points[i * 2 + 1]!)) };
  };

  // Without changing --------------------------------------------------------------
  const direct = network.lines.flatMap((line) => { const leg = best(line, board(line), leave(line)); return leg ? [{ line: line.id, ...leg }] : []; }).sort((a, b) => a.cost - b.cost);
  const used = new Set<number>(); const trips: Trip[] = [];
  for (const one of direct) {
    if (used.has(one.line) || trips.length === R.options || one.cost > direct[0]!.cost + R.worseMinutes) continue;
    const { stops } = network.lines[one.line]!;
    const also = direct.filter((other) => other.line !== one.line && !used.has(other.line) && other.cost <= one.cost + R.sameMinutes && meters(at(stops[one.on]!), at(network.lines[other.line]!.stops[other.on]!)) <= R.sameStop && meters(at(stops[one.off]!), at(network.lines[other.line]!.stops[other.off]!)) <= R.changeWalk);
    for (const { line } of [one, ...also]) used.add(line);
    trips.push(trip(one.cost, [{ line: one.line, on: one.on, off: one.off, minutes: Math.round(rideMinutes(network.lines[one.line]!, one.on, one.off)), also: also.map(({ line, on, off }) => ({ line, on, off })) }]));
  }

  // With one change ---------------------------------------------------------------
  type There = { cost: number; line: number; on: number; off: number };
  const there: Array<There | undefined> = [];
  for (const line of network.lines) {
    let [held, on] = [Infinity, -1];
    const start = board(line);
    line.stops.forEach((stop, nth) => {
      const cost = held + rideMinutes(line, 0, nth);
      if (on >= 0 && cost < (there[stop]?.cost ?? Infinity)) there[stop] = { cost, line: line.id, on, off: nth };
      const here = start(nth) - rideMinutes(line, 0, nth);
      if (here < held) [held, on] = [here, nth];
    });
  }
  const beside = neighbours(network);
  let change: { cost: number; first: There; line: number; on: number; off: number } | null = null;
  for (const line of network.lines) {
    const came: Array<There | undefined> = [];
    const leg = best(line, (nth) => {
      let least = Infinity;
      for (const [stop, metres] of beside[line.stops[nth]!]!) {
        const first = there[stop];
        if (!first || network.lines[first.line]!.ref === line.ref) continue;
        const cost = first.cost + walkMinutes(metres) + R.waitMinutes + R.changeMinutes;
        if (cost < least) { least = cost; came[nth] = first; }
      }
      return least;
    }, leave(line));
    if (leg && came[leg.on] && leg.cost < (change?.cost ?? Infinity)) change = { cost: leg.cost, first: came[leg.on]!, line: line.id, on: leg.on, off: leg.off };
  }
  if (change && (!trips.length || change.cost < trips[0]!.minutes - R.worthChanging)) {
    const { first } = change;
    const ride = (line: number, on: number, off: number): Ride => ({ line, on, off, minutes: Math.round(rideMinutes(network.lines[line]!, on, off)), also: [] });
    trips.push(trip(change.cost, [ride(first.line, first.on, first.off), ride(change.line, change.on, change.off)]));
  }
  return trips.sort((a, b) => a.minutes - b.minutes).slice(0, R.options);
}
/** So near that the bus is not worth it. */
export const onFoot = (from: Point, to: Point): number | null => { const metres = meters(from, to); return metres <= R.onFoot ? Math.max(1, Math.round(walkMinutes(metres))) : null; };
