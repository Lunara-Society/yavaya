/**
 * The photo of a paper, made into the paper: where its four corners are, the paper seen from the front, and its background white
 * again. All of it is arithmetic on the telephone of whoever makes it (docs/roxi/PAPERS.md): no photo leaves it.
 */
export type Point = readonly [x: number, y: number];
/** Top left, top right, bottom right, bottom left. */
export type Corners = readonly [Point, Point, Point, Point];
export type Dots = { data: Uint8ClampedArray; width: number; height: number };
export const LOOKS = ['clean', 'ink', 'photo'] as const;
export type Look = (typeof LOOKS)[number];

export const WHOLE = (width: number, height: number): Corners => [[0, 0], [width, 0], [width, height], [0, height]];
const far = ([ax, ay]: Point, [bx, by]: Point): number => Math.hypot(ax - bx, ay - by);

/** How large the paper is once it is straight: as many dots as its longest sides had, and never more than `most`. */
export function sizeOf([a, b, c, d]: Corners, most: number): { width: number; height: number } {
  const [width, height] = [Math.max(far(a, b), far(d, c), 1), Math.max(far(a, d), far(b, c), 1)];
  const k = Math.min(1, most / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** From a place on the straight paper to its place on the photo: eight numbers, from the four corners. */
function eight(corners: Corners, width: number, height: number): readonly number[] {
  const flat: readonly Point[] = [[0, 0], [width, 0], [width, height], [0, height]];
  const rows: number[][] = flat.flatMap(([x, y], i) => { const [u, v] = corners[i]!; return [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]; });
  for (let i = 0; i < 8; i += 1) {
    let best = i;
    for (let r = i + 1; r < 8; r += 1) if (Math.abs(rows[r]![i]!) > Math.abs(rows[best]![i]!)) best = r;
    [rows[i], rows[best]] = [rows[best]!, rows[i]!];
    const pivot = rows[i]![i]! || 1e-9;
    for (let k = i; k < 9; k += 1) rows[i]![k]! /= pivot;
    for (let r = 0; r < 8; r += 1) { const by = rows[r]![i]!; if (r !== i && by) for (let k = i; k < 9; k += 1) rows[r]![k]! -= by * rows[i]![k]!; }
  }
  return rows.map((row) => row[8]!);
}

/** The paper seen from the front. Each dot is the mix of the four that surround its place on the photo. */
export function straighten(photo: Dots, corners: Corners, width: number, height: number): Dots {
  const [a, b, c, d, e, f, g, h] = eight(corners, width, height) as [number, number, number, number, number, number, number, number];
  const out = new Uint8ClampedArray(width * height * 4);
  const { data, width: wide, height: tall } = photo;
  for (let y = 0, to = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1, to += 4) {
      const [px, py] = [x + 0.5, y + 0.5];
      const w = g * px + h * py + 1;
      const u = Math.min(wide - 1.001, Math.max(0, (a * px + b * py + c) / w - 0.5));
      const v = Math.min(tall - 1.001, Math.max(0, (d * px + e * py + f) / w - 0.5));
      const [u0, v0] = [Math.floor(u), Math.floor(v)];
      const [fu, fv] = [u - u0, v - v0];
      const at = (v0 * wide + u0) * 4;
      const below = at + wide * 4;
      for (let k = 0; k < 3; k += 1) out[to + k] = (data[at + k]! * (1 - fu) + data[at + 4 + k]! * fu) * (1 - fv) + (data[below + k]! * (1 - fu) + data[below + 4 + k]! * fu) * fv;
      out[to + 3] = 255;
    }
  }
  return { data: out, width, height };
}

/** The light of each square of the page: what the empty paper is like there, with the shadow of the hand and of the telephone. */
const SQUARES = 50;
/** What is brighter than most of its square, and not the one dot that shines. */
const PAPER_AT = 0.86;
function lightOf({ data, width, height }: Dots): { across: number; down: number; light: Float32Array } {
  const side = Math.max(8, Math.ceil(Math.max(width, height) / SQUARES));
  const [across, down] = [Math.ceil(width / side), Math.ceil(height / side)];
  const raw = new Float32Array(across * down * 3);
  const seen = new Uint32Array(256);
  for (let row = 0; row < down; row += 1) for (let col = 0; col < across; col += 1) for (let k = 0; k < 3; k += 1) {
    seen.fill(0);
    let count = 0;
    for (let y = row * side; y < Math.min(height, (row + 1) * side); y += 2) for (let x = col * side; x < Math.min(width, (col + 1) * side); x += 2) { seen[data[(y * width + x) * 4 + k]!]! += 1; count += 1; }
    let [sum, value] = [0, 255];
    for (let v = 0; v < 256; v += 1) { sum += seen[v]!; if (sum >= count * PAPER_AT) { value = v; break; } }
    raw[(row * across + col) * 3 + k] = value;
  }
  // A square that is all ink (a stamp, a photo) takes the light of those around it: the paper does not change so fast.
  const light = new Float32Array(raw.length);
  for (let row = 0; row < down; row += 1) for (let col = 0; col < across; col += 1) for (let k = 0; k < 3; k += 1) {
    const near: number[] = [];
    for (let y = Math.max(0, row - 1); y <= Math.min(down - 1, row + 1); y += 1) for (let x = Math.max(0, col - 1); x <= Math.min(across - 1, col + 1); x += 1) near.push(raw[(y * across + x) * 3 + k]!);
    near.sort((p, q) => p - q);
    light[(row * across + col) * 3 + k] = Math.max(40, near[Math.floor(near.length * 0.55)]!);
  }
  return { across, down, light };
}

/**
 * An identity card has a face on it: whitened, the face would be lost. This is how much longer than high they all are (ISO/IEC
 * 7810, ID-1), with what a leaning telephone changes. A legal sheet is almost as long, but it is photographed standing, and a
 * card lying: whoever has it otherwise says so.
 */
const [CARD, LEANING] = [85.6 / 53.98, 0.14];
export const isCard = ([a, b, c, d]: Corners): boolean => Math.abs((far(a, b) + far(d, c)) / (far(a, d) + far(b, c)) / CARD - 1) < LEANING;

/** The photo as it is, only brought to daylight: all its colours grow alike, so none of them changes. */
function lit({ data, width, height }: Dots): void {
  const seen = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 16) seen[Math.max(data[i]!, data[i + 1]!, data[i + 2]!)]! += 1;
  let [sum, top] = [0, 255];
  for (let v = 0; v < 256; v += 1) { sum += seen[v]!; if (sum >= ((width * height) / 4) * 0.97) { top = v; break; } }
  const k = Math.min(2.4, 248 / Math.max(1, top));
  if (k > 1) for (let i = 0; i < data.length; i += 1) if (i % 4 !== 3) data[i] = data[i]! * k;
}

