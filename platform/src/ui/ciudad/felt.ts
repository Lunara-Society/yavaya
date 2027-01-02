import { calm, isPrivate } from './where';

/**
 * What the city does is felt in the hand too, where the telephone can: a tap where it is touched, a second one when the street has a
 * name, two when a light arrives at a place, and a door that opens. So short that it is a touch and not a call. Whoever turned the
 * sound off or stopped the movement feels nothing either: a telephone that shakes on a table is heard. And nothing in the places
 * where nothing sounds (where.ts). An iPhone's browser has none of this, and nothing is missing there.
 */
const PULSES = { touch: [9], street: [9, 46, 15], place: [12, 54, 24], door: [14, 70, 8, 46, 8, 46, 8, 46, 32] } as const;

export function feel(what: keyof typeof PULSES, towards?: string): void {
  if (calm() || isPrivate(location.pathname) || (towards !== undefined && isPrivate(towards))) return;
  try { navigator.vibrate?.([...PULSES[what]]); } catch { /* It is only seen. */ }
}
