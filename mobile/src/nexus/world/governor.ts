/* eslint-disable ts-patterns/no-magic-numbers -- the GOVERNOR table names every threshold; tier tables are data */
/**
 * Adaptive quality for the 3D room (Operation Maximum Ascension, 06): it
 * watches how long frames take and trades resolution and effects for
 * smoothness, so the room stays fluid on a mid-range phone and does not cook
 * it. Pure, so it is tested.
 *
 * - Three tiers: high, mid, low. Each sets the pixel ratio and how many motes
 *   float in the air.
 * - It judges in windows of frames, by the slow end (the 90th percentile),
 *   not the average: stutter is what people see.
 * - It steps down quickly when frames are slow, and up slowly, only after a
 *   long run of easy frames: a phone that is warming up gets relief before it
 *   throttles, and the room does not flicker between tiers.
 * - Thermal guard: after stepping down twice in a session it never climbs
 *   back above that tier until the app restarts.
 */
export type Tier = 'high' | 'mid' | 'low';

export type TierSpec = { dpr: number; motes: number };

export const TIERS: Readonly<Record<Tier, TierSpec>> = {
  // A third of the sparks of 0.10.0 (the calm pass, AX-D072): a few points of light, not a snowfall.
  high: { dpr: 2, motes: 600 },
  mid: { dpr: 1.5, motes: 360 },
  low: { dpr: 1, motes: 140 },
};

const ORDER: readonly Tier[] = ['low', 'mid', 'high'];

export const GOVERNOR = {
  /** Frames per judging window. */
  window: 90,
  /** A window whose slow end is above this (ms) counts against the tier: under ~40 fps. */
  slowMs: 25,
  /** A window whose slow end is below this (ms) counts for a step up: easily over 60 fps. */
  easyMs: 15,
  /** Slow windows in a row before stepping down. */
  downAfter: 2,
  /** Easy windows in a row before stepping up. */
  upAfter: 8,
  /** Seconds after a step down before any step up is considered. */
  coolS: 20,
  /** Step-downs in a session after which the ceiling is locked. */
  lockAfter: 2,
  /** Frames longer than this are pauses (app in background, a hitch), not rendering cost. */
  ignoreMs: 250,
} as const;

export type Governor = {
  tier: Tier;
  /** The highest tier allowed now (the thermal guard lowers it). */
  ceiling: Tier;
  frames: number[];
  slow: number;
  easy: number;
  downs: number;
  lastDownAt: number;
  t: number;
};

export function makeGovernor(start: Tier): Governor {
  return { tier: start, ceiling: 'high', frames: [], slow: 0, easy: 0, downs: 0, lastDownAt: -1e9, t: 0 };
}

/** The slow end of a window: its 90th percentile frame time. */
export function p90(frames: readonly number[]): number {
  if (!frames.length) return 0;
  const sorted = [...frames].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))];
}

const step = (tier: Tier, by: number): Tier => ORDER[Math.max(0, Math.min(ORDER.length - 1, ORDER.indexOf(tier) + by))];
const above = (a: Tier, b: Tier): boolean => ORDER.indexOf(a) > ORDER.indexOf(b);

/** One frame of `dtMs` milliseconds. Returns the governor and whether the tier changed. */
export function govern(g: Governor, dtMs: number): { g: Governor; changed: boolean } {
  if (!(dtMs > 0) || dtMs > GOVERNOR.ignoreMs) return { g: { ...g, t: g.t + Math.max(0, dtMs || 0) / 1000 }, changed: false };
  const t = g.t + dtMs / 1000;
  const frames = [...g.frames, dtMs];
  if (frames.length < GOVERNOR.window) return { g: { ...g, frames, t }, changed: false };
  const slowEnd = p90(frames);
  const slow = slowEnd > GOVERNOR.slowMs ? g.slow + 1 : 0;
  const easy = slowEnd < GOVERNOR.easyMs ? g.easy + 1 : 0;
  const base: Governor = { ...g, frames: [], slow, easy, t };
  if (slow >= GOVERNOR.downAfter && g.tier !== 'low') {
    const tier = step(g.tier, -1);
    const downs = g.downs + 1;
    const ceiling = downs >= GOVERNOR.lockAfter ? tier : g.ceiling;
    return { g: { ...base, tier, ceiling, downs, lastDownAt: t, slow: 0, easy: 0 }, changed: true };
  }
  const cooled = t - g.lastDownAt >= GOVERNOR.coolS;
  const next = step(g.tier, 1);
  if (easy >= GOVERNOR.upAfter && cooled && next !== g.tier && !above(next, g.ceiling)) {
    return { g: { ...base, tier: next, slow: 0, easy: 0 }, changed: true };
  }
  return { g: base, changed: false };
}

/** Where the room starts: a phone already proven on this version starts high, a new one mid. */
export const startTier = (proven: boolean): Tier => (proven ? 'high' : 'mid');
