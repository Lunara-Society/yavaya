/**
 * The beat of a chest that is pushed. One clock for what is heard (assets/sound/ritmo*.mp3, made by tools/sound/beat.py with
 * these same numbers), what the two people of glass do, and what is counted on the screen.
 */

/** Pushes a minute: between the 100 and the 120 of the guidelines. */
export const BEATS = 110;
export const BEAT_S = 60 / BEATS;
/** So many pushes, and then two breaths. */
export const PUSHES = 30;
export const BREATHS = 2;
/** The chest is left alone for less than the ten seconds of the guidelines. */
const PAUSE_S = 6;
const FIRST_BREATH_S = 0.9;
const BREATH_EVERY_S = 2.4;
/** Air goes in for a second, stays an instant, and comes out by itself. */
const FILLS_S = 1;
const STAYS_S = 1.1;
const EMPTIES_S = 0.9;
/** Before the first push the hands are already back on the chest. */
const READY_S = 0.9;
const PUSHING_S = PUSHES * BEAT_S;

/** How long each sound lasts before it begins again: a minute of beats, or 30 and 2. */
export const LOOPS = { push: 60, both: PUSHING_S + PAUSE_S } as const;

export type Beat =
  | { kind: 'push'; /** Which one, from 1. */ count: number; /** 0 to 1; the chest is lowest in the middle, when it sounds. */ phase: number }
  | { kind: 'breathe'; count: number; /** How full the chest is, 0 to 1. */ air: number }
  | { kind: 'ready' };

const ease = (part: number) => { const p = Math.max(0, Math.min(1, part)); return p * p * (3 - 2 * p); };
/** How full a chest is, so many seconds after a breath began. */
export const airAt = (seconds: number): number => (seconds < 0 ? 0 : ease(seconds / FILLS_S) * (1 - ease((seconds - STAYS_S) / EMPTIES_S)));

/** What happens at a moment of the sound. */
export function beatAt(seconds: number, breaths: boolean): Beat {
  const at = seconds % (breaths ? LOOPS.both : LOOPS.push);
  if (!breaths || at < PUSHING_S - BEAT_S / 2) return { kind: 'push', count: Math.round(at / BEAT_S) + 1, phase: (at / BEAT_S + 0.5) % 1 };
  const rest = at - PUSHING_S;
  if (rest > PAUSE_S - READY_S) return { kind: 'ready' };
  const first = Math.min(BREATHS - 1, Math.max(0, Math.floor((rest - FIRST_BREATH_S) / BREATH_EVERY_S)));
  return { kind: 'breathe', count: first + 1, air: airAt(rest - FIRST_BREATH_S - first * BREATH_EVERY_S) };
}
