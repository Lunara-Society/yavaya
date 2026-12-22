import { SUNRISE_RULES } from '@/config/business-rules';
import { instantToWallTime, wallTimeToInstant } from '@/server/time/zoned';

/**
 * The days of "Buenos días", in the zone of whoever raises the sun. Pure
 * functions: everything that decides whether somebody is told anything is here
 * and in its unit test, away from the database.
 */

/** As a calendar writes it, "2026-12-22": days in this form also sort by date. */
export type Day = string;

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const HOUR = 60;

/** Whether this server knows the zone at all. A zone it does not know would leave somebody without a morning. */
export function isTimeZone(zone: string): boolean {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: zone }));
  } catch {
    return false;
  }
}

/** The morning a moment belongs to. Until three, it is still the night before. */
export const sunDay = (at: Date, timeZone: string): Day => instantToWallTime(new Date(at.getTime() - SUNRISE_RULES.dayStartsMinute * MINUTE_MS), timeZone).slice(0, 10);

export const addDays = (day: Day, days: number): Day => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

const two = (value: number) => String(value).padStart(2, '0');
/** 540 is "9:00". */
export const hourOf = (minute: number): string => `${Math.floor(minute / HOUR)}:${two(minute % HOUR)}`;

type Clock = { byMinute: number; timeZone: string };
/** The instant at which the sun of that day is late. */
const deadline = (day: Day, { byMinute, timeZone }: Clock): Date => wallTimeToInstant(`${day}T${two(Math.floor(byMinute / HOUR))}:${two(byMinute % HOUR)}:00`, timeZone)!;

export type Sun = Clock & { lastAt: Date; spokeAt: Date | null; restUntil: Day | null };

/**
 * When their people would be told next: on the first morning after the last
 * sign of them, after any rest, and never about an hour that is already gone.
 */
export function nextDue(sun: Sun, now: Date): Date {
  const sign = sun.spokeAt && sun.spokeAt > sun.lastAt ? sun.spokeAt : sun.lastAt;
  const mornings = [addDays(sunDay(sign, sun.timeZone), 1), sun.restUntil, sunDay(now, sun.timeZone)].filter((day): day is Day => day !== null);
  const first = mornings.sort().at(-1)!;
  const due = deadline(first, sun);
  return due > now ? due : deadline(addDays(first, 1), sun);
}

export type SunState = 'up' | 'spoke' | 'resting' | 'late' | 'waiting';

/** How somebody's window looks right now. */
export function stateOf(sun: Sun & { missed: number }, now: Date): SunState {
  const today = sunDay(now, sun.timeZone);
  if (sunDay(sun.lastAt, sun.timeZone) === today) return 'up';
  if (sun.spokeAt && sunDay(sun.spokeAt, sun.timeZone) === today) return 'spoke';
  if (sun.restUntil && sun.restUntil > today) return 'resting';
  return sun.missed > 0 || now >= deadline(today, sun) ? 'late' : 'waiting';
}
