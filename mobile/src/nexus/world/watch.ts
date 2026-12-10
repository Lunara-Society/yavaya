/* eslint-disable ts-patterns/no-magic-numbers -- the WATCH table below names every threshold of the start-up checks */
/**
 * When the 3D room hands the home back to the 2D portals (AX-D030, AX-D059),
 * written as plain rules so they can be tested.
 *
 * Before 0.8.2 the room looked for its pixels once, half a second in, while
 * Roxi and the cases were still building themselves from light. That moment
 * can be nearly empty on any phone, so the home fell back to 2D at random.
 * The speed test counted the first four seconds, including the moment the
 * graphics driver prepares its shaders, so a fine phone could fail it too.
 *
 * Now:
 * - the pixels are checked only once the entry has finished (or after a few
 *   seconds at most), never sooner than the entry's length even when coming
 *   back to the home, and the screen counts as empty only after several
 *   looks in a row find nothing;
 * - speed is measured after a warm-up, over a longer window, against a lower
 *   bar, and only until this phone has once passed on this app version
 *   ("proven"). After that a slow moment never switches the home to 2D.
 */

export const WATCH = {
  /** Frames drawn before the first look at the pixels. */
  safeFrames: 30,
  /**
   * Never before this (seconds): the length of the entry. Coming back to the home, the entry is
   * already finished, so without this floor the room was judged half a second after a fresh start
   * of its GPU view, and fell back to 2D (AX-D070).
   */
  earliestFirstProbeS: 1.6,
  /** The first look waits for the entry to finish, or this long (seconds) at most. */
  latestFirstProbeS: 4,
  /** Looks that find nothing, in a row, before the screen counts as empty. */
  blankStrikes: 3,
  /** Seconds between two looks. */
  probeGapS: 0.5,
  /** Seconds of warm-up not counted for speed (shaders, textures, first uploads). */
  warmS: 2,
  /** Seconds over which speed is measured after the warm-up. */
  windowS: 5,
  /** Below this many frames a second over the window, the room is too slow for this phone. */
  slowestFps: 15,
} as const;

export type Watch = Readonly<{
  seconds: number;
  drawn: number;
  /** Looks in a row that found nothing. */
  strikes: number;
  nextProbeAt: number;
  /** Pixels were found: the room is really on screen. */
  seen: boolean;
  frames: number;
  measured: number;
  /** Speed was judged, or need not be (a proven phone, or the web). */
  speedDone: boolean;
  /** A final answer was given (failed, or proven); the watch stops. */
  over: boolean;
}>;

export type Verdict = 'none' | 'drawn' | 'blank' | 'slow' | 'proven';

/** The reason given when the room put no pixels on the screen; the stage retries once on it (AX-D070). */
export const BLANK_REASON = 'blank: the room drew no pixels';

export function makeWatch(skipSpeed: boolean): Watch {
  return { seconds: 0, drawn: 0, strikes: 0, nextProbeAt: 0, seen: false, frames: 0, measured: 0, speedDone: skipSpeed, over: false };
}

/** One frame drawn: time passes, speed is judged, and whether to look at the pixels now. `entry` is the room's entry, 0..1. */
export function advanceWatch(w: Watch, dt: number, entry: number): { w: Watch; verdict: Verdict; probe: boolean } {
  if (w.over) return { w, verdict: 'none', probe: false };
  const seconds = w.seconds + dt;
  const drawn = w.drawn + 1;
  const counting = !w.speedDone && seconds > WATCH.warmS;
  const frames = counting ? w.frames + 1 : w.frames;
  const measured = counting ? w.measured + dt : w.measured;
  const judged = counting && measured >= WATCH.windowS;
  const slow = judged && frames / measured < WATCH.slowestFps;
  const speedDone = w.speedDone || judged;
  const proven = !slow && w.seen && speedDone;
  const ready = seconds >= WATCH.earliestFirstProbeS && (entry >= 1 || seconds >= WATCH.latestFirstProbeS);
  const probe = !slow && !w.seen && drawn >= WATCH.safeFrames && seconds >= w.nextProbeAt && ready;
  const next: Watch = { ...w, seconds, drawn, frames, measured, speedDone, over: slow || proven };
  if (slow) return { w: next, verdict: 'slow', probe: false };
  return { w: next, verdict: proven ? 'proven' : 'none', probe };
}

/** The result of one look at the pixels. */
export function probed(w: Watch, drew: boolean): { w: Watch; verdict: Verdict } {
  if (drew) return { w: { ...w, seen: true, strikes: 0 }, verdict: 'drawn' };
  const strikes = w.strikes + 1;
  if (strikes >= WATCH.blankStrikes) return { w: { ...w, strikes, over: true }, verdict: 'blank' };
  return { w: { ...w, strikes, nextProbeAt: w.seconds + WATCH.probeGapS }, verdict: 'none' };
}
