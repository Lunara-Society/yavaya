/** "La Hora Yavaya": Saturdays from six to seven in the evening, by the phone's own clock. Yavaya's own choice, not a rule from anywhere. */
export const HOUR_DAY = 6;
export const HOUR_FROM = 18;
export const HOUR_TO = 19;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;

export type HourState = { live: boolean; minutesLeft: number; days: number; hours: number; minutes: number; part: number };

/** How things stand now: inside the hour and what is left of it, or how long until the next. `part` is how much of the week has passed since the last. */
export function hourAt(now: Date): HourState {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((HOUR_DAY - now.getDay() + 7) % 7), HOUR_FROM);
  const live = now.getDay() === HOUR_DAY && now.getHours() >= HOUR_FROM && now.getHours() < HOUR_TO;
  const next = !live && start.getTime() <= now.getTime() ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7, HOUR_FROM) : start;
  const wait = Math.max(0, next.getTime() - now.getTime());
  return {
    live,
    minutesLeft: live ? Math.ceil((start.getTime() + HOUR_MS - now.getTime()) / 60_000) : 0,
    days: Math.floor(wait / DAY_MS),
    hours: Math.floor((wait % DAY_MS) / HOUR_MS),
    minutes: Math.floor((wait % HOUR_MS) / 60_000),
    part: live ? 1 : Math.max(0, Math.min(1, 1 - wait / WEEK_MS)),
  };
}
