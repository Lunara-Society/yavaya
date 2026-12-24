/** How things move in the studio, and how a camera is said. Everything is a function of the moment, never of a clock: a picture comes out the same every time. */
export type Point = readonly [number, number, number];
export type View = {
  from: Point;
  to: Point;
  /** Degrees from the bottom of the picture to its top. */
  fov: number;
  roll?: number;
  /** How wide the lens is open, in metres of the set. */
  open?: number;
  /** What is sharp, when it is not what the camera looks at. */
  sharp?: Point;
};

export const clamp = (value: number, low = 0, high = 1): number => Math.max(low, Math.min(high, value));
export const mix = (a: number, b: number, part: number): number => a + (b - a) * part;
export const mixPoint = (a: Point, b: Point, part: number): Point => [mix(a[0], b[0], part), mix(a[1], b[1], part), mix(a[2], b[2], part)];
/** Where a moment is between two others, from 0 to 1. */
export const span = (t: number, from: number, until: number): number => clamp((t - from) / (until - from));

const cubic = (x1: number, y1: number, x2: number, y2: number) => {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (part: number): number => {
    if (part <= 0) return 0;
    if (part >= 1) return 1;
    let [low, high] = [0, 1];
    for (let i = 0; i < 24; i += 1) {
      const middle = (low + high) / 2;
      if (at(x1, x2, middle) < part) low = middle;
      else high = middle;
    }
    return at(y1, y2, (low + high) / 2);
  };
};
/** What arrives slows down, what leaves speeds up, and the camera does both. */
export const ease = { arrive: cubic(0.16, 1, 0.3, 1), leave: cubic(0.6, 0, 0.9, 0.35), travel: cubic(0.65, 0, 0.35, 1), glide: cubic(0.35, 0.05, 0.25, 1), settle: cubic(0.22, 1.18, 0.36, 1) } as const;

/** What falls and comes to rest: 1 at the top, 0 on the table, with one small bounce. */
export function drop(part: number): number {
  if (part <= 0) return 1;
  if (part >= 1) return 0;
  if (part < 0.62) return 1 - (part / 0.62) ** 2;
  const again = (part - 0.62) / 0.38;
  return 0.055 * 4 * again * (1 - again);
}

const RAD = Math.PI / 180;
/** Said the way one stands before something: from which side and how high, in degrees, and how far. */
export const stand = (to: Point, turn: number, tilt: number, far: number, fov: number, more: Partial<View> = {}): View => {
  const [side, up] = [turn * RAD, tilt * RAD];
  return { from: [to[0] + Math.sin(side) * Math.cos(up) * far, to[1] + Math.sin(up) * far, to[2] + Math.cos(side) * Math.cos(up) * far], to, fov, ...more };
};

/** How far to stand so that something this wide and this high is seen whole, with some air around it. */
export const far = (wide: number, high: number, fov: number, aspect: number, air = 1.12): number => (Math.max(high, wide / aspect) * air) / (2 * Math.tan((fov * RAD) / 2));

/** From one view to another, going around what is looked at as a crane does, not cutting across. */
export function between(a: View, b: View, part: number): View {
  const to = mixPoint(a.to, b.to, part);
  const arm = (view: View) => {
    const [x, y, z] = [view.from[0] - view.to[0], view.from[1] - view.to[1], view.from[2] - view.to[2]];
    const far = Math.hypot(x, y, z);
    return { far, turn: Math.atan2(x, z), tilt: Math.asin(y / far) };
  };
  const [one, two] = [arm(a), arm(b)];
  const [far, turn, tilt] = [one.far * (two.far / one.far) ** part, mix(one.turn, two.turn, part), mix(one.tilt, two.tilt, part)];
  return {
    from: [to[0] + Math.sin(turn) * Math.cos(tilt) * far, to[1] + Math.sin(tilt) * far, to[2] + Math.cos(turn) * Math.cos(tilt) * far],
    to,
    fov: mix(a.fov, b.fov, part),
    roll: mix(a.roll ?? 0, b.roll ?? 0, part),
    open: mix(a.open ?? 0, b.open ?? 0, part),
    ...(a.sharp || b.sharp ? { sharp: mixPoint(a.sharp ?? a.to, b.sharp ?? b.to, part) } : {}),
  };
}

/** A number from 0 to 1 that depends only on its seed. */
export const chance = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
