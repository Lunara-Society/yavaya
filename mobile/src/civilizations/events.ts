import type { CivilizationId } from './registry.ts';

/**
 * One event line for the fifteen civilizations (Omnis II, "unified district
 * registry and event architecture"). The ring, the 3D worlds, Roxi's body and
 * Roxi Core all speak through it, so a district opened by a tap, by Search or
 * by Roxi is the same event, and everything that should react does.
 *
 * Events describe what happened in the app. None of them is a listing, a
 * person or a count of anything that did not happen.
 */
export type CivEvent =
  /** A civilization came to the front of the ring (touch or Roxi). */
  | { type: 'focus'; id: CivilizationId; by: 'member' | 'roxi' }
  /** A civilization was opened. */
  | { type: 'open'; id: CivilizationId; by: 'member' | 'roxi' | 'search' }
  /** Real activity arrived from the live feed: counts per civilization, last 24 hours. */
  | { type: 'activity'; counts: Partial<Record<CivilizationId, number>> }
  /** Roxi does something with a civilization's world. */
  | { type: 'roxi'; act: RoxiAct; id: CivilizationId | null };

/**
 * What Roxi can do with a world (Omnis II, "Roxi integration"): look at it,
 * call it to her, hold it, turn it to examine it, present it to the member,
 * let it go back, and acknowledge.
 */
export type RoxiAct = 'look' | 'summon' | 'hold' | 'examine' | 'present' | 'release' | 'acknowledge';

type Listener = (e: CivEvent) => void;
const listeners = new Set<Listener>();
/** The last few events, so a screen mounted a moment later can catch up (and tests can read them). */
const RECENT = 32;
const recent: CivEvent[] = [];

export function emitCiv(e: CivEvent): void {
  recent.push(e);
  if (recent.length > RECENT) recent.shift();
  [...listeners].forEach((l) => {
    try {
      l(e);
    } catch {
      /* one listener's fault never stops the others */
    }
  });
}

/** Listen; returns the function that stops listening. */
export function onCiv(l: Listener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function recentCiv(): readonly CivEvent[] {
  return [...recent];
}

/**
 * A summon Roxi was asked for while the home was not on screen ("llévame a Campo" on her own
 * screen): the home takes it when it next appears, turns that world to her and opens it.
 */
let summon: CivilizationId | null = null;
export function requestSummon(id: CivilizationId): void {
  summon = id;
  emitCiv({ type: 'roxi', act: 'summon', id });
}
export function takeSummon(): CivilizationId | null {
  const id = summon;
  summon = null;
  return id;
}
