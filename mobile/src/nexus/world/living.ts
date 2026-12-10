/* eslint-disable ts-patterns/no-magic-numbers -- the LIVING table names every timing and size of the living worlds */
/**
 * Living district technology (Omnis II), as plain rules the 3D room follows
 * every frame. Pure, so they are tested.
 *
 * - Levels of detail: a world behind Roxi or nearly faded stands still, so
 *   the phone spends its effort on the worlds that are seen; the one in focus
 *   runs at full life.
 * - Examine: when a world has been in front of Roxi for a moment and the
 *   member is not touching anything, she examines it: the miniature turns
 *   slowly inside its glass so it is seen from every side.
 * - Activity: a thin column of light rises above a world that had real events
 *   today (live feed, never invented); its height grows with each doubling.
 * - Touch: a world tapped gives a small, quick hop, like an object picked up.
 */
export const LIVING = {
  /** Worlds further back than this (depth, -1 far .. 1 near) stand still. */
  stillBehind: -0.45,
  /** Worlds fainter than this stand still. */
  stillFainter: 0.3,
  /** Seconds a world must stay in focus, untouched, before Roxi examines it. */
  examineAfterS: 1.2,
  /** Seconds for the examination to ease in. */
  examineEaseS: 1.2,
  /** Turns per second of the miniature while examined. */
  // A slow turntable (AX-D072): one turn in about 25 s, starting soon after the world arrives.
  examineTurn: 0.04,
  /** Beacon height for one event, and per doubling of events, in case heights. */
  beaconBase: 0.35,
  beaconPerDoubling: 0.22,
  beaconMax: 1.4,
  /** A tap's hop: how much bigger, and how long it lasts (seconds). */
  hop: 0.14,
  hopS: 0.55,
} as const;

/** 0: still. 1: alive. 2: in focus, full life. */
export type Detail = 0 | 1 | 2;

export function detailOf(depth: number, alpha: number, focused: boolean): Detail {
  'worklet';
  if (focused) return 2;
  if (alpha < LIVING.stillFainter || depth < LIVING.stillBehind) return 0;
  return 1;
}

/** How far into examining the focused world Roxi is, 0..1. `focusedAt` and `touchedAt` are the room clock's seconds. */
export function examineOf(t: number, focusedAt: number, touchedAt: number): number {
  'worklet';
  const since = t - Math.max(focusedAt, touchedAt);
  const k = (since - LIVING.examineAfterS) / LIVING.examineEaseS;
  return Math.min(1, Math.max(0, k));
}

/** Height of the activity column for today's real events; 0 when there were none. */
export function beaconHeight(events: number): number {
  'worklet';
  if (!(events > 0)) return 0;
  return Math.min(LIVING.beaconMax, LIVING.beaconBase + LIVING.beaconPerDoubling * Math.log2(events));
}

/** Size factor of a tapped world `age` seconds after the tap (1 at rest). */
export function hopScale(age: number): number {
  'worklet';
  if (age < 0 || age > LIVING.hopS) return 1;
  const u = age / LIVING.hopS;
  return 1 + LIVING.hop * Math.sin(u * Math.PI) * (1 - u * 0.5);
}

/** How long a world stays lit when real news reaches it (seconds), AX-D074. */
export const NEWS_LIGHT_S = 1.8;

/**
 * Real news lights the world from inside (AX-D074): the light rises and falls
 * once, smoothly, 0 before and after. It replaces the burst of points of
 * light, which the design standard does not allow.
 */
export function newsLight(age: number, seconds = NEWS_LIGHT_S): number {
  if (age <= 0 || age >= seconds) return 0;
  return Math.sin((Math.PI * age) / seconds);
}
