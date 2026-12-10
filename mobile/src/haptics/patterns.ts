/**
 * Haptic patterns (Chapter 07). A pattern is a short list of pulses with
 * offsets in ms, timed to land on the visual event they belong to. Pure data.
 */
export type Pulse = { at: number; kind: 'selection' | 'light' | 'medium' | 'heavy' | 'soft' | 'rigid' | 'success' | 'warning' | 'error' };

export const PATTERNS = {
  tap: [{ at: 0, kind: 'selection' }],
  open: [{ at: 0, kind: 'light' }],
  // A soft thump as a world opens, then a light settle (AX-D073).
  districtOpen: [{ at: 0, kind: 'medium' }, { at: 240, kind: 'soft' }],
  back: [{ at: 0, kind: 'selection' }],
  reconstruct: [{ at: 0, kind: 'soft' }, { at: 180, kind: 'soft' }, { at: 360, kind: 'light' }],
  dissolve: [{ at: 0, kind: 'soft' }],
  roxi: [{ at: 0, kind: 'soft' }, { at: 220, kind: 'medium' }],
  guardian: [{ at: 0, kind: 'medium' }, { at: 420, kind: 'soft' }],
  awaken: [{ at: 0, kind: 'soft' }, { at: 900, kind: 'soft' }, { at: 2000, kind: 'medium' }, { at: 3400, kind: 'light' }],
  expand: [{ at: 0, kind: 'light' }],
  success: [{ at: 0, kind: 'success' }],
  notify: [{ at: 0, kind: 'light' }, { at: 120, kind: 'light' }],
  error: [{ at: 0, kind: 'error' }],
  longPress: [{ at: 0, kind: 'rigid' }],
  // A tiny tick under the finger as each world passes the front of the home (AX-D073).
  pass: [{ at: 0, kind: 'selection' }],
} as const satisfies Record<string, readonly Pulse[]>;

export type PatternName = keyof typeof PATTERNS;

/**
 * The same kinds on Android, as the phone's own vibration at its default
 * strength (which follows the phone's vibration setting): a number is one
 * buzz in ms, a list is wait, buzz, wait, buzz. expo-haptics plays Android
 * pulses at 12 to 20 percent strength, which a Samsung barely shows: the owner
 * felt only some of them and never the tick (10 December 2026). Short buzzes
 * keep it a tick, not a rattle.
 */
export const ANDROID_PULSES: Record<Pulse['kind'], number | readonly number[]> = {
  selection: 14,
  light: 18,
  soft: 18,
  medium: 26,
  rigid: 26,
  heavy: 38,
  success: [0, 22, 90, 32],
  warning: [0, 28, 110, 40],
  error: [0, 36, 90, 26, 70, 36],
};
