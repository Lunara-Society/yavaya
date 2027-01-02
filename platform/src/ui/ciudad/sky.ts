import { GRANADA } from './places';

/**
 * What is over Granada at this very moment (docs/LOOK.md, "The real hour"): where the sun and the moon are, how much of the moon is
 * lit, and what light there is. Worked out from the clock of the telephone and nothing else.
 */
const [DAY, RAD] = [86_400_000, Math.PI / 180] as const;
const [sin, cos] = [(degrees: number) => Math.sin(degrees * RAD), (degrees: number) => Math.cos(degrees * RAD)];
/** Where something in the sky is over the city: how high, and towards where, from the north by the east, both in degrees. */
type Seen = { high: number; towards: number };
/** From where it is among the stars to where it is seen from here (Meeus, "Astronomical Algorithms", chapters 13 and 22). */
function seen(along: number, over: number, days: number): Seen {
  const tilt = 23.439;
  const east = Math.atan2(sin(along) * cos(tilt) - Math.tan(over * RAD) * sin(tilt), cos(along)) / RAD;
  const north = Math.asin(sin(over) * cos(tilt) + cos(over) * sin(tilt) * sin(along)) / RAD;
  const gone = 280.46062 + 360.98564737 * days + GRANADA.east - east;
  const high = Math.asin(sin(GRANADA.north) * sin(north) + cos(GRANADA.north) * cos(north) * cos(gone)) / RAD;
  return { high, towards: (Math.atan2(sin(gone), cos(gone) * sin(GRANADA.north) - Math.tan(north * RAD) * cos(GRANADA.north)) / RAD + 540) % 360 };
}
/**
 * The sun and the moon over the city, to less than half a degree (the longest terms of Meeus, chapters 25 and 47). `lit`: how much of
 * the moon is, from 0 to 1. `side`: from where its light comes, as it is seen with the horizon level: to the right, up, and towards
 * whoever looks.
 */
export function skyAt(now: number): { sun: Seen; moon: Seen & { lit: number; grows: boolean; side: [number, number, number] } } {
  const days = now / DAY - 10_957.5;
  const year = 357.529 + 0.98560028 * days;
  const sunny = 280.459 + 0.98564736 * days + 1.915 * sin(year) + 0.02 * sin(2 * year);
  const [mean, month, node] = [218.316 + 13.176396 * days, 134.963 + 13.064993 * days, 93.272 + 13.22935 * days];
  const apart = mean - (280.459 + 0.98564736 * days);
  const along = mean + 6.289 * sin(month) + 1.274 * sin(2 * apart - month) + 0.658 * sin(2 * apart) + 0.214 * sin(2 * month) - 0.186 * sin(year) - 0.114 * sin(2 * node);
  const over = 5.128 * sin(node) + 0.281 * sin(month + node) + 0.278 * sin(month - node) + 0.173 * sin(2 * apart - node);
  const [sun, moon] = [seen(sunny, 0, days), seen(along, over, days)];
  const between = cos(over) * cos(along - sunny);
  const [right, up] = [cos(sun.high) * sin(sun.towards - moon.towards), sin(sun.high) * cos(moon.high) - cos(sun.high) * sin(moon.high) * cos(sun.towards - moon.towards)];
  const long = Math.hypot(right, up) || 1;
  const wide = Math.sqrt(Math.max(0, 1 - between * between));
  return { sun, moon: { ...moon, lit: (1 - between) / 2, grows: sin(along - sunny) > 0, side: [(right / long) * wide, (up / long) * wide, -between] } };
}

/**
 * What light there is when the sun is so many degrees high, or under the earth: for each of a few heights, what the sky gives to
 * things and what the sun gives them (red, green, blue), the sky high up, over the edge of the earth, and beside the sun; then how light
 * it is and how much of the lamps is lit. Between two of them it goes from one to the other. The colours are ours, and the heights are
 * the ones at which day and night really change: the lamps are lit when the sun goes, and it is night with it twelve degrees under.
 */
const HEIGHTS = [-13, -7, -2.5, 1.5, 7, 18, 40] as const;
const LIGHTS: readonly (readonly number[])[] = [
  [0.02, 0.035, 0.07, 0, 0, 0, 0.012, 0.05, 0.08, 0.045, 0.14, 0.18, 0, 0, 0, 0, 1],
  [0.07, 0.09, 0.17, 0, 0, 0, 0.03, 0.09, 0.19, 0.36, 0.25, 0.3, 0.3, 0.1, 0.02, 0.06, 1],
  [0.24, 0.24, 0.37, 0.16, 0.05, 0.02, 0.08, 0.17, 0.34, 0.86, 0.52, 0.36, 0.34, 0.15, 0.02, 0.3, 0.8],
  [0.36, 0.36, 0.5, 1.05, 0.44, 0.17, 0.11, 0.27, 0.5, 0.96, 0.72, 0.5, 0.3, 0.17, 0.03, 0.52, 0.22],
  [0.44, 0.5, 0.67, 1.42, 0.85, 0.46, 0.08, 0.33, 0.6, 0.84, 0.85, 0.8, 0.2, 0.12, 0.04, 0.78, 0],
  [0.48, 0.61, 0.82, 1.36, 1.12, 0.83, 0.05, 0.34, 0.63, 0.66, 0.85, 0.92, 0.08, 0.05, 0.02, 0.95, 0],
  [0.5, 0.65, 0.86, 1.3, 1.19, 1.02, 0.035, 0.32, 0.63, 0.58, 0.82, 0.93, 0, 0, 0, 1, 0],
];
const between = (from: number, to: number, value: number): number => { const k = Math.min(1, Math.max(0, (value - from) / (to - from))); return k * k * (3 - 2 * k); };
/** `suns`: how much of the sun is the one of the morning, of noon and of the afternoon (tools/ciudad/day.py), and how much of it is day at all. `bright`: how light it is, from 0 to 1. `lamps`: how much of them is lit. */
export type Light = { suns: [number, number, number, number]; light: number[]; bright: number; lamps: number };
export function lightAt({ high, towards }: Seen): Light {
  const next = Math.max(1, HEIGHTS.findIndex((one) => one >= high));
  const i = high >= HEIGHTS.at(-1)! ? HEIGHTS.length - 1 : next;
  const k = Math.min(1, Math.max(0, (high - HEIGHTS[i - 1]!) / (HEIGHTS[i]! - HEIGHTS[i - 1]!)));
  const now = LIGHTS[i - 1]!.map((one, j) => one + (LIGHTS[i]![j]! - one) * k);
  const east = cos(high) * sin(towards);
  const [morning, afternoon] = [between(0, 0.66, east), between(0, 0.66, -east)];
  const [bright, lamps] = [now[15]!, now[16]!];
  // At the edge of the picture while it is low, and out of it when it is high.
  const beside = 0.5 - east * 0.48;
  return { suns: [morning, 1 - morning - afternoon, afternoon, between(-13, -8, high)], light: [...now.slice(0, 15), beside, bright, lamps], bright, lamps };
}
