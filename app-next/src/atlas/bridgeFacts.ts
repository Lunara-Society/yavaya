/**
 * Two clocks, home's and here's, and the hours when a call finds both awake and free (Bridge.tsx).
 * Offsets are minutes ahead of UTC. Central America does not change its clocks; Panama is an hour ahead of the rest.
 */
const HOUR = 60;
const DAY = 24 * HOUR;
const CENTRAL = -6 * HOUR;
const PANAMA = -5 * HOUR;
/** Awake and out of work, by one's own clock. */
const FREE = { from: 17.5 * HOUR, to: 21 * HOUR };
const AWAKE = { from: 7 * HOUR, to: 21 * HOUR };

/** A Yavaya town's clock, by its country: "ca.pa.…" is Panama. */
export const homeOffset = (placeCode: string): number => (placeCode.split('.')[1] === 'pa' ? PANAMA : CENTRAL);
/** This phone's clock today, summer time included. */
export const hereOffset = (now: Date): number => -now.getTimezoneOffset();

const wrap = (minutes: number) => ((minutes % DAY) + DAY) % DAY;
/** The minute of the day it is at an offset. */
export const minuteAt = (now: Date, offset: number): number => wrap(now.getUTCHours() * HOUR + now.getUTCMinutes() + offset);

type Window = { from: number; to: number };
/** The part of two windows that is shared, by here's clock; null when they never meet. */
function meeting(window: Window, ahead: number): Window | null {
  const theirs = { from: window.from + ahead, to: window.to + ahead };
  const shared = [-DAY, 0, DAY].map((shift) => ({ from: Math.max(window.from, theirs.from + shift), to: Math.min(window.to, theirs.to + shift) })).filter((item) => item.to - item.from >= HOUR / 2);
  return shared.sort((a, b) => b.to - b.from - (a.to - a.from))[0] ?? null;
}

export type Bridge = { ahead: number; home: number; here: number; state: 'good' | 'early' | 'late'; best: Window | null };

export function bridgeAt(now: Date, home: number, here: number): Bridge {
  const ahead = here - home;
  const atHome = minuteAt(now, home);
  return {
    ahead,
    home: atHome,
    here: minuteAt(now, here),
    state: atHome < AWAKE.from ? 'early' : atHome >= AWAKE.to ? 'late' : 'good',
    best: meeting(FREE, ahead) ?? meeting(AWAKE, ahead),
  };
}

/** Roughly where here is, seen from Central America, as a compass bearing. The clock says it: the phone's position is never asked for. */
export function bearingOf(here: number, home: number): number {
  const ahead = (here - home) / HOUR;
  if (ahead >= 3) return 62;
  if (ahead <= -2) return -42;
  return ahead * 16 + 4;
}
