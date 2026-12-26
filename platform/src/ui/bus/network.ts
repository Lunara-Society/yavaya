/**
 * The buses of a city as they travel to the telephone (scripts/bus-data.mjs, docs/BUS.md), opened and ready to be asked. The page uses it
 * and so does Roxi: nothing here may need a server or a browser. Data © OpenStreetMap contributors, ODbL.
 */
export type RawLine = { ref: string; from: string; to: string; fare: number; min: number; hours: number[] | null; colour: string; stops: number[]; at: number[]; path: string };
export type RawNetwork = { licence: string; city: string; /** The clock of the city: the hours are told by it, wherever the telephone thinks it is. */ zone: string; date: string; stops: Array<[string, number, number]>; lines: RawLine[]; water: string[] };
/** Degrees times 100,000: latitude and longitude. */
export type Point = readonly [number, number];
export type Stop = { id: number; name: string; at: Point; /** The lines that stop here, and which of their stops it is. */ lines: Array<readonly [line: number, nth: number]> };
export type Line = Omit<RawLine, 'path'> & { id: number; path: Point[]; /** Metres from the start of the road to each stop. */ far: number[]; /** Metres in all. */ long: number };
export type Network = { city: string; zone: string; date: string; stops: Stop[]; lines: Line[]; water: Point[][] };

const E5 = 100_000;
const DEGREE = 111_320;
export const toPoint = (lat: number, lon: number): Point => [Math.round(lat * E5), Math.round(lon * E5)];
/** Metres to the north and to the east. Good for a city; not for a country. */
export const vector = (from: Point, to: Point): readonly [north: number, east: number] => [((to[0] - from[0]) / E5) * DEGREE, ((to[1] - from[1]) / E5) * DEGREE * Math.cos((from[0] / E5) * (Math.PI / 180))];
export const meters = (a: Point, b: Point): number => Math.hypot(...vector(a, b));

/** The points of a line written with Google's letters. */
export function decode(text: string): Point[] {
  const points: Point[] = [];
  let [at, lat, lon] = [0, 0, 0];
  const read = () => { let [shift, value, byte] = [0, 0, 0]; do { byte = text.charCodeAt(at) - 63; at += 1; value |= (byte & 31) << shift; shift += 5; } while (byte >= 32); return value & 1 ? ~(value >> 1) : value >> 1; };
  while (at < text.length) { lat += read(); lon += read(); points.push([lat, lon]); }
  return points;
}

export function openNetwork(raw: RawNetwork): Network {
  const stops: Stop[] = raw.stops.map(([name, lat, lon], id) => ({ id, name, at: [lat, lon], lines: [] }));
  const lines = raw.lines.map((line, id): Line => {
    const path = decode(line.path);
    let run = 0;
    const metres = path.map((point, i) => (i ? (run += meters(path[i - 1]!, point)) : 0));
    line.stops.forEach((stop, nth) => stops[stop]!.lines.push([id, nth]));
    return { ...line, id, path, far: line.at.map((i) => metres[i]!), long: run };
  });
  return { city: raw.city, zone: raw.zone, date: raw.date, stops, lines, water: raw.water.map(decode) };
}
/** Both ways of a route, as people call it. */
export const routeOf = (network: Network, ref: string): Line[] => network.lines.filter((line) => line.ref.toLowerCase() === ref.toLowerCase());
export const routes = (network: Network): string[] => [...new Set(network.lines.map(({ ref }) => ref))];
/** A stop without a name on the map is called by the one before it. */
export const stopName = (network: Network, line: Line, nth: number): string => { for (let i = nth; i >= 0; i -= 1) { const { name } = network.stops[line.stops[i]!]!; if (name) return name; } return line.from; };
/** The road between two stops of a line. */
export const roadOf = (line: Line, from: number, to: number): Point[] => line.path.slice(line.at[from]!, line.at[to]! + 1);

/** 0: from Monday to Friday. 1: Saturday. 2: Sunday. */
export const kindOfDay = (weekday: number): 0 | 1 | 2 => (weekday === 6 ? 1 : weekday === 0 ? 2 : 0);
/** Between which minutes of the day it leaves its first stop. */
export const hoursOn = (line: Pick<Line, 'hours'>, day: 0 | 1 | 2): readonly [number, number] | null => (line.hours ? [line.hours[day * 2]!, line.hours[day * 2 + 1]!] : null);
