import { BUS_RULES as R } from '@/config/business-rules';
import type { busEs } from '@/i18n/dictionaries/bus';
import { hoursOn, kindOfDay, roadOf, stopName, type Line, type Network, type Point } from './network';
import { rideMinutes, type Ride, type Trip } from './plan';
import { blocks, heads, sayClock } from './say';

/** A trip, in words: for the page, for WhatsApp, for the voice and for Roxi (docs/BUS.md). */
export type BusWord = keyof typeof busEs extends infer K ? (K extends `bus.${infer Name}` ? Name : never) : never;
export type BusWords = Record<BusWord, string>;
export type Say = (key: BusWord, values?: Record<string, string | number>) => string;
/** The holes of a sentence. Matches "{stop}"; rejects "stop". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5C%7B%28%5Cw%2B%29%5C%7D */
const HOLES = /\{(\w+)\}/g;
export const saying = (words: BusWords): Say => (key, values = {}) => words[key].replace(HOLES, (hole, name: string) => String(values[name] ?? hole));

const joined = (parts: readonly string[], last: string): string => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')}${last}${parts.at(-1)}` : parts[0] ?? '');
/** "la 105, la 102 o la 168" */
export const sayRoutes = (say: Say, refs: readonly string[], last: 'or' | 'and' = 'or'): string => joined([...new Set(refs)].map((route) => say('the', { route })), say(last));
/** "2 cuadras al lago y una cuadra arriba"; nothing when it is right there. */
export const sayBlocks = (say: Say, from: Point, to: Point): string => joined(blocks(from, to).map(({ n, way }) => (n === 1 ? say(`block_one.${way}`) : say(`block.${way}`, { n }))), say('and'));
export const sayStops = (say: Say, n: number): string => (n === 1 ? say('stop_one') : say('stops', { n }));
export const refsOf = (network: Network, ride: Ride): string[] => [ride.line, ...ride.also.map(({ line }) => line)].map((id) => network.lines[id]!.ref);

/** What time it is in the city, and which kind of day. */
export type Clock = { minutes: number; day: 0 | 1 | 2 };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function clockOf(zone: string, now: Date): Clock {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(({ type, value }) => [type, value]));
  return { minutes: Number(parts.hour) * 60 + Number(parts.minute), day: kindOfDay(DAYS.indexOf(parts.weekday!)) };
}
export type Running = 'open' | 'soon' | 'late' | 'early' | 'none';
/** Whether it still passes by a stop: what is written on the map is when it leaves the first one. */
export function running(line: Line, on: number, { minutes, day }: Clock): Running {
  const hours = hoursOn(line, day);
  if (!hours) return 'none';
  const passes = rideMinutes(line, 0, on);
  if (minutes < hours[0]) return 'early';
  if (minutes > hours[1] + passes) return 'late';
  return minutes > hours[1] + passes - R.lastMinutes ? 'soon' : 'open';
}
export function sayHours(say: Say, line: Line, on: number, clock: Clock): { state: Running; text: string } {
  const state = running(line, on, clock);
  const hours = hoursOn(line, clock.day);
  return { state, text: hours ? say(`hours.${state}`, { from: line.from, first: sayClock(hours[0]), last: sayClock(hours[1]) }) : say('hours.none') };
}

const PASSES: ReadonlySet<Running> = new Set(['open', 'soon', 'none']);
/** The ones that pass at this hour come first, and so does the one of each ride. Nothing is hidden: they may be asking for tomorrow. */
export function byNow(network: Network, trips: readonly Trip[], clock: Clock): Trip[] {
  const passes = ({ line, on }: { line: number; on: number }) => PASSES.has(running(network.lines[line]!, on, clock));
  return trips.map((trip) => ({
    ...trip,
    rides: trip.rides.map((ride): Ride => {
      const other = passes(ride) ? undefined : ride.also.find(passes);
      if (!other) return ride;
      const line = network.lines[other.line]!;
      return { ...other, minutes: Math.round(rideMinutes(line, other.on, other.off)), also: [{ line: ride.line, on: ride.on, off: ride.off }, ...ride.also.filter((one) => one !== other)] };
    }),
  })).sort((a, b) => Number(b.rides.every(passes)) - Number(a.rides.every(passes)));
}

export type Step = { kind: 'walk' | 'take' | 'off' | 'end'; text: string; small: string[]; /** Which ride it belongs to. */ ride: number; /** What the map shows with it. */ points: Point[] };
export function steps(say: Say, network: Network, trip: Trip, place: string): Step[] {
  const at = (line: Line, nth: number) => network.stops[line.stops[nth]!]!.at;
  const told: Step[] = [];
  trip.rides.forEach((ride, i) => {
    const line = network.lines[ride.line]!; const { from, to } = trip.walks[i]!;
    const [stop, off] = [stopName(network, line, ride.on), stopName(network, line, ride.off)];
    const walk = sayBlocks(say, from, to);
    told.push({ kind: 'walk', ride: i, small: [], points: [from, to], text: walk ? say('step.walk', { blocks: walk, stop }) : i ? say('step.change_none') : say('step.walk_none', { stop }) });
    const road = roadOf(line, ride.on, ride.off); const way = heads(road);
    const count = ride.off - ride.on;
    told.push({
      kind: 'take', ride: i, points: road, text: say('step.take', { routes: sayRoutes(say, refsOf(network, ride)) }),
      small: [...(ride.also.length ? [say('first_comes')] : way ? [say('step.heads', { end: line.to, way: say(`way.${way}`) })] : []), say('step.ride', { stops: sayStops(say, count), minutes: Math.max(1, ride.minutes) })],
    });
    told.push({ kind: 'off', ride: i, points: [at(line, ride.off)], text: say('step.off', { stop: off }), small: count > 1 ? [say('step.before', { stop: stopName(network, line, ride.off - 1) })] : [] });
  });
  const last = trip.walks.at(-1)!; const walk = sayBlocks(say, last.from, last.to);
  told.push({ kind: 'end', ride: trip.rides.length - 1, small: [], points: [last.from, last.to], text: walk ? say('step.end', { blocks: walk, place }) : say('step.end_none', { place }) });
  return told;
}
export const fareOf = (network: Network, trip: Trip): number => trip.rides.reduce((sum, { line }) => sum + network.lines[line]!.fare, 0);
/** For WhatsApp: numbered, and without where they are leaving from. */
export const asText = (say: Say, told: readonly Step[], place: string, page: string): string => [`*${say('share_title', { place })}*`, ...told.map(({ text, small }, i) => `${i + 1}. ${[text, ...small].join(' ')}`), '', page].join('\n');
