/** The rescue call's clock (Rescue.tsx): when it rings, and whether one that was asked for before the app closed is ringing now. */
export type Asked = { who: string; at: number | null };

const MINUTE = 60_000;
/** A phone rings about this long before it gives up. */
export const RINGS_FOR = 24_000;
/** Somebody who pulls the phone out late still finds the call, not an empty screen. */
const STILL_CALLING = 3 * MINUTE;

export const callAt = (now: number, minutes: number): number => now + minutes * MINUTE;
export type State = 'none' | 'waiting' | 'ringing' | 'gone';

export function stateOf(asked: Asked, now: number): State {
  if (asked.at === null) return 'none';
  if (now < asked.at) return 'waiting';
  return now - asked.at <= STILL_CALLING ? 'ringing' : 'gone';
}

/** The time on a call: 0:07, 12:40. */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
/** What stands in for a photo: "Mi hermana" is MH, "Mamá" is M. */
export const initials = (name: string): string => name.trim().split(' ').filter(Boolean).slice(0, 2).map((word) => word[0]!.toUpperCase()).join('');
