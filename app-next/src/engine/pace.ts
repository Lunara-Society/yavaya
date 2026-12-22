/**
 * How often a live scene is drawn. expo-gl takes every frame it is given and never says that it is behind. On a phone
 * whose graphics are slower than its JavaScript the frames would pile up: each touch is seen later than the one before,
 * and leaving the room has to wait for all of them. So every few frames the phone is asked to finish what it has
 * (Stage3D.tsx), and how long that took says what a frame really costs it.
 */
export type Pace = {
  /** What one frame costs this phone, in ms: as far as we know now. */
  cost: number;
  /** Frames drawn between one question and the next. */
  batch: number;
  /** Batches to go before one is drawn faster than we think it can, and how many it will be after that. */
  wait: number;
  rest: number;
  /** For how long, in ms, it has been slower than a moving picture should be. */
  slow: number;
  /** Questions asked so far. */
  asked: number;
};

/** The answer to one question: these frames were begun over `spread` ms, and then we had to wait `waited` ms more for them. */
export type Answer = { frames: number; spread: number; waited: number };

/** The quickest it is ever asked for: every frame of a 90 Hz screen, every second one of a 120 Hz screen. */
export const FASTEST_MS = 11;
/** From here on it is as smooth as most screens can show, and there is nothing faster to try. */
const SMOOTH_MS = 17.5;
/** A tick of the screen may come this much before its time. */
const EARLY = 0.85;
/** Waiting less than this is only the time two threads need to greet each other. */
const PATIENCE_MS = 3;
/** The first frames also carry the making of the scene, which says nothing about the ones that follow. */
const WARM_UP = 3;
/** A batch lasts about this long, so a wait is never long either. */
const BATCH_MS = 130;
const MOST_FRAMES = 8;
const TRY_SOONER = 0.5;
const LONGEST_REST = 32;

export const freshPace = (): Pace => ({ cost: FASTEST_MS, batch: 1, wait: 1, rest: 1, slow: 0, asked: 0 });

const trying = (pace: Pace): boolean => pace.cost > SMOOTH_MS && pace.wait === 0;

/** Is it time for the next frame, `since` ms after the last one was begun? */
export function due(pace: Pace, since: number): boolean {
  return since >= Math.max(FASTEST_MS, pace.cost * EARLY * (trying(pace) ? TRY_SOONER : 1));
}

/** `limit`: see `Sharpness`. */
export function learn(pace: Pace, { frames, spread, waited }: Answer, limit: number): Pace {
  const asked = pace.asked + 1;
  if (asked <= WARM_UP) return { ...pace, asked };
  const inTime = waited <= PATIENCE_MS;
  const took = inTime ? Math.min(pace.cost, spread / frames) : (spread + waited) / frames;
  // One batch that went wrong is not a slow phone: what we believe never more than doubles at once.
  const cost = Math.max(FASTEST_MS, Math.min(took, pace.cost * 2));
  const batch = Math.max(1, Math.min(MOST_FRAMES, Math.round(BATCH_MS / took), pace.batch * 2));
  // A try that failed is not repeated soon; one that worked, or a phone that was in time all along, may go on.
  const failed = trying(pace) && !inTime;
  const rest = failed ? Math.min(LONGEST_REST, pace.rest * 2) : trying(pace) ? 1 : pace.rest;
  const wait = trying(pace) ? (failed ? rest : 0) : Math.max(0, pace.wait - 1);
  return { cost, batch, wait, rest, slow: cost >= limit ? pace.slow + spread + waited : 0, asked };
}

/** How fine a scene is drawn, from best to none. A phone that cannot keep up is given the next one. */
export type Sharpness = {
  /** Pixels drawn for each point of the screen. More than two cost a small phone a lot and show almost nothing. */
  perPoint: number;
  /** Slower than this many ms a frame, for `patience` ms, and it steps down. */
  limit: number;
  patience: number;
};

/** After the last one the picture stands still, and is drawn again only when something in it changes. */
export const SHARPNESS: readonly Sharpness[] = [
  { perPoint: 2, limit: 42, patience: 1500 },
  { perPoint: 1.2, limit: 125, patience: 1500 },
];

export const tooMuch = (pace: Pace, at: Sharpness): boolean => pace.slow > at.patience;
