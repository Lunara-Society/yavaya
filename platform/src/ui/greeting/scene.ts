import { fit, SANS, SERIF, sheet } from '@/ui/estudio3d/ink';
import { flag, photograph, type Flag } from './paper';

/**
 * A street of ours just before the sun comes up, with papel picado hung across it (docs/roxi/GREETING.md). Every letter of
 * the name is cut out of one flag, and the sun rises behind them. It is arithmetic: the same second always gives the same
 * picture, so what is seen on the page and what is written in the video are one thing.
 */
export const [WIDTH, HEIGHT] = [720, 1280];
export type Row = { text: string; size: 'small' | 'large' };
export type Greeting = { rows: readonly Row[]; name: string; message: string; from: string; made: string; photo: HTMLCanvasElement | null; /** When the tune says the name. */ nameAt: number; seconds: number };
type Pen = CanvasRenderingContext2D;
type Hung = { flag: Flag; x: number; y: number; row: number; order: number; ofName: boolean };

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (from: number, to: number, v: number): number => { const k = clamp((v - from) / (to - from)); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** From the first string to under the last one. */
const TALL = 760;
type Rgb = readonly [number, number, number];
const rgb = (a: Rgb, b: Rgb, k: number, alpha = 1): string => `rgb(${Math.round(mix(a[0], b[0], k))} ${Math.round(mix(a[1], b[1], k))} ${Math.round(mix(a[2], b[2], k))} / ${alpha})`;

/** From night to day through the colours of the dawn: straight from one to the other, blue and gold make grey. */
const dawn = (night: Rgb, rose: Rgb, day: Rgb, p: number): string => (p < 0.45 ? rgb(night, rose, p / 0.45) : rgb(rose, day, (p - 0.45) / 0.55));

/** Where all the lines of the street meet. */
const [VX, VY] = [360, 900];
const at = (sx: number, sy: number, s: number): [number, number] => [VX + sx * s, VY + sy * s];
const path = (pen: Pen, points: ReadonlyArray<readonly [number, number]>, color?: string) => { pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.closePath(); if (color) { pen.fillStyle = color; pen.fill(); } };

type House = { near: number; far: number; top: number; wall: string; base: string; trim: string; doors: ReadonlyArray<readonly [from: number, to: number, what: 'door' | 'window']> };
const WALL = 372;
const GROUND = 118;
/** The stones begin under whoever looks. */
const HERE = 3.4;
const HOUSES: Readonly<Record<'left' | 'right', readonly House[]>> = {
  left: [
    { near: 3, far: 0.86, top: -236, wall: '#d98f2b', base: '#8c3f22', trim: '#fff1d6', doors: [[0.7, 0.78, 'window'], [0.86, 0.95, 'door']] },
    { near: 0.86, far: 0.56, top: -205, wall: '#2f8d88', base: '#1d5b5c', trim: '#f7e6c6', doors: [[0.14, 0.36, 'door'], [0.52, 0.8, 'window']] },
    { near: 0.56, far: 0.38, top: -238, wall: '#e6d3a8', base: '#a5543a', trim: '#7a4a2c', doors: [[0.18, 0.44, 'window'], [0.6, 0.86, 'door']] },
    { near: 0.38, far: 0.22, top: -196, wall: '#c4573d', base: '#7c2f22', trim: '#f7e6c6', doors: [[0.3, 0.6, 'window']] },
  ],
  right: [
    { near: 3, far: 0.92, top: -214, wall: '#3f74ad', base: '#274a72', trim: '#fff1d6', doors: [[0.72, 0.8, 'door'], [0.86, 0.95, 'window']] },
    { near: 0.92, far: 0.6, top: -244, wall: '#e9dcc0', base: '#b5653c', trim: '#7a4a2c', doors: [[0.12, 0.36, 'window'], [0.54, 0.8, 'door']] },
    { near: 0.6, far: 0.4, top: -200, wall: '#d2747a', base: '#8b3f49', trim: '#fff1d6', doors: [[0.16, 0.44, 'door'], [0.58, 0.88, 'window']] },
    { near: 0.4, far: 0.22, top: -226, wall: '#7da05a', base: '#4b6a35', trim: '#f7e6c6', doors: [[0.3, 0.6, 'window']] },
  ],
};

/** A place on a wall: how far along the street, and how high. */
const onWall = (side: number, { near, far }: House) => (u: number, v: number): [number, number] => at(side * WALL, v, 1 / mix(1 / near, 1 / far, u));

function street(pen: Pen): void {
  // The road, its stones and the two pavements.
  path(pen, [at(-300, GROUND, HERE), at(-300, GROUND, 0.2), at(300, GROUND, 0.2), at(300, GROUND, HERE)], '#a98a6a');
  pen.lineCap = 'round';
  for (let row = 0; row < 40; row += 1) {
    const [s, next] = [1 / (0.28 + row * 0.115), 1 / (0.28 + (row + 1) * 0.115)];
    for (let n = 0; n < 11; n += 1) {
      const [a, b] = [-300 + (n + (row % 2) * 0.5) * 56, -300 + (n + 1 + (row % 2) * 0.5) * 56];
      if (b > 306) continue;
      const tone = ((row * 7 + n * 13) % 5) - 2;
      path(pen, [at(a + 3, GROUND, s), at(b - 3, GROUND, s), at(b - 3, GROUND, next * 1.02), at(a + 3, GROUND, next * 1.02)], `rgb(${186 + tone * 7} ${156 + tone * 6} ${122 + tone * 5})`);
    }
  }
  [-1, 1].forEach((side) => { path(pen, [at(side * WALL, GROUND, HERE), at(side * WALL, GROUND, 0.2), at(side * 296, GROUND, 0.2), at(side * 296, GROUND, HERE)], '#cbb08c'); path(pen, [at(side * 296, GROUND, HERE), at(side * 296, GROUND, 0.2), at(side * 288, GROUND + 7, 0.2), at(side * 288, GROUND + 7, HERE)], '#8f7355'); });
  // From the far end to here, so that what is near covers what is not.
  ([['left', -1], ['right', 1]] as const).forEach(([name, side]) => [...HOUSES[name]].reverse().forEach((house) => {
    const p = onWall(side, house);
    const { top, wall, base, trim, doors } = house;
    path(pen, [p(0, top), p(1, top), p(1, GROUND), p(0, GROUND)], wall);
    path(pen, [p(0, GROUND - 44), p(1, GROUND - 44), p(1, GROUND), p(0, GROUND)], base);
    path(pen, [p(0, top + 8), p(1, top + 8), p(1, top + 17), p(0, top + 17)], trim);
    path(pen, [p(0.965, top), p(1, top), p(1, GROUND), p(0.965, GROUND)], 'rgb(0 0 0 / 0.16)');
    doors.forEach(([from, to, what]) => {
      const [high, low] = what === 'door' ? [-96, GROUND] : [-92, 26];
      const e = 0.02;
      path(pen, [p(from - e, high - 9), p(to + e, high - 9), p(to + e, low), p(from - e, low)], trim);
      path(pen, [p(from, high), p(to, high), p(to, low), p(from, low)], what === 'door' ? '#5f3620' : '#3b2a22');
      if (what === 'door') { const half = (from + to) / 2; path(pen, [p(half - 0.004, high), p(half + 0.004, high), p(half + 0.004, low), p(half - 0.004, low)], '#3c2012'); }
    });
    // The eave over the pavement, seen from below: its beams, and the ends of the tiles.
    const out = (u: number, v: number): [number, number] => at(side * (WALL - 46), v, 1 / mix(1 / house.near, 1 / house.far, u));
    path(pen, [p(-0.02, top - 4), p(1.012, top - 4), out(1.012, top + 3), out(-0.02, top + 3)], '#5b3018');
    const tiles = Math.round((1 / house.far - 1 / house.near) * 15);
    for (let n = 0; n < tiles; n += 1) {
      const [a, b] = [n / tiles, (n + 1) / tiles];
      const [half, mid] = [(a + b) / 2, (a * 3 + b) / 4];
      path(pen, [out(a, top - 13), out(half, top - 20), out(b, top - 13), out(b, top + 4), out(a, top + 4)], n % 2 ? '#b95a38' : '#a84c2e');
      path(pen, [out(mid, top - 4), out(half, top - 9), out((a + b * 3) / 4, top - 4), out((a + b * 3) / 4, top + 4), out(mid, top + 4)], '#6b2c1a');
    }
  }));
}

/** The same street before dawn: all of it blue, and drawn once. */
const nightOf = (day: HTMLCanvasElement): HTMLCanvasElement => sheet(day.width, day.height, (pen, w, h) => { pen.drawImage(day, 0, 0); pen.globalCompositeOperation = 'source-atop'; pen.fillStyle = 'rgb(12 21 47 / 0.8)'; pen.fillRect(0, 0, w, h); });

/** The same lines, as even as they can be: a word alone at the end looks like a mistake. */
function balanced(pen: Pen, text: string, font: (size: number) => string, width: number, height: number, most: Parameters<typeof fit>[5]): ReturnType<typeof fit> {
  let best = fit(pen, text, font, width, height, most);
  for (let narrow = width * 0.96; narrow > width * 0.5; narrow *= 0.96) {
    const next = fit(pen, text, font, narrow, height, { ...most, size: best.size });
    if (next.rows.length !== best.rows.length || next.size < best.size) break;
    best = next;
  }
  return best;
}

export class Scene {
  private readonly hung: Hung[] = [];
  private readonly strings: Array<{ y: number; sag: number }> = [];
  private readonly day: HTMLCanvasElement;
  private readonly night: HTMLCanvasElement;
  /** How far the sun climbs: to the middle of the name, or of the greeting when nobody is named. */
  private readonly high: number;
  private readonly picture: { flag: Flag; y: number } | null;
  private readonly shade: HTMLCanvasElement;
  private readonly grain: HTMLCanvasElement;

  /** `scale`: how many real points for each one of ours; the video is written at 1, and a small preview needs fewer. */
  constructor(private readonly greeting: Greeting, private readonly scale = 1) {
    this.day = sheet(WIDTH * scale, HEIGHT * scale, (pen) => { pen.scale(scale, scale); street(pen); });
    this.night = nightOf(this.day);
    this.hang();
    const lit = this.hung.some((one) => one.ofName) ? this.hung.filter((one) => one.ofName) : this.hung;
    this.high = lit.reduce((sum, one) => sum + one.y + one.flag.height / 2, 0) / Math.max(1, lit.length);
    this.picture = greeting.photo ? { flag: photograph(greeting.photo, 286, 330, scale), y: this.strings[this.strings.length - 1]!.y } : null;
    // What the paper lets through onto the stones, laid down once, row by row: what hangs higher falls nearer to us.
    const flat = sheet(WIDTH * scale, TALL * scale, (pen) => { pen.scale(scale, scale); this.hung.forEach(({ flag: one, x, y }) => pen.drawImage(one.day, x, y, one.width, one.height)); });
    const [far, near] = [(VY + 34) * scale, (HEIGHT + 60) * scale];
    this.shade = sheet(WIDTH * scale, HEIGHT * scale, (pen, width, height) => {
      for (let y = Math.ceil(far); y < height; y += 1) {
        const from = (1 - ((y - far) / (near - far)) ** (1 / 1.5)) * flat.height;
        const wide = ((y / scale - VY) / GROUND) * 0.62 * width;
        pen.drawImage(flat, 0, Math.max(0, from - 1), flat.width, 1, VX * scale - wide / 2, y, wide, 1);
      }
    });
    // The grain of the paper that everything here is cut from.
    this.grain = sheet(256, 256, (pen) => { const image = pen.createImageData(256, 256); let seed = 41; for (let i = 0; i < image.data.length; i += 4) { seed = (seed * 16807) % 2147483647; const v = 214 + (seed % 42); image.data.set([v, v, v, 255], i); } pen.putImageData(image, 0, 0); });
  }

  /** One string for each word of the greeting and of the name, one under the other. */
  private hang(): void {
    const { rows, name, photo } = this.greeting;
    const letters = (text: string) => [...text.toLocaleUpperCase('es')];
    const words = name.trim().split(/\s+/).filter(Boolean);
    // "María de los Ángeles" goes in two strings and not in four.
    const lines = words.reduce<string[]>((all, word) => { const last = all[all.length - 1]; if (last !== undefined && [...`${last} ${word}`].length <= 9) all[all.length - 1] = `${last} ${word}`; else all.push(word); return all; }, []).slice(0, 3);
    const lower = photo ? 640 : 800;
    let y = 96;
    let [order, named] = [0, 0];
    const string = (text: string, most: number, ofName: boolean) => {
      const all = letters(text);
      const width = Math.min(most, 668 / all.length - 4);
      const height = width * 1.34;
      const sag = 15;
      const wide = all.length * (width + 5) - 5;
      this.strings.push({ y, sag });
      all.forEach((letter, i) => {
        const x = (WIDTH - wide) / 2 + i * (width + 5);
        if (letter !== ' ') { this.hung.push({ flag: flag(letter, order + this.strings.length * 2, width, height, this.scale), x, y: this.ropeAt(this.strings.length - 1, x + width / 2), row: this.strings.length - 1, order: ofName ? named : 0, ofName }); order += 1; if (ofName) named += 1; }
      });
      y += height + 26 + sag * 0.6;
    };
    rows.forEach(({ text, size }) => string(text, size === 'small' ? 68 : 124, false));
    const room = lower - y;
    const each = lines.length ? Math.min(132, room / lines.length / 1.34 - 24) : 0;
    lines.forEach((line) => string(line, each, true));
    if (photo) this.strings.push({ y: y + 2, sag: 10 });
  }

  private ropeAt(row: number, x: number): number {
    const { y, sag } = this.strings[row]!;
    const u = x / WIDTH;
    return y + sag * 4 * u * (1 - u);
  }

  draw(pen: Pen, t: number): void {
    const { seconds, nameAt } = this.greeting;
    const p = smooth(0.8, Math.min(8.5, seconds * 0.55), t);
    pen.setTransform(pen.canvas.width / WIDTH, 0, 0, pen.canvas.height / HEIGHT, 0, 0);
    pen.imageSmoothingQuality = 'high';
    this.sky(pen, t, p);
    // The camera walks a few steps up the street.
    const walk = 1 + 0.045 * smooth(0, seconds, t);
    pen.save();
    pen.translate(VX, VY); pen.scale(walk, walk); pen.translate(-VX, -VY);
    pen.globalAlpha = 1; pen.drawImage(this.night, 0, 0, WIDTH, HEIGHT);
    pen.globalAlpha = p; pen.drawImage(this.day, 0, 0, WIDTH, HEIGHT);
    pen.globalAlpha = 1;
    this.windows(pen, t, p);
    this.floor(pen, p);
    pen.restore();
    pen.save(); pen.globalCompositeOperation = 'multiply'; pen.globalAlpha = 0.4; pen.fillStyle = pen.createPattern(this.grain, 'repeat')!; pen.fillRect(0, 0, WIDTH, HEIGHT); pen.restore();
    this.papers(pen, t, p, nameAt);
    if (this.picture) this.hangPicture(pen, t, p);
    this.letter(pen, t);
  }

  private sky(pen: Pen, t: number, p: number): void {
    const sky = pen.createLinearGradient(0, 0, 0, VY);
    sky.addColorStop(0, dawn([12, 22, 54], [64, 88, 156], [128, 199, 218], p));
    sky.addColorStop(0.55, dawn([34, 50, 98], [214, 128, 140], [253, 214, 150], p));
    sky.addColorStop(1, dawn([112, 80, 108], [255, 164, 108], [255, 226, 160], p));
    pen.fillStyle = sky; pen.fillRect(0, 0, WIDTH, HEIGHT);
    // The sun is paper too: three discs, one on another.
    const y = mix(1040, this.high, smooth(1, this.greeting.seconds * 0.6, t));
    ([[330, [128, 76, 100], [255, 205, 112]], [240, [176, 92, 88], [255, 222, 140]], [158, [238, 140, 88], [255, 248, 220]]] as const).forEach(([r, low, high]) => {
      pen.save(); pen.shadowColor = `rgb(120 60 20 / ${0.22 * p})`; pen.shadowBlur = 14; pen.shadowOffsetY = 3;
      pen.fillStyle = rgb(low, high, p, 0.94); pen.beginPath(); pen.arc(VX, y, r, 0, 7); pen.fill(); pen.restore();
    });
    // Clouds, cut with the same scissors.
    ([[70, 330, 1, 5], [600, 250, 0.8, -4], [520, 640, 1.15, 6], [150, 700, 0.9, -5]] as const).forEach(([x, cy, k, pace]) => {
      pen.save(); pen.translate(x + pace * t, cy); pen.scale(k, k);
      pen.fillStyle = rgb([58, 66, 108], [255, 243, 220], p, 0.92);
      pen.beginPath(); pen.moveTo(-92, 0); pen.arc(-58, -6, 34, Math.PI, Math.PI * 1.62); pen.arc(-8, -22, 44, Math.PI * 1.1, Math.PI * 1.85); pen.arc(50, -8, 34, Math.PI * 1.35, 0); pen.lineTo(92, 0); pen.closePath(); pen.fill(); pen.restore();
    });
    // The volcano, and the hills in front of it.
    pen.save(); pen.shadowColor = 'rgb(20 20 50 / 0.3)'; pen.shadowBlur = 10; pen.shadowOffsetY = -2;
    pen.fillStyle = rgb([30, 38, 72], [108, 134, 150], p);
    pen.beginPath(); pen.moveTo(-20, 910); pen.quadraticCurveTo(150, 850, 268, 706); pen.lineTo(292, 700); pen.lineTo(312, 706); pen.lineTo(334, 699); pen.quadraticCurveTo(450, 838, 740, 910); pen.fill();
    pen.fillStyle = rgb([22, 32, 58], [84, 128, 104], p);
    pen.beginPath(); pen.moveTo(-20, 930); pen.quadraticCurveTo(120, 836, 300, 880); pen.quadraticCurveTo(470, 826, 740, 900); pen.lineTo(740, 1000); pen.lineTo(-20, 1000); pen.fill(); pen.restore();
    this.church(pen, p);
    this.birds(pen, t, p);
  }

  /** At the end of the street, as in every town. */
  private church(pen: Pen, p: number): void {
    const wall = rgb([44, 52, 88], [250, 236, 208], p);
    const line = rgb([30, 36, 66], [193, 112, 66], p);
    const hole = rgb([255, 206, 116], [92, 60, 44], smooth(0.3, 0.8, p));
    path(pen, [[322, 930], [322, 838], [398, 838], [398, 930]], wall);
    path(pen, [[318, 840], [360, 806], [402, 840]], wall); path(pen, [[316, 842], [360, 806], [404, 842], [398, 842], [360, 813], [322, 842]], line);
    [308, 392].forEach((x) => { path(pen, [[x, 930], [x, 806], [x + 20, 806], [x + 20, 930]], wall); path(pen, [[x - 2, 806], [x + 10, 784], [x + 22, 806]], line); path(pen, [[x + 6, 832], [x + 6, 818], [x + 10, 813], [x + 14, 818], [x + 14, 832]], hole); });
    path(pen, [[350, 930], [350, 886], [360, 874], [370, 886], [370, 930]], hole);
    pen.fillStyle = hole; pen.beginPath(); pen.arc(360, 851, 6.5, 0, 7); pen.fill();
    pen.strokeStyle = line; pen.lineWidth = 2.4; pen.beginPath(); pen.moveTo(360, 806); pen.lineTo(360, 790); pen.moveTo(355, 795); pen.lineTo(365, 795); pen.stroke();
  }

  private birds(pen: Pen, t: number, p: number): void {
    pen.strokeStyle = rgb([14, 20, 40], [44, 48, 66], p); pen.lineCap = 'round'; pen.lineJoin = 'round';
    for (let i = 0; i < 7; i += 1) {
      const go = t - 3.4 - i * 0.22;
      if (go < 0) continue;
      const [x, y] = [-30 + go * (92 + i * 3), 742 - go * 17 + Math.sin(i * 2.1) * 26 + Math.sin(go * 1.6 + i) * 6];
      if (x > WIDTH + 30) continue;
      const [k, beat] = [0.8 + (i % 3) * 0.14, Math.sin(go * 11 + i * 1.7)];
      pen.lineWidth = 3 * k; pen.beginPath(); pen.moveTo(x - 13 * k, y - 7 * beat * k); pen.quadraticCurveTo(x - 6 * k, y - (4 + 3 * beat) * k, x, y); pen.quadraticCurveTo(x + 6 * k, y - (4 + 3 * beat) * k, x + 13 * k, y - 7 * beat * k); pen.stroke();
    }
  }

  /** Whoever wakes up with the music. They put it out when there is sun. */
  private windows(pen: Pen, t: number, p: number): void {
    ([['left', -1], ['right', 1]] as const).forEach(([name, side]) => HOUSES[name].forEach((house, h) => {
      const q = onWall(side, house);
      house.doors.forEach(([from, to, what]) => {
        if (what === 'door') return;
        // Two are up already: somebody hung all this.
        const early = (side < 0 && h === 1) || (side > 0 && h === 2);
        const on = early ? -1 : 0.7 + ((h * 2 + (side > 0 ? 1 : 0)) % 7) * 0.62;
        const light = smooth(on, on + 0.35, t) * (1 - smooth(0.62, 1, p) * 0.85);
        if (light <= 0) return;
        pen.globalAlpha = light; path(pen, [q(from, -92), q(to, -92), q(to, 26), q(from, 26)], '#ffd27c');
        const half = (from + to) / 2;
        path(pen, [q(half - 0.012, -92), q(half + 0.012, -92), q(half + 0.012, 26), q(half - 0.012, 26)], '#7a4a2c'); path(pen, [q(from, -36), q(to, -36), q(to, -30), q(from, -30)], '#7a4a2c');
        pen.globalAlpha = 1;
      });
    }));
  }

  /** The light that comes down the street, and the colours that the paper lets fall on the stones. */
  private floor(pen: Pen, p: number): void {
    pen.save();
    path(pen, [at(-288, GROUND, HERE), at(-288, GROUND, 0.2), at(288, GROUND, 0.2), at(288, GROUND, HERE)]); pen.clip();
    const glow = pen.createLinearGradient(0, VY + 20, 0, HEIGHT);
    glow.addColorStop(0, `rgb(255 232 170 / ${0.75 * p})`); glow.addColorStop(1, `rgb(255 214 140 / ${0.1 * p})`);
    path(pen, [[VX - 34, VY + 20], [VX + 34, VY + 20], [VX + 250, HEIGHT], [VX - 250, HEIGHT]]); pen.fillStyle = glow; pen.fill();
    pen.globalAlpha = 0.5 * smooth(0.35, 1, p);
    pen.drawImage(this.shade, 0, 0, WIDTH, HEIGHT);
    pen.restore();
  }

  private papers(pen: Pen, t: number, p: number, nameAt: number): void {
    pen.lineCap = 'round';
    this.strings.forEach((_, row) => { pen.strokeStyle = rgb([24, 28, 50], [96, 62, 40], p); pen.lineWidth = 2.6; pen.beginPath(); for (let x = -10; x <= WIDTH + 30; x += 30) { const y = this.ropeAt(row, x); if (x < 0) pen.moveTo(x, y); else pen.lineTo(x, y); } pen.stroke(); });
    // Tissue is so thin that the first light is already in it.
    const early = p ** 0.7;
    const wind = 0.62 + 0.38 * Math.sin(t * 0.9) ** 2;
    for (const { flag: one, x, y, row, order, ofName } of this.hung) {
      const { width, height, day, night } = one;
      // When the tune says the name, its letters dance one after another.
      const since = t - nameAt - order * 0.17;
      const kick = ofName && since > 0 ? Math.exp(-since * 1.5) * Math.min(1, since * 8) : 0;
      const phase = x * 0.012 + row * 1.9;
      const strips = Math.max(8, Math.round(height / 9));
      const lift = Math.sin(since * 9) * kick;
      for (let i = 0; i < strips; i += 1) {
        const v = i / strips;
        const swing = v ** 1.4;
        const wave = Math.sin(t * 2.1 - v * 2.4 + phase) * 6.5 * wind + Math.sin(t * 1.17 + phase * 1.7) * 5 * wind;
        const dx = (wave + lift * 16) * swing;
        const dy = -Math.abs(Math.sin(t * 1.4 + phase)) * 3.5 * swing * wind - Math.abs(lift) * 9 * swing;
        // Paper that turns to the light is brighter: the wind is seen in it.
        const lit = clamp(early * (0.93 + 0.12 * Math.sin(t * 2.1 - v * 2.4 + phase + 1)) + kick * 0.55);
        const [sy, sh] = [(day.height * i) / strips, day.height / strips];
        const [px, py, ph] = [x + dx, y + v * height + dy, height / strips + 0.7];
        if (lit < 1) { pen.globalAlpha = 1; pen.drawImage(night, 0, sy, day.width, sh, px, py, width, ph); }
        if (lit > 0) { pen.globalAlpha = lit; pen.drawImage(day, 0, sy, day.width, sh, px, py, width, ph); }
      }
      pen.globalAlpha = 1;
      // Glued over the string.
      pen.fillStyle = 'rgb(0 0 0 / 0.2)'; pen.fillRect(x, y - 1, width, 3);
    }
  }

  private hangPicture(pen: Pen, t: number, p: number): void {
    const { flag: one, y } = this.picture!;
    pen.save();
    pen.translate(VX, y + 10);
    pen.rotate(Math.sin(t * 1.25) * 0.022 + Math.sin(t * 0.7 + 1) * 0.012);
    pen.shadowColor = 'rgb(30 16 8 / 0.42)'; pen.shadowBlur = 18; pen.shadowOffsetY = 9;
    pen.drawImage(one.night, -one.width / 2, 0, one.width, one.height);
    pen.shadowColor = 'transparent';
    // A face is never left in the dark: it is what they came to see.
    pen.globalAlpha = Math.max(0.5, p); pen.drawImage(one.day, -one.width / 2, 0, one.width, one.height); pen.globalAlpha = 1;
    [-0.3, 0.3].forEach((side) => { const x = side * one.width; pen.fillStyle = rgb([90, 62, 44], [214, 164, 104], p); pen.fillRect(x - 6, -15, 12, 42); pen.fillStyle = rgb([60, 40, 30], [168, 118, 66], p); pen.fillRect(x - 0.8, -15, 1.6, 42); pen.fillRect(x - 7.500, 2, 15, 4); });
    pen.restore();
  }

  /** What they want to say, on a sheet of paper. */
  private letter(pen: Pen, t: number): void {
    const { message, from, made, seconds, nameAt } = this.greeting;
    const start = Math.min(nameAt + 1.7, seconds * 0.62);
    const come = smooth(start, start + 0.9, t);
    if (come <= 0) return;
    const [w, x] = [628, 46];
    pen.textAlign = 'center';
    const face = (size: number) => `600 ${size}px ${SERIF}`;
    const said = message ? balanced(pen, message, face, w - 84, 176, { size: 46, rows: 4, leading: 1.18 }) : { size: 0, rows: [] };
    const body = said.rows.length * said.size * 1.18;
    const h = 40 + body + (from ? 52 : 0) + 58;
    const y = mix(HEIGHT + 30, HEIGHT - h - 34, 1 - (1 - come) ** 3);
    pen.save();
    pen.shadowColor = 'rgb(24 12 6 / 0.45)'; pen.shadowBlur = 26; pen.shadowOffsetY = 10;
    pen.fillStyle = '#fdf6e6';
    // Its edge is cut in little waves.
    const n = 26; const step = w / n;
    pen.beginPath(); pen.moveTo(x, y + 6);
    for (let i = 0; i < n; i += 1) pen.quadraticCurveTo(x + (i + 0.5) * step, y - 7, x + (i + 1) * step, y + 6);
    pen.lineTo(x + w, y + h - 6);
    for (let i = n; i > 0; i -= 1) pen.quadraticCurveTo(x + (i - 0.5) * step, y + h + 7, x + (i - 1) * step, y + h - 6);
    pen.closePath(); pen.fill();
    pen.shadowColor = 'transparent';
    pen.fillStyle = '#3a1f12'; pen.font = face(said.size); pen.textBaseline = 'alphabetic';
    said.rows.forEach((row, i) => { pen.globalAlpha = smooth(start + 0.3 + i * 0.35, start + 0.9 + i * 0.35, t); pen.fillText(row, WIDTH / 2, y + 40 + said.size * 0.82 + i * said.size * 1.18); });
    const after = start + 0.6 + said.rows.length * 0.35;
    if (from) { pen.globalAlpha = smooth(after, after + 0.6, t); pen.fillStyle = '#b1262f'; pen.font = `700 32px ${SANS}`; pen.fillText(from, WIDTH / 2, y + 40 + body + 36); }
    pen.globalAlpha = smooth(after + 0.4, after + 1, t); pen.fillStyle = '#7a6148'; pen.font = `600 21px ${SANS}`; pen.fillText(made, WIDTH / 2, y + h - 26);
    pen.restore();
  }
}
