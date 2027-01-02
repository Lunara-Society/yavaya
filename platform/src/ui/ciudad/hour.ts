import { GRANADA } from './places';

/**
 * The real hour of Granada, and what the city does at it (docs/LOOK.md, "The real hour"): how many go about, which windows are
 * still lit, what the bell gives, and where the moon of this very night is, with the part of it that is lit.
 *
 * It is worked out here, from the clock of the telephone and nothing else: nobody is asked, and nothing is sent. How busy each hour
 * is was written by hand, as a town like this one is: it counts nobody.
 */
const [HOUR, DAY, RAD] = [3_600_000, 86_400_000, Math.PI / 180] as const;
/** What hour it is there, from 0 to 24, wherever whoever looks is: there the clocks are never changed. */
export const hourIn = (now: number): number => ((((now / HOUR - GRANADA.behind) % 24) + 24) % 24);

/** The same, as whoever looks is used to reading it. */
export const clockIn = (now: number, language: string): string => new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(now - GRANADA.behind * HOUR);

/** One number for each hour, from midnight on. Between two of them it goes from one to the other. */
const CARS = [0.16, 0.1, 0.06, 0.05, 0.1, 0.34, 0.8, 1, 0.94, 0.86, 0.86, 0.9, 1, 0.9, 0.84, 0.86, 0.95, 1, 1, 0.95, 0.8, 0.58, 0.38, 0.25] as const;
const PEOPLE = [0.1, 0.05, 0.03, 0.03, 0.08, 0.3, 0.62, 0.8, 0.8, 0.78, 0.78, 0.84, 0.9, 0.84, 0.78, 0.84, 0.94, 1, 1, 1, 0.92, 0.7, 0.42, 0.22] as const;
const DARK = [0.66, 0.76, 0.81, 0.82, 0.74, 0.46, 0.24, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.18, 0.16, 0.15, 0.15, 0.17, 0.24, 0.38, 0.54] as const;
const STALLS = [0.3, 0, 0, 0, 0, 0.3, 0.6, 0.75, 0.75, 0.6, 0.6, 0.75, 0.9, 0.75, 0.6, 0.6, 0.9, 1, 1, 1, 1, 0.9, 0.6, 0.45] as const;
const at = (each: readonly number[], hour: number): number => { const i = Math.floor(hour) % 24; const k = hour % 1; return each[i]! * (1 - k) + each[(i + 1) % 24]! * k; };
/** How much of each there is, from nothing, 0, to all of it, 1. `dark`: how many of the windows have their light out. */
export type Life = { cars: number; people: number; dark: number; stalls: number };
export const lifeAt = (hour: number): Life => ({ cars: at(CARS, hour), people: at(PEOPLE, hour), dark: at(DARK, hour), stalls: at(STALLS, hour) });

/** What the bell gives between two moments: a small stroke for each quarter that has gone by, and at the hour as many deep ones as it is. */
export function tolls(from: number, to: number): { at: number; deep: boolean }[] {
  const out: { at: number; deep: boolean }[] = [];
  for (let quarter = Math.floor((from - 45_000) / (HOUR / 4)) + 1; quarter * (HOUR / 4) < to; quarter += 1) {
    const when = quarter * (HOUR / 4);
    const small = ((quarter % 4) + 4) % 4;
    const many = small || Math.round(hourIn(when)) % 12 || 12;
    for (let i = 0; i < many; i += 1) { const one = when + i * (small ? 1500 : 2700); if (one >= from && one < to) out.push({ at: one, deep: !small }); }
  }
  return out;
}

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
