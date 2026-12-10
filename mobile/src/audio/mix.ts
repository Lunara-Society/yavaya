/**
 * Pure mixing rules (tested): which voices keep playing when a new one asks,
 * and the gain each gets under ducking.
 */
export type Voice = { id: number; priority: number; startedAt: number };

export const MAX_VOICES = 3;
export const DUCKED = 0.25;

/** Returns the voices to stop so that `incoming` can play, or null if it should be dropped. */
export function admit(active: readonly Voice[], incoming: Voice, max = MAX_VOICES): Voice[] | null {
  if (active.length < max) return [];
  const weakest = [...active].sort((a, b) => a.priority - b.priority || a.startedAt - b.startedAt)[0];
  return weakest.priority <= incoming.priority ? [weakest] : null;
}

export function effectiveGain(base: number, master: number, ducked: boolean): number {
  const g = base * master * (ducked ? DUCKED : 1);
  return Math.max(0, Math.min(1, g));
}

/** Volume steps for a linear fade over `ms` at ~60 Hz. */
export function fadeSteps(from: number, to: number, ms: number, hz = 60): number[] {
  const n = Math.max(1, Math.round((ms / 1000) * hz));
  return Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / n);
}

/** A world's own sound plays as it comes forward, but not again when the same world comes back within `gapMs` (AX-D073). */
export function shouldHear(last: { id: string; at: number } | null, id: string, now: number, gapMs: number): boolean {
  return last === null || last.id !== id || now - last.at >= gapMs;
}

/**
 * How the app's audio sits with the phone. iOS: the silent switch mutes it.
 * Android: it plays at the media volume whatever the ringer is set to, as
 * games and video apps do; with `playsInSilentMode` false, expo-audio refuses
 * every play unless the ringer is on "sound", so a phone kept on vibrate heard
 * nothing at all (owner's report, 10 December 2026). Never in the background,
 * and mixed with other apps' audio rather than stopping it.
 */
export function audioModeFor(os: string): { playsInSilentMode: boolean; interruptionMode: 'mixWithOthers'; shouldPlayInBackground: false } {
  return { playsInSilentMode: os === 'android', interruptionMode: 'mixWithOthers', shouldPlayInBackground: false };
}