/** White paper, without its shadows. "ink" is for text alone: black on white, small and easy to print. Changes what it is given. */
export function clean(page: Dots, look: Look): Dots {
  if (look === 'photo') { lit(page); return page; }
  const { data, width, height } = page;
  const { across, down, light } = lightOf(page);
  /** The paper goes a little past white, so that its grain is not seen; the ink goes darker. */
  const curve = Uint8ClampedArray.from({ length: 512 }, (_, v) => { const x = Math.min(1.25, v / 256); const y = look === 'ink' ? (x - 0.42) / 0.44 : (x - 0.1) / 0.82; return 255 * Math.min(1, Math.max(0, y)); });
  for (let y = 0; y < height; y += 1) {
    const gy = Math.min(down - 1.001, Math.max(0, ((y + 0.5) / height) * down - 0.5));
    const [r0, fr] = [Math.floor(gy), gy - Math.floor(gy)];
    const r1 = Math.min(down - 1, r0 + 1);
    for (let x = 0; x < width; x += 1) {
      const gx = Math.min(across - 1.001, Math.max(0, ((x + 0.5) / width) * across - 0.5));
      const [c0, fc] = [Math.floor(gx), gx - Math.floor(gx)];
      const c1 = Math.min(across - 1, c0 + 1);
      const at = (y * width + x) * 4;
      let grey = 0;
      for (let k = 0; k < 3; k += 1) {
        const lit = (light[(r0 * across + c0) * 3 + k]! * (1 - fc) + light[(r0 * across + c1) * 3 + k]! * fc) * (1 - fr) + (light[(r1 * across + c0) * 3 + k]! * (1 - fc) + light[(r1 * across + c1) * 3 + k]! * fc) * fr;
        const value = Math.min(511, Math.round((data[at + k]! / lit) * 256));
        if (look === 'ink') grey += value * (k === 0 ? 0.3 : k === 1 ? 0.59 : 0.11);
        else data[at + k] = curve[value]!;
      }
      if (look === 'ink') data[at] = data[at + 1] = data[at + 2] = curve[Math.min(511, Math.round(grey))]!;
    }
  }
  // What is left of the table at the very edge would be a thin dark line on white paper.
  const rim = Math.round(Math.max(width, height) * RIM);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) if (x < rim || y < rim || x >= width - rim || y >= height - rim) data.fill(255, (y * width + x) * 4, (y * width + x) * 4 + 3);
  return page;
}
const RIM = 0.006;

