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
 * Whether the home's stage has settled: the 3D room drew its first real frame, or the run
 * stays in 2D. The film waits for it (AX-D080), because a room that arrives mid-film swaps
 * Roxi's body from the 2D picture to the 3D one while she is still forming.
 */
let stageSettled = false;
const stageWaiters = new Set<() => void>();

/** The stage calls this once it is settled; repeated calls change nothing. */
export function markStageSettled(): void {
  if (stageSettled) return;
  stageSettled = true;
  stageWaiters.forEach((w) => w());
  stageWaiters.clear();
}

/** Resolves when the stage has settled, or after `limitMs`, so a slow room never holds the film for long. */
export function whenStageSettled(limitMs: number): Promise<void> {
  return new Promise((resolve) => {
    if (stageSettled) {
      resolve();
      return;
    }
    const done = (): void => {
      clearTimeout(timer);
      stageWaiters.delete(done);
      resolve();
    };
    const timer = setTimeout(done, limitMs);
    stageWaiters.add(done);
  });
}

/**
 * A guard: if nothing has decided within a few seconds (the overlay failed to start), the
 * home is let go rather than left black. It sits past the overlay's own longest wait.
 */
const WAIT_AT_MOST_MS = 6000;
setTimeout(() => {
  if (introClock.value.kind === INTRO_WAIT) introClock.value = { kind: INTRO_NONE, s: 0, skip: 0 };
}, WAIT_AT_MOST_MS);
