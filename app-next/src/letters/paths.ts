import type { Dot, Stroke } from './shapes.ts';

/**
 * A line drawn for the screen (an SVG path) as strokes a finger or gold can follow. It knows what our drawings use: moves,
 * lines, curves, arcs and closing, each from the corner of the page or from where the pen is.
 */

/** One command and what follows it. Matches "M24 5" and "a13 13 0 0 1-26 0"; rejects "e5". Tester: https://regex101.com/?flavor=javascript&flags=gi&regex=%28%5Bmlhvcsqaz%5D%29%28%5B%5Emlhvcsqaz%5D*%29 */
const COMMAND = /([mlhvcsqaz])([^mlhvcsqaz]*)/gi;
/** A number, also when nothing parts it from the one before. Matches "-26" and ".5" in "1-26.5"; rejects "-". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=-%3F%28%3F%3A%5Cd%2B%5C.%3F%5Cd*%7C%5C.%5Cd%2B%29 */
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)/g;
/** How many numbers each command takes at a time. */
const TAKES: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, a: 7, z: 0 };
/** Into how many pieces a curve is cut, and how much of a turn one piece of an arc is. */
const PIECES = 12;
const TURN = Math.PI / 16;
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

type Pen = { at: Dot; from: Dot; /** Where the last curve was pulled from: the next one goes on smoothly. */ pull: Dot | null; strokes: Dot[][] };

const cubic = (a: Dot, b: Dot, c: Dot, d: Dot): Dot[] => range(PIECES).map((i) => {
  const t = i / PIECES;
  const u = 1 - t;
  const [A, B, C, D] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [a[0] * A + b[0] * B + c[0] * C + d[0] * D, a[1] * A + b[1] * B + c[1] * C + d[1] * D];
});

/** An arc of a circle that starts and ends where it is told (ours are never ovals turned round). */
function arc([x0, y0]: Dot, [x1, y1]: Dot, r: number, large: boolean, sweep: boolean): Dot[] {
  const [mx, my, dx, dy] = [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0];
  const long = Math.hypot(dx, dy);
  const radius = Math.max(r, long / 2);
  const off = Math.sqrt(Math.max(0, radius * radius - (long * long) / 4)) * (large === sweep ? -1 : 1);
  const [cx, cy] = [mx - (dy / long) * off, my + (dx / long) * off];
  const [from, to] = [Math.atan2(y0 - cy, x0 - cx), Math.atan2(y1 - cy, x1 - cx)];
  const whole = Math.PI * 2;
  const turn = sweep ? (((to - from) % whole) + whole) % whole : -((((from - to) % whole) + whole) % whole);
  const steps = Math.max(2, Math.ceil(Math.abs(turn) / TURN));
  return range(steps).map((i): Dot => (i === steps ? [x1, y1] : [cx + Math.cos(from + (turn * i) / steps) * radius, cy + Math.sin(from + (turn * i) / steps) * radius]));
}

function draw(pen: Pen, command: string, n: readonly number[]): Pen {
  const kind = command.toLowerCase();
  const [ox, oy] = command === kind ? pen.at : [0, 0];
  const place = (i: number): Dot => [ox + n[i]!, oy + n[i + 1]!];
  const to = (dots: readonly Dot[], pull: Dot | null = null): Pen => ({ ...pen, at: dots.at(-1)!, pull, strokes: [...pen.strokes.slice(0, -1), [...pen.strokes.at(-1)!, ...dots]] });
  const draws: Record<string, () => Pen> = {
    m: () => ({ at: place(0), from: place(0), pull: null, strokes: [...pen.strokes, [place(0)]] }),
    l: () => to([place(0)]),
    h: () => to([[ox + n[0]!, pen.at[1]]]),
    v: () => to([[pen.at[0], oy + n[0]!]]),
    c: () => to(cubic(pen.at, place(0), place(2), place(4)), place(2)),
    s: () => { const first: Dot = pen.pull ? [2 * pen.at[0] - pen.pull[0], 2 * pen.at[1] - pen.pull[1]] : pen.at; return to(cubic(pen.at, first, place(0), place(2)), place(0)); },
    a: () => to(arc(pen.at, place(5), n[0]!, n[3] === 1, n[4] === 1)),
    z: () => to([pen.from]),
  };
  return draws[kind]!();
}

/** In parts, each with as many numbers as its command takes: "M1 2 3 4" is a move and then a line. */
function partsOf(command: string, numbers: readonly number[]): ReadonlyArray<readonly [string, readonly number[]]> {
  const takes = TAKES[command.toLowerCase()]!;
  if (takes === 0) return [[command, []]];
  return range(Math.floor(numbers.length / takes)).map((i) => {
    const goesOn = i > 1 && command.toLowerCase() === 'm';
    const line = command === 'm' ? 'l' : 'L';
    return [goesOn ? line : command, numbers.slice((i - 1) * takes, i * takes)] as const;
  });
}

/** Two places that are one. */
const SAME = 1e-6;
export function strokesOf(path: string): Stroke[] {
  const pen = [...path.matchAll(COMMAND)]
    .flatMap(([, command = '', rest = '']) => partsOf(command, (rest.match(NUMBER) ?? []).map(Number)))
    .reduce<Pen>((now, [command, numbers]) => draw(now, command, numbers), { at: [0, 0], from: [0, 0], pull: null, strokes: [] });
  return pen.strokes.map((stroke) => stroke.filter((dot, i) => i === 0 || Math.hypot(dot[0] - stroke[i - 1]![0], dot[1] - stroke[i - 1]![1]) > SAME)).filter(({ length }) => length > 1);
}
