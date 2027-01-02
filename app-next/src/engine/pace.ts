/**
 * How often a live scene is drawn. A phone takes every picture it is asked for and never says that it is behind. On one
 * whose graphics are slower than its JavaScript they would pile up: each touch is seen later than the one before, leaving
 * the room has to wait for all of them, and in the end the whole phone stops answering. So the last of every few frames is
 * asked for one point of what it shows (Stage3D.tsx), which the phone only has once all before it is drawn. How long that
 * took says what a frame really costs it.
 */
export type Pace = {
  /** What one frame costs this phone, in ms: as far as we know now. */
  cost: number;
  /** Frames drawn between one question and the next. */
  batch: number;
  /** For how long, in ms, and over how many questions, it has been slower than a moving picture should be. */
  slow: number;
  times: number;
  /** Questions asked so far. */
  asked: number;
};

/**
 * The answer to one question: these frames were begun over `spread` ms, each took our own code `own` ms, and once we had
 * nothing more to say the phone needed `waited` ms to finish them.
 */
export type Answer = { frames: number; spread: number; own: number; waited: number };

/** The quickest it is ever asked for: every frame of a 90 Hz screen, every second one of a 120 Hz screen. */
export const FASTEST_MS = 11;
/** A tick of the screen may come this much before a frame's time is over: what it is behind by then, the next question takes back. */
const EARLY = 0.92;
/** The first frames also carry the making of the scene, which says nothing about the ones that follow. */
const WARM_UP = 3;
/** A batch lasts about this long, so what is waiting is never much. */
const BATCH_MS = 130;
const MOST_FRAMES = 8;
/** One frame that went wrong is not a slow phone: it has to be slow this many times in a row. */
const SURE = 3;

export const freshPace = (): Pace => ({ cost: FASTEST_MS, batch: 1, slow: 0, times: 0, asked: 0 });

/** Is it time for the next frame, `since` ms after the last one was begun? */
export const due = (pace: Pace, since: number): boolean => since >= Math.max(FASTEST_MS, pace.cost * EARLY);

/** `limit`: see `Sharpness`. */
export function learn(pace: Pace, { frames, spread, own, waited }: Answer, limit: number): Pace {
  const asked = pace.asked + 1;
  if (asked <= WARM_UP) return { ...pace, asked };
  // A phone that keeps up had only the last frame left to finish: the wait is what one costs. One that does not has been at it
  // without a rest since the first. Whichever it is, the smaller of the two is the true one.
  const took = Math.max(own, Math.min(waited, (spread + waited) / frames));
  // Slower is believed little by little, and so is faster.
  const cost = Math.max(FASTEST_MS, took > pace.cost ? Math.min(took, pace.cost * 2) : (took + pace.cost) / 2);
  const batch = Math.max(1, Math.min(MOST_FRAMES, Math.round(BATCH_MS / Math.max(took, FASTEST_MS)), pace.batch * 2));
  const late = took >= limit;
  return { cost, batch, slow: late ? pace.slow + spread + waited : 0, times: late ? pace.times + 1 : 0, asked };
}

/** Each scene can lower its pixel budget under sustained load. */
export type Sharpness = {
  /** Pixels drawn for each point of the screen. More than two cost a small phone a lot and show almost nothing. */
  perPoint: number;
  /** Slower than this many ms a frame, for `patience` ms, and it steps down. */
  limit: number;
  patience: number;
};

/** The last level keeps the same context and spaces its frames instead. */
export const SHARPNESS: readonly Sharpness[] = [
  { perPoint: 2, limit: 42, patience: 1500 },
  { perPoint: 1.2, limit: 125, patience: 1500 },
];

export const tooMuch = (pace: Pace, at: Sharpness): boolean => pace.slow > at.patience && pace.times >= SURE;

// At the lightest setting, keep time for input between expensive frames.
// Probe one frame at a time. A short queue is crucial on software renderers.
// When the device catches up, learn() also clears the extra delay.
export function sceneInterval(pace:Pace,level:number) {
  if (level!==SHARPNESS.length-1 || !tooMuch(pace,SHARPNESS[level]!)) return 0;
  return Math.max(200,Math.ceil(pace.cost*2.5));
}