/** A quarter turn to the right. */
export function turned({ data, width, height }: Dots): Dots {
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const [from, to] = [(y * width + x) * 4, (x * height + (height - 1 - y)) * 4];
    for (let k = 0; k < 4; k += 1) out[to + k] = data[from + k]!;
  }
  return { data: out, width: height, height: width };
}

// Where the paper is ------------------------------------------------------------------------------------------------------
/** The lines that are looked at, as they lean: a paper photographed by hand is never further than this from straight. */
const [LEAN, LINES] = [32, 9];
/** Of these many, those that have the same thing on one side and another on the other for a good part of the way. */
const FIRST = 30;
/** A paper that takes less of the photo than this is something else on the table. */
const LEAST = 0.16;
/** How much of each side has to be seen. */
const SURE = 0.42;
/** How far from the side, in dots of the small photo, it looks at what is inside and at what is outside. */
const STEP = 4;
/** How far each end of a side is moved, in dots of the small photo, to find where its edge is strongest. */
const NEAR = 3.5;
/** The band of a card takes no more of it than this. */
const BAND = 0.2;

type Line = { cos: number; sin: number; rho: number; votes: number };
const cross = (p: Line, q: Line): Point | null => { const det = p.cos * q.sin - p.sin * q.cos; return Math.abs(det) < 1e-6 ? null : [(p.rho * q.sin - q.rho * p.sin) / det, (q.rho * p.cos - p.rho * q.cos) / det]; };

