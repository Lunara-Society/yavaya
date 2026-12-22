/**
 * How every letter is written by hand: its strokes, in order and in the direction the hand goes, as they are taught here
 * ("letra de molde"). Measured from the line one writes on: 1 is as tall as an "a", 1.9 as tall as a capital, and what
 * hangs goes below 0.
 */
export type Dot = readonly [x: number, y: number];
export type Stroke = readonly Dot[];
export type Shape = { strokes: readonly Stroke[]; /** How much room it takes on the line. */ wide: number };

const DEGREES = Math.PI / 180;
/** One point every so many degrees: smooth at any size a phone has. */
const EVERY = 9;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Part of an oval, from one angle to another: 0 is right, 90 is up, and growing goes against the clock. */
const bend = (x: number, y: number, rx: number, ry: number, from: number, to: number): Stroke => {
  const steps = Math.max(2, Math.round(Math.abs(to - from) / EVERY));
  return range(steps + 1).map((i): Dot => { const a = (from + ((to - from) * i) / steps) * DEGREES; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
};
/** One after the other without lifting the finger. */
const go = (...parts: readonly (Dot | Stroke)[]): Stroke => parts.flatMap((part) => (typeof part[0] === 'number' ? [part as Dot] : (part as Stroke)));
const shape = (wide: number, ...strokes: readonly Stroke[]): Shape => ({ wide, strokes });
/** A dot is a very short stroke: touching it is enough. */
const dot = (x: number, y: number): Stroke => [[x, y], [x, y - 0.02]];

const TALL = 1.9;
const HANGS = -0.85;
const ROUND = bend(0.5, 0.5, 0.5, 0.5, 38, 398);
const accent = (x: number): Stroke => [[x + 0.24, 1.72], [x - 0.02, 1.36]];
const tilde = (x: number, y: number, wide: number): Stroke => range(13).map((i): Dot => [x + (i / 12) * wide, y + Math.sin((i / 12) * Math.PI * 2) * 0.1 + (i / 12) * 0.04]);
const N: readonly Stroke[] = [[[0, 1], [0, 0]], go([0, 0.52], bend(0.43, 0.56, 0.43, 0.44, 172, 0), [0.86, 0])];
const I: Stroke = [[0, 1], [0, 0]];
const U: readonly Stroke[] = [go([0, 1], bend(0.42, 0.44, 0.42, 0.44, 180, 360), [0.84, 1]), [[0.84, 1], [0.84, 0]]];
const STEM: Stroke = [[0, TALL], [0, 0]];
const CAPITAL_N: readonly Stroke[] = [STEM, [[0, TALL], [1.2, 0], [1.2, TALL]]];
const BOWL: Stroke = go([0, TALL], [0.52, TALL], bend(0.52, 1.4, 0.5, 0.5, 90, -90), [0, 0.9]);

const SMALL: Record<string, Shape> = {
  a: shape(1, ROUND, [[1, 1], [1, 0]]),
  b: shape(1, STEM, bend(0.5, 0.5, 0.5, 0.5, 180, -180)),
  c: shape(0.86, bend(0.5, 0.5, 0.5, 0.5, 42, 318)),
  d: shape(1, ROUND, [[1, TALL], [1, 0]]),
  e: shape(1, go([0.02, 0.52], [0.99, 0.52], bend(0.5, 0.5, 0.5, 0.5, 3, 318))),
  f: shape(0.72, go(bend(0.6, 1.5, 0.3, 0.38, 42, 180), [0.3, 0]), [[0, 1], [0.68, 1]]),
  g: shape(1, ROUND, go([1, 1], [1, -0.4], bend(0.5, -0.4, 0.5, 0.45, 0, -150))),
  h: shape(0.86, STEM, N[1]!),
  i: shape(0, I, dot(0, 1.5)),
  j: shape(0.36, go([0.36, 1], [0.36, -0.42], bend(0, -0.42, 0.36, 0.42, 0, -118)), dot(0.36, 1.5)),
  k: shape(0.8, STEM, [[0.74, 1], [0, 0.36]], [[0.24, 0.57], [0.8, 0]]),
  l: shape(0, STEM),
  m: shape(1.36, I, go([0, 0.6], bend(0.34, 0.62, 0.34, 0.38, 172, 0), [0.68, 0]), go([0.68, 0.6], bend(1.02, 0.62, 0.34, 0.38, 172, 0), [1.36, 0])),
  n: shape(0.86, ...N),
  'ñ': shape(0.86, ...N, tilde(0.08, 1.4, 0.7)),
  o: shape(1, bend(0.5, 0.5, 0.5, 0.5, 90, 450)),
  p: shape(1, [[0, 1], [0, HANGS]], bend(0.5, 0.5, 0.5, 0.5, 180, -180)),
  q: shape(1, ROUND, [[1, 1], [1, HANGS]]),
  r: shape(0.6, I, go([0, 0.5], bend(0.42, 0.5, 0.42, 0.5, 172, 62))),
  s: shape(0.8, go(bend(0.41, 0.75, 0.34, 0.25, 28, 270), bend(0.41, 0.25, 0.39, 0.25, 90, -152))),
  t: shape(0.78, go([0.3, 1.6], [0.3, 0.3], bend(0.58, 0.3, 0.28, 0.3, 180, 300)), [[0, 1], [0.74, 1]]),
  u: shape(0.84, ...U),
  v: shape(0.84, [[0, 1], [0.42, 0], [0.84, 1]]),
  w: shape(1.28, [[0, 1], [0.32, 0], [0.64, 0.9], [0.96, 0], [1.28, 1]]),
  x: shape(0.8, [[0, 1], [0.8, 0]], [[0.8, 1], [0, 0]]),
  y: shape(0.86, [[0, 1], [0.44, 0.04]], [[0.86, 1], [0.08, HANGS]]),
  z: shape(0.8, [[0, 1], [0.8, 1], [0, 0], [0.8, 0]]),
};
const CAPITALS: Record<string, Shape> = {
  A: shape(1.4, [[0.7, TALL], [0, 0]], [[0.7, TALL], [1.4, 0]], [[0.25, 0.68], [1.15, 0.68]]),
  B: shape(1.06, STEM, go([0, TALL], [0.5, TALL], bend(0.5, 1.45, 0.46, 0.45, 90, -90), [0, 1]), go([0, 1], [0.54, 1], bend(0.54, 0.5, 0.52, 0.5, 90, -90), [0, 0])),
  C: shape(1.36, bend(0.8, 0.95, 0.8, 0.95, 46, 314)),
  D: shape(1.26, STEM, go([0, TALL], [0.42, TALL], bend(0.42, 0.95, 0.84, 0.95, 90, -90), [0, 0])),
  E: shape(1, STEM, [[0, TALL], [1, TALL]], [[0, 1], [0.84, 1]], [[0, 0], [1, 0]]),
  F: shape(1, STEM, [[0, TALL], [1, TALL]], [[0, 1], [0.84, 1]]),
  G: shape(1.56, go(bend(0.8, 0.95, 0.8, 0.95, 46, 352), [0.86, 0.84])),
  H: shape(1.2, STEM, [[1.2, TALL], [1.2, 0]], [[0, 1], [1.2, 1]]),
  I: shape(0, STEM),
  J: shape(0.82, go([0.82, TALL], [0.82, 0.46], bend(0.41, 0.46, 0.41, 0.46, 0, -165))),
  K: shape(1.14, STEM, [[1.06, TALL], [0, 0.78]], [[0.38, 1.18], [1.14, 0]]),
  L: shape(1, [[0, TALL], [0, 0], [1, 0]]),
  M: shape(1.5, STEM, [[0, TALL], [0.75, 0.66], [1.5, TALL], [1.5, 0]]),
  N: shape(1.2, ...CAPITAL_N),
  'Ñ': shape(1.2, ...CAPITAL_N, tilde(0.2, 2.2, 0.8)),
  O: shape(1.6, bend(0.8, 0.95, 0.8, 0.95, 90, 450)),
  P: shape(1.02, STEM, BOWL),
  Q: shape(1.66, bend(0.8, 0.95, 0.8, 0.95, 90, 450), [[1.02, 0.5], [1.66, -0.12]]),
  R: shape(1.12, STEM, BOWL, [[0.5, 0.9], [1.12, 0]]),
  S: shape(1.14, go(bend(0.58, 1.43, 0.5, 0.47, 30, 270), bend(0.58, 0.48, 0.56, 0.48, 90, -155))),
  T: shape(1.3, [[0, TALL], [1.3, TALL]], [[0.65, TALL], [0.65, 0]]),
  U: shape(1.2, go([0, TALL], bend(0.6, 0.6, 0.6, 0.6, 180, 360), [1.2, TALL])),
  V: shape(1.3, [[0, TALL], [0.65, 0], [1.3, TALL]]),
  W: shape(1.8, [[0, TALL], [0.45, 0], [0.9, 1.5], [1.35, 0], [1.8, TALL]]),
  X: shape(1.2, [[0, TALL], [1.2, 0]], [[1.2, TALL], [0, 0]]),
  Y: shape(1.2, [[0, TALL], [0.6, 0.95]], [[1.2, TALL], [0.6, 0.95], [0.6, 0]]),
  Z: shape(1.2, [[0, TALL], [1.2, TALL], [0, 0], [1.2, 0]]),
};
const lifted = (stroke: Stroke, by: number, across = 0): Stroke => stroke.map(([x, y]): Dot => [x + across, y + by]);
const with_ = (base: Shape, ...marks: readonly Stroke[]): Shape => ({ ...base, strokes: [...base.strokes, ...marks] });
const MARKED: Record<string, Shape> = {
  'á': with_(SMALL.a!, accent(0.42)), 'é': with_(SMALL.e!, accent(0.42)), 'í': shape(0, I, accent(-0.08)), 'ó': with_(SMALL.o!, accent(0.42)), 'ú': with_(SMALL.u!, accent(0.34)), 'ü': with_(SMALL.u!, dot(0.18, 1.45), dot(0.66, 1.45)),
  'Á': with_(CAPITALS.A!, lifted(accent(0.62), 0.78)), 'É': with_(CAPITALS.E!, lifted(accent(0.42), 0.78)), 'Í': with_(CAPITALS.I!, lifted(accent(-0.08), 0.78)), 'Ó': with_(CAPITALS.O!, lifted(accent(0.72), 0.78)), 'Ú': with_(CAPITALS.U!, lifted(accent(0.52), 0.78)),
};
const SHAPES: Record<string, Shape> = { ...SMALL, ...CAPITALS, ...MARKED };

/** A letter, or null for what is not one: a space, a sign, a letter of another language. */
export const shapeOf = (letter: string): Shape | null => (Object.hasOwn(SHAPES, letter) ? SHAPES[letter]! : null);
export const LETTERS = Object.keys(SHAPES);

/** ---- On the slab ---- */
/** What is written, as strokes in the slab's own measure: 0 to 1 across, 0 to `tall` up. */
export type Writing = {
  strokes: readonly Stroke[];
  tall: number;
  /** Half as wide as the groove is. */
  thick: number;
  /** The lines one writes on: the one the letters stand on, and how tall an "a" is. */
  lines: readonly [base: number, body: number];
};
const BETWEEN = 0.5;
const SPACE = 0.7;
/** What stays free around: for the height of an "a", and never less than this much of the slab. */
const MARGIN = 0.4;
const LEAST = 0.065;
/** Half of a groove, for a letter that is 1 tall. */
const THICK = 0.13;

/** Something written on one slab, as large as it can be on another. */
export function fitted(strokes: readonly Stroke[], tall: number): { strokes: readonly Stroke[]; /** How much larger it is now. */ by: number } {
  const dots = strokes.flat();
  if (dots.length === 0) return { strokes, by: 1 };
  const [xs, ys] = [dots.map(([x]) => x), dots.map(([, y]) => y)];
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const by = Math.min((1 - LEAST * 3) / Math.max(right - left, LEAST), (tall - LEAST * 3) / Math.max(high - low, LEAST));
  const [mx, my] = [(left + right) / 2, (low + high) / 2];
  return { by, strokes: strokes.map((stroke) => stroke.map(([x, y]): Dot => [0.5 + (x - mx) * by, tall / 2 + (y - my) * by])) };
}

/** A word laid out on a slab that is `tall` times as high as it is wide, as large as it can be. */
export function write(text: string, tall: number): Writing {
  const line = [...text].reduce<{ at: number; strokes: Stroke[] }>(({ at, strokes }, letter) => {
    const found = shapeOf(letter);
    if (!found) return { at: at + SPACE, strokes };
    return { at: at + found.wide + BETWEEN, strokes: [...strokes, ...found.strokes.map((stroke) => lifted(stroke, 0, at))] };
  }, { at: 0, strokes: [] });
  const wide = Math.max(0, line.at - BETWEEN);
  const heights = line.strokes.flat().map(([, y]) => y);
  const [bottom, top] = [Math.min(0, ...heights), Math.max(1, ...heights)];
  const scale = Math.min(1 / (wide + MARGIN * 2), (1 - LEAST * 2) / Math.max(wide, 1e-6), tall / (top - bottom + MARGIN * 2), (tall - LEAST) / (top - bottom));
  const [left, base] = [0.5 - (wide * scale) / 2, tall / 2 - ((top + bottom) / 2) * scale];
  return { tall, thick: THICK * scale, lines: [base, base + scale], strokes: line.strokes.map((stroke) => stroke.map(([x, y]): Dot => [left + x * scale, base + y * scale])) };
}
