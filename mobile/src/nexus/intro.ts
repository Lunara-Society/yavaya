/* eslint-disable ts-patterns/no-magic-numbers -- a film's timing sheet: every beat is named by its row */
/**
 * The intro (AX-D079), a short film played on the real home, not a video.
 *
 * It begins where the phone's own launch screen ends: the small Guardian, alone on black.
 * The Guardian rises to its place over YAVAYA while the sky in the great arch lights up;
 * then the room is lit, Roxi forms from her head down, the worlds rise onto the floor one
 * by one, the black bars of the film open, the header and the bar appear, and she nods.
 *
 * - The full film (about 7.6 s) plays once per install, and again from Ajustes.
 * - Every later start plays the short one (about 2.6 s): the same story, quicker, no bars.
 * - A tap anywhere, or "Saltar", finishes it in under half a second.
 * - With reduced motion there is no film: the home simply appears.
 *
 * Pure (a kind and a time in, how far each part has come out), so it is tested; the
 * overlay (IntroOverlay.tsx) runs the clock, the stage and the shell read the frame.
 */

/** 0: no film (finished, skipped through, or none); 1: the full film; 2: the short one; 3: waiting to know which. */
export type IntroKind = 0 | 1 | 2 | 3;
export const INTRO_NONE = 0 as const;
export const INTRO_FULL = 1 as const;
export const INTRO_SHORT = 2 as const;
export const INTRO_WAIT = 3 as const;

/** How far each part of the home has come, 0..1. */
export type IntroFrame = {
  /** The Guardian's flight from the centre of the screen to its place over YAVAYA. */
  guardian: number;
  /** The flying Guardian's own opacity (it hands over to the header's Guardian). */
  guardianAlpha: number;
  /** The film's black bars, top and bottom (1 = closed in). */
  bars: number;
  /** The window's sky, then the room's light. */
  sky: number;
  room: number;
  /** Header, mode switch, greeting, globe, the line above the bar. */
  chrome: number;
  /** Roxi forming (the home's entry), then the worlds rising. */
  entry: number;
  rise: number;
  /** The app's bar at the bottom. */
  nav: number;
  /** The home is held by the film (its own arrival clock waits). */
  held: boolean;
};

type Beat = readonly [number, number];
type Sheet = { total: number; guardian: Beat; guardianOut: Beat; bars: Beat | null; sky: Beat; room: Beat; chrome: Beat; entry: Beat; rise: Beat; nav: Beat };

export const SHEETS: Record<1 | 2, Sheet> = {
  [INTRO_FULL]: {
    total: 7.6,
    guardian: [0.8, 2.4],
    guardianOut: [6.3, 7.0],
    bars: [6.2, 7.0],
    sky: [0.6, 2.2],
    room: [2.0, 3.6],
    chrome: [6.3, 7.1],
    entry: [2.8, 5.0],
    rise: [4.0, 6.4],
    nav: [6.4, 7.2],
  },
  [INTRO_SHORT]: {
    total: 2.6,
    guardian: [0.05, 0.9],
    guardianOut: [0.8, 1.2],
    bars: null,
    sky: [0.0, 0.7],
    room: [0.4, 1.2],
    chrome: [0.8, 1.3],
    entry: [0.7, 2.0],
    rise: [1.1, 2.4],
    nav: [1.4, 2.0],
  },
};

/** How long a skip takes to bring everything in (seconds). */
export const SKIP_S = 0.45;

const clamp01 = (v: number): number => {
  'worklet';
  return Math.max(0, Math.min(1, v));
};
const ease = (v: number): number => {
  'worklet';
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const at = (b: Beat, s: number): number => {
  'worklet';
  return ease((s - b[0]) / (b[1] - b[0]));
};
const lin = (b: Beat, s: number): number => {
  'worklet';
  return clamp01((s - b[0]) / (b[1] - b[0]));
};

const DONE: IntroFrame = { guardian: 1, guardianAlpha: 0, bars: 0, sky: 1, room: 1, chrome: 1, entry: 1, rise: 1, nav: 1, held: false };
/** Waiting to know which film: black, the Guardian alone at the centre, as the phone's launch screen left it. */
const WAIT: IntroFrame = { guardian: 0, guardianAlpha: 1, bars: 0, sky: 0, room: 0, chrome: 0, entry: 0, rise: 0, nav: 0, held: true };

/**
 * The home at second `s` of a film of `kind`. `skip` is how far a skip has come (0..1, 0 when
 * there was none): everything is brought in by it, and the Guardian and the bars leave.
 */
export function introFrame(kind: IntroKind, s: number, skip = 0): IntroFrame {
  'worklet';
  if (kind === INTRO_NONE) return DONE;
  if (kind === INTRO_WAIT) return WAIT;
  const sheet = SHEETS[kind];
  if (s >= sheet.total) return DONE;
  const k = clamp01(skip);
  const up = (v: number) => Math.max(v, k);
  return {
    guardian: up(at(sheet.guardian, s)),
    guardianAlpha: (1 - at(sheet.guardianOut, s)) * (1 - k),
    bars: sheet.bars ? (1 - at(sheet.bars, s)) * (1 - k) : 0,
    sky: up(at(sheet.sky, s)),
    room: up(at(sheet.room, s)),
    chrome: up(at(sheet.chrome, s)),
    entry: up(lin(sheet.entry, s)),
    rise: up(lin(sheet.rise, s)),
    nav: up(at(sheet.nav, s)),
    held: true,
  };
}

/** Which film a start plays: none with reduced motion or with the intro switched off, the full one the first time, else the short one. */
export function introKindFor(o: { enabled: boolean; reducedMotion: boolean; seenFull: boolean }): IntroKind {
  if (!o.enabled || o.reducedMotion) return INTRO_NONE;
  return o.seenFull ? INTRO_SHORT : INTRO_FULL;
}
