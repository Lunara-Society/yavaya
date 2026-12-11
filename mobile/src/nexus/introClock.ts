import { makeMutable } from 'react-native-reanimated';
import { INTRO_NONE, INTRO_WAIT, type IntroKind } from './intro';

/**
 * The intro film's clock (AX-D079), shared by the overlay that runs it, the stage that
 * holds the home, the home's header and the app's bar. `s` is the film's second, `skip`
 * how far a skip has come (0..1). It starts waiting, so nothing of the home shows before
 * the start knows which film to play.
 */
export const introClock = makeMutable<{ kind: IntroKind; s: number; skip: number }>({ kind: INTRO_WAIT, s: 0, skip: 0 });

/** Where the header's Guardian stands on screen, measured by the header, for the Guardian's flight. */
export const guardianSpot = makeMutable<{ x: number; y: number; size: number }>({ x: -1, y: -1, size: 0 });

type Listener = (kind: IntroKind) => void;
const listeners = new Set<Listener>();

/** Asks the overlay to play a film from its start (the start of the app, or "Ver la introducción"). */
export function playIntro(kind: IntroKind): void {
  listeners.forEach((l) => l(kind));
}

/** The overlay listens here; returns how to stop listening. */
export function onIntro(l: Listener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/**
 * A guard: if nothing has decided within a few seconds (the overlay failed to start), the
 * home is let go rather than left black.
 */
const WAIT_AT_MOST_MS = 4000;
setTimeout(() => {
  if (introClock.value.kind === INTRO_WAIT) introClock.value = { kind: INTRO_NONE, s: 0, skip: 0 };
}, WAIT_AT_MOST_MS);