/** The four corners of the paper in a small photo (some 300 dots across), or null when it is not clear: then it is theirs to say. */
export function findPaper({ data, width, height }: Dots): Corners | null {
  const count = width * height;
  const grey = new Float32Array(count);
  for (let i = 0; i < count; i += 1) grey[i] = 0.3 * data[i * 4]! + 0.59 * data[i * 4 + 1]! + 0.11 * data[i * 4 + 2]!;
  const soft = blur(blur(grey, width, height), width, height);
  const [gx, gy, force] = [new Float32Array(count), new Float32Array(count), new Float32Array(count)];
  for (let y = 1; y < height - 1; y += 1) for (let x = 1; x < width - 1; x += 1) {
    const i = y * width + x;
    const at = (dx: number, dy: number) => soft[i + dy * width + dx]!;
    gx[i] = at(1, -1) + 2 * at(1, 0) + at(1, 1) - at(-1, -1) - 2 * at(-1, 0) - at(-1, 1);
    gy[i] = at(-1, 1) + 2 * at(0, 1) + at(1, 1) - at(-1, -1) - 2 * at(0, -1) - at(1, -1);
    force[i] = Math.hypot(gx[i]!, gy[i]!);
  }
  const sorted = Float32Array.from(force).sort();
  const strong = Math.max(18, sorted[Math.floor(count * 0.9)]!);
  /** The edge of the paper counts as much as a letter in black: otherwise the lines of the text win. */
  const most = strong * 1.6;

  /** The best stretch of a line, a quarter of the photo long: along an edge, and with one side always lighter than the other. From 0 to 1. */
  const parts = ({ cos, sin, rho }: Line): number => {
    const all: Array<readonly [edge: number, by: number]> = [];
    const half = Math.hypot(width, height);
    for (let s = -half; s <= half; s += 3) {
      const [x, y] = [cos * rho - sin * s, sin * rho + cos * s];
      const [px, py, qx, qy] = [Math.round(x + cos * STEP), Math.round(y + sin * STEP), Math.round(x - cos * STEP), Math.round(y - sin * STEP)];
      if (Math.min(px, py, qx, qy) < 0 || Math.max(px, qx) >= width || Math.max(py, qy) >= height) continue;
      const i = Math.round(y) * width + Math.round(x);
      const on = Math.max(force[i]!, force[Math.round(y + sin) * width + Math.round(x + cos)] ?? 0, force[Math.round(y - sin) * width + Math.round(x - cos)] ?? 0);
      all.push([Math.min(1, on / strong), soft[py * width + px]! - soft[qy * width + qx]!]);
    }
    const long = Math.max(8, Math.round(Math.min(width, height) / 12));
    let [best, edge, sum, square] = [0, 0, 0, 0];
    for (let i = 0; i < all.length; i += 1) {
      edge += all[i]![0]; sum += all[i]![1]; square += all[i]![1] ** 2;
      if (i >= long) { edge -= all[i - long]![0]; sum -= all[i - long]![1]; square -= all[i - long]![1] ** 2; }
      if (i < long - 1) continue;
      const mean = sum / long;
      best = Math.max(best, (edge / long) * Math.min(1, Math.abs(mean) / (Math.sqrt(Math.max(0, square / long - mean * mean)) + 3)));
    }
    return best;
  };
  const reach = Math.ceil(Math.hypot(width, height));
  const lines = (upright: boolean): Line[] => {
    const leans = Array.from({ length: LEAN * 2 + 1 }, (_, k) => ((k - LEAN + (upright ? 0 : 90)) * Math.PI) / 180);
    const votes = new Float32Array(leans.length * (reach * 2 + 1));
    const [cos, sin] = [leans.map(Math.cos), leans.map(Math.sin)];
    for (let y = 1; y < height - 1; y += 1) for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      if (force[i]! < strong * 0.55) continue;
      const weight = Math.min(most, force[i]!);
      const [nx, ny] = [gx[i]! / force[i]!, gy[i]! / force[i]!];
      for (let k = 0; k < leans.length; k += 1) if (Math.abs(nx * cos[k]! + ny * sin[k]!) > 0.975) votes[k * (reach * 2 + 1) + Math.round(x * cos[k]! + y * sin[k]!) + reach]! += weight;
    }
    const found: Line[] = [];
    while (found.length < FIRST) {
      let best = -1;
      for (let i = 0; i < votes.length; i += 1) if (votes[i]! > (votes[best] ?? 0)) best = i;
      if (best < 0) break;
      const [k, r] = [Math.floor(best / (reach * 2 + 1)), best % (reach * 2 + 1)];
      found.push({ cos: cos[k]!, sin: sin[k]!, rho: r - reach, votes: votes[best]! });
      const [apart, near] = [Math.max(4, Math.round(Math.min(width, height) * 0.025)), 7];
      for (let kk = Math.max(0, k - near); kk <= Math.min(leans.length - 1, k + near); kk += 1) for (let rr = Math.max(0, r - apart); rr <= Math.min(reach * 2, r + apart); rr += 1) votes[kk * (reach * 2 + 1) + rr] = 0;
    }
    return found.map((line) => ({ line, worth: line.votes * (0.12 + parts(line)) })).sort((p, q) => q.worth - p.worth).slice(0, LINES).map(({ line }) => line);
  };
  const [sides, levels] = [lines(true), lines(false)];

  /**
   * Of the way from one corner to another: how much runs along an edge that leans the same, and whether the inside is lighter
   * than the outside all along it. The line between two tiles has the same on both sides, and that of a checked cloth changes.
   */
  const along = (from: Point, to: Point): { edge: number; lighter: number; differs: number } => {
    const [length, steps] = [far(from, to), 48];
    const [nx, ny] = [(to[1] - from[1]) / length, -(to[0] - from[0]) / length];
    let [sum, step, square, both] = [0, 0, 0, 0];
    for (let s = 1; s < steps; s += 1) {
      const [x, y] = [from[0] + ((to[0] - from[0]) * s) / steps, from[1] + ((to[1] - from[1]) * s) / steps];
      let best = 0;
      for (let off = -2; off <= 2; off += 1) {
        const [cx, cy] = [Math.round(x + nx * off), Math.round(y + ny * off)];
        // A side that leaves the photo is not seen, and is not against it either.
        if (cx < 1 || cy < 1 || cx >= width - 1 || cy >= height - 1) { best = Math.max(best, 0.3); continue; }
        const i = cy * width + cx;
        if (Math.abs(gx[i]! * nx + gy[i]! * ny) > force[i]! * 0.9) best = Math.max(best, Math.min(1, force[i]! / (strong * 0.75)));
      }
      sum += best;
      const [ix, iy, ox, oy] = [Math.round(x - nx * STEP), Math.round(y - ny * STEP), Math.round(x + nx * STEP), Math.round(y + ny * STEP)];
      if (Math.min(ix, iy, ox, oy) < 0 || Math.max(ix, ox) >= width || Math.max(iy, oy) >= height) continue;
      const by = soft[iy * width + ix]! - soft[oy * width + ox]!;
      step += by; square += by * by; both += 1;
    }
    if (both < steps / 4) return { edge: sum / (steps - 1), lighter: 0.5, differs: 0 };
    const mean = step / both;
    const steady = mean / (Math.sqrt(Math.max(0, square / both - mean * mean)) + 3);
    return { edge: sum / (steps - 1), lighter: Math.min(1, Math.max(0, steady)), differs: Math.min(1, Math.abs(steady)) };
  };
  let [top, answer]: [number, Corners | null] = [0, null];
  const margin = 0.06 * Math.max(width, height);
  const inside = ([x, y]: Point): boolean => x > -margin && y > -margin && x < width + margin && y < height + margin;
  for (let i = 0; i < sides.length; i += 1) for (let j = 0; j < sides.length; j += 1) for (let k = 0; k < levels.length; k += 1) for (let l = 0; l < levels.length; l += 1) {
    if (i === j || k === l) continue;
    const [left, right, up, low] = [sides[i]!, sides[j]!, levels[k]!, levels[l]!];
    const [a, b, c, d] = [cross(left, up), cross(right, up), cross(right, low), cross(left, low)];
    if (!a || !b || !c || !d || ![a, b, c, d].every(inside) || a[0] >= b[0] || d[0] >= c[0] || a[1] >= d[1] || b[1] >= c[1]) continue;
    const area = Math.abs((c[0] - a[0]) * (d[1] - b[1]) - (d[0] - b[0]) * (c[1] - a[1])) / 2 / count;
    if (area < LEAST) continue;
    // In this order what is outside is always on the same hand.
    const ways = [along(a, b), along(b, c), along(c, d), along(d, a)];
    const seen = ways.map(({ edge }) => edge);
    const worst = Math.min(...seen);
    if (worst < SURE) continue;
    // Between two that are seen as well, the larger one: the frame of a certificate is inside its paper.
    const score = (seen.reduce((sum, one) => sum + one, 0) / 4 + worst) * (0.55 + 0.45 * Math.min(1, area / 0.75)) * (0.15 + 0.85 * (ways.reduce((sum, { lighter }) => sum + lighter, 0) / 4));
    if (score > top) [top, answer] = [score, [a, b, c, d]];
  }
  // Until here a side may be two or three dots off, and in the photo that is a line of the letters. Each one goes to where its edge is strongest.
  const sharp = (from: Point, to: Point): number => {
    const [length, steps] = [far(from, to), 90];
    const [nx, ny] = [(to[1] - from[1]) / length, -(to[0] - from[0]) / length];
    let sum = 0;
    for (let k = 4; k <= steps - 4; k += 1) {
      const [x, y] = [from[0] + ((to[0] - from[0]) * k) / steps, from[1] + ((to[1] - from[1]) * k) / steps];
      const [x0, y0] = [Math.floor(x), Math.floor(y)];
      if (x0 < 1 || y0 < 1 || x0 >= width - 2 || y0 >= height - 2) continue;
      const [fx, fy, i] = [x - x0, y - y0, y0 * width + x0];
      const push = (g: Float32Array) => (g[i]! * (1 - fx) + g[i + 1]! * fx) * (1 - fy) + (g[i + width]! * (1 - fx) + g[i + width + 1]! * fx) * fy;
      sum += Math.min(most * 2, Math.abs(push(gx) * nx + push(gy) * ny));
    }
    return sum;
  };
  if (answer) for (let round = 0; round < 2; round += 1) for (let side = 0; side < 4; side += 1) {
    const [from, to]: [Point, Point] = [answer[side]!, answer[(side + 1) % 4]!];
    const length = far(from, to);
    const [nx, ny] = [(to[1] - from[1]) / length, -(to[0] - from[0]) / length];
    let [best, ends]: [number, readonly [Point, Point]] = [sharp(from, to) * 1.01, [from, to]];
    for (let m = -NEAR; m <= NEAR; m += 0.5) for (let n = -NEAR; n <= NEAR; n += 0.5) {
      const [p, q]: [Point, Point] = [[from[0] + nx * m, from[1] + ny * m], [to[0] + nx * n, to[1] + ny * n]];
      const value = sharp(p, q);
      if (value > best) [best, ends] = [value, [p, q]];
    }
    const next: Point[] = [...answer]; [next[side], next[(side + 1) % 4]] = ends;
    answer = next as unknown as Corners;
  }
  // An identity card has a dark band above: where the band ends is seen better than where the card does. If a little further out there
  // is another edge, with one thing inside of it and another outside, that one is the end of the card.
  if (answer && Math.max(far(answer[0], answer[1]), far(answer[3], answer[2])) > CARD * (1 - LEANING) * Math.min(far(answer[0], answer[3]), far(answer[1], answer[2]))) for (const side of [0, 2]) {
    const [from, to, over, under]: Point[] = [answer[side]!, answer[(side + 1) % 4]!, answer[(side + 2) % 4]!, answer[(side + 3) % 4]!];
    const further = ([x, y]: Point, [ox, oy]: Point, by: number): Point => { const away = far([x, y], [ox, oy]); return [x + ((x - ox) * by) / away, y + ((y - oy) * by) / away]; };
    const deep = Math.round(Math.max(far(from!, under!), far(to!, over!)) * BAND);
    let best = 0;
    // Nearer than seven dots it would still be looking at the band itself.
    for (let m = 7; m <= deep; m += 1) for (let n = Math.max(7, m - 4); n <= Math.min(deep, m + 4); n += 1) {
      const [p, q] = [further(from!, under!, m), further(to!, over!, n)];
      if (!inside(p) || !inside(q)) continue;
      const way = along(p, q);
      if (way.edge < 0.7 || way.differs < 0.55 || way.edge * way.differs <= best) continue;
      best = way.edge * way.differs;
      const next: Point[] = [...answer]; next[side] = p; next[(side + 1) % 4] = q;
      answer = next as unknown as Corners;
    }
  }
  const kept = (value: number, limit: number) => Math.min(limit, Math.max(0, value));
  return answer && (answer.map(([x, y]) => [kept(x, width), kept(y, height)] as const) as unknown as Corners);
}

function blur(from: Float32Array, width: number, height: number): Float32Array {
  const [half, out] = [new Float32Array(from.length), new Float32Array(from.length)];
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) { const i = y * width + x; half[i] = (from[i - (x > 0 ? 1 : 0)]! + 2 * from[i]! + from[i + (x < width - 1 ? 1 : 0)]!) / 4; }
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) { const i = y * width + x; out[i] = (half[i - (y > 0 ? width : 0)]! + 2 * half[i]! + half[i + (y < height - 1 ? width : 0)]!) / 4; }
  return out;
}
