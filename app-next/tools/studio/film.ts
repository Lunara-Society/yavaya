import type { InsideScene } from '../../src/engine/insideScene.ts';
import type { Point } from '../../src/engine/forge.ts';

/**
 * What a film is made of. A film is one file in films/: its shots, its titles and its sounds, all in seconds. The set (set.ts)
 * films it in a browser with the app's own scenes; the shoot (shoot.mjs) puts it together. How to make one: README.md.
 */

/** Where the camera is and what it sees, in the measures of the scene. */
export type View = {
  from: Point;
  to: Point;
  /** How much it takes in, in degrees from the bottom of the picture to the top. A long lens, 12, for what is small. */
  fov: number;
  /** Leans to a side, in degrees. */
  roll?: number;
  /** How wide the lens is open, in the measures of the scene: 0 has everything sharp, 0.02 only what is looked at. */
  open?: number;
  /** What is sharp, when it is not what the camera looks at. */
  sharp?: Point;
};

export type Shot = {
  name: string;
  /** Which machine is on the set: the name of its file in src/engine, without "inside". On 'water' there is nothing. */
  stage: 'tap' | 'toilet' | 'gas' | 'water';
  seconds: number;
  /** For how long the scene has been working when the shot starts. */
  warm?: number;
  camera: (t: number) => View;
  /** What happens, and when, from the start of the shot. What is before 0 has already happened when it starts. */
  acts?: readonly (readonly [number, (scene: InsideScene) => void])[];
  /** Where the big lamp is, -1 to 1 to each side. */
  light?: (t: number) => readonly [number, number];
  /** How much light there is, 1 being the studio's. */
  dim?: (t: number) => number;
};

export type Title = {
  text: string;
  at: number;
  until: number;
  /** Its middle, from 0 at the top to 1 at the bottom, and its height as a part of the picture's. */
  y: number;
  high: number;
  /** Behind what stands on the set, or in front of everything. */
  where?: 'behind' | 'front';
  voice?: 'display' | 'plain';
  color?: string;
  /** How it goes: it leaves quickly, or the cut takes it. */
  leaves?: 'up' | 'cut';
};

/** One sound, by the name of its player in sound.py. */
export type Cue = { at: number; play: string } & Readonly<Record<string, number | string>>;

export type Film = {
  name: string;
  size: readonly [number, number];
  fps: number;
  shots: readonly Shot[];
  titles: readonly Title[];
  cues: readonly Cue[];
  /** One of the pieces is changed for a new one: the old one goes out to the left, the new one comes in from the right, and is there at `until`. */
  swaps?: readonly { part: string; at: number; until: number }[];
  /** Our name, in the owner's own gold letters, over the water: its middle and its width as parts of the picture. It lights up like a lamp. */
  sign?: { at: number; until: number; y: number; wide: number };
  /** When a drop lets go of the tap. */
  drips?: readonly number[];
};

/** How far to a side a piece is while it is changed. */
const OUT = 1.1;
export function swapped({ at, until }: { at: number; until: number }, now: number): number {
  const part = (now - at) / (until - at);
  if (part <= 0 || part >= 1) return 0;
  return part < 0.45 ? -OUT * ease.leave(part / 0.45) : OUT * (1 - ease.arrive((part - 0.45) / 0.55));
}

/** How lit our name is: a lamp that takes a moment. */
export const lit = ({ at, until }: { at: number; until: number }, now: number) => (now < at || now >= until ? 0 : 1 - (1 - Math.min(1, (now - at) / 0.5)) ** 3);

/* How things move. What arrives slows down; what leaves speeds up; the camera does both. */
const cubic = (x1: number, y1: number, x2: number, y2: number) => {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (part: number) => {
    if (part <= 0) return 0;
    if (part >= 1) return 1;
    let [low, high] = [0, 1];
    Array.from({ length: 30 }).forEach(() => { const middle = (low + high) / 2; if (at(x1, x2, middle) < part) low = middle; else high = middle; });
    return at(y1, y2, (low + high) / 2);
  };
};
export const ease = { arrive: cubic(0.16, 1, 0.3, 1), leave: cubic(0.6, 0, 0.9, 0.35), travel: cubic(0.65, 0, 0.35, 1), glide: cubic(0.3, 0, 0.2, 1), even: (part: number) => Math.max(0, Math.min(1, part)) } as const;

const mix = (a: number, b: number, part: number) => a + (b - a) * part;
const mixPoint = (a: Point, b: Point, part: number): Point => [mix(a[0], b[0], part), mix(a[1], b[1], part), mix(a[2], b[2], part)];
/** From one view to another. The camera goes around what it looks at, as a crane does, and does not cut across. */
export function between(a: View, b: View, part: number): View {
  const to = mixPoint(a.to, b.to, part);
  const arm = (view: View) => { const [x, y, z] = view.from.map((value, i) => value - view.to[i]!) as unknown as Point; const far = Math.hypot(x, y, z); return { far, turn: Math.atan2(x, z), tilt: Math.asin(y / far) }; };
  const [one, two] = [arm(a), arm(b)];
  const [far, turn, tilt] = [one.far * (two.far / one.far) ** part, mix(one.turn, two.turn, part), mix(one.tilt, two.tilt, part)];
  return {
    from: [to[0] + Math.sin(turn) * Math.cos(tilt) * far, to[1] + Math.sin(tilt) * far, to[2] + Math.cos(turn) * Math.cos(tilt) * far],
    to, fov: mix(a.fov, b.fov, part), roll: mix(a.roll ?? 0, b.roll ?? 0, part), open: mix(a.open ?? 0, b.open ?? 0, part),
    ...(a.sharp || b.sharp ? { sharp: mixPoint(a.sharp ?? a.to, b.sharp ?? b.to, part) } : {}),
  };
}
/** The camera at each moment: `[seconds, view, how it gets there]`. */
export const move = (...keys: readonly (readonly [number, View, ((part: number) => number)?])[]) => (t: number): View => {
  const next = keys.findIndex(([at]) => at > t);
  if (next === 0) return keys[0]![1];
  if (next < 0) return keys[keys.length - 1]![1];
  const [[start, a], [end, b, how = ease.travel]] = [keys[next - 1]!, keys[next]!];
  return between(a, b, how((t - start) / (end - start)));
};
/** A view said the way one stands before something: at what, from which side and how high, in degrees, and how far. */
export const stand = (to: Point, turn: number, tilt: number, far: number, fov: number, more: Partial<View> = {}): View => {
  const [side, up] = [turn, tilt].map((degrees) => (degrees * Math.PI) / 180) as [number, number];
  return { from: [to[0] + Math.sin(side) * Math.cos(up) * far, to[1] + Math.sin(up) * far, to[2] + Math.cos(side) * Math.cos(up) * far], to, fov, ...more };
};
