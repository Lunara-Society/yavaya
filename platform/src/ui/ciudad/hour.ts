import { GRANADA } from './places';

/**
 * The real hour of Granada, and what the city does at it (docs/LOOK.md, "The real hour"): how many go about, which windows are
 * still lit, and what the bell gives. What there is over it at that hour is in sky.ts.
 *
 * It is worked out here, from the clock of the telephone and nothing else: nobody is asked, and nothing is sent. How busy each hour
 * is was written by hand, as a town like this one is: it counts nobody.
 */
const HOUR = 3_600_000;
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
