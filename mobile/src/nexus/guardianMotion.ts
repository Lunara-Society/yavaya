/* eslint-disable ts-patterns/no-magic-numbers -- a keyframe table: degrees of the wings, points of lift, shares of glow, and milliseconds */
/**
 * The Guardian's behaviours (Chapter 20). It moves only when something
 * happens, never on a loop: it materializes and unfolds its wings when it
 * first appears, beats once and glows when an action succeeds, and sends a
 * golden charge when Roxi is summoned or starts listening. Each behaviour
 * ends exactly at rest, and the same behaviour is not repeated inside its
 * cooldown, so a burst of events never turns into constant motion. Pure
 * (tested): the component (Guardian.tsx) only plays these keyframes.
 */
export type GuardianEvent = 'awaken' | 'confirm' | 'transmit';

/** One step: go to this value over this many milliseconds. */
export type Key = readonly [value: number, ms: number];
export type Motion = { wing: readonly Key[]; lift: readonly Key[]; glow: readonly Key[] };

/** Wings folded against the body, where the awakening starts. */
export const FOLDED_DEG = 16;

export const MOTION: Readonly<Record<GuardianEvent, Motion>> = {
  // Optical reconstruction, then the wings open past rest and settle.
  awaken: {
    wing: [[FOLDED_DEG, 0], [FOLDED_DEG, 420], [-5, 520], [0, 380]],
    lift: [[4, 0], [0, 900]],
    glow: [[0, 0], [0.9, 500], [0, 700]],
  },
  // One full beat and a short gold pulse: the action went through.
  confirm: {
    wing: [[-8, 160], [3, 220], [0, 260]],
    lift: [[-3, 160], [0, 420]],
    glow: [[1, 140], [0, 620]],
  },
  // A lift toward Roxi and a charge of gold leaving it.
  transmit: {
    wing: [[5, 220], [-4, 260], [0, 300]],
    lift: [[-5, 260], [0, 520]],
    glow: [[0.7, 120], [1, 260], [0, 600]],
  },
};

export const COOLDOWN_MS: Readonly<Record<GuardianEvent, number>> = { awaken: 60_000, confirm: 1200, transmit: 1800 };

export const durationOf = (keys: readonly Key[]): number => keys.reduce((t, [, ms]) => t + ms, 0);

/** Whether this behaviour may play now, given when it last played; updates `last` when it may. */
export function admit(event: GuardianEvent, last: Partial<Record<GuardianEvent, number>>, now: number): boolean {
  const at = last[event];
  if (at !== undefined && now - at < COOLDOWN_MS[event]) return false;
  Object.assign(last, { [event]: now });
  return true;
}

type Listener = (e: GuardianEvent) => void;
const listeners = new Set<Listener>();

/** Tell every Guardian on screen that something happened. */
export function emitGuardian(e: GuardianEvent): void {
  listeners.forEach((l) => l(e));
}

export function onGuardian(l: Listener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
