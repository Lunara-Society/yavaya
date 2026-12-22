import * as THREE from 'three';
import { insides } from './stages.ts';
import { createInsideScene, type InsideScene, type Machine } from '../../src/engine/insideScene.ts';
import { hand } from '../../src/engine/kit.ts';
import { ease, lit, swapped, type Film, type Shot, type Title, type View } from './film.ts';

/**
 * The set, in a browser page. Each picture of the film is many exposures laid over each other in light, not in colour: while the
 * shutter is open things keep moving, the eye wanders over the opening of the lens, and every exposure falls a little to a side.
 * That is what gives a film its blur, its depth and its clean edges. Nothing here looks at a clock: a picture depends only on
 * its number, so a film comes out the same every time and can be shot in pieces.
 */

/** How long the shutter is open, as a part of the time between two pictures. */
const SHUTTER = 0.5;
const PAPER = '#04060A';
const FACES = { display: '"Fraunces"', plain: '"Jakarta"' } as const;
const WEIGHTS = { display: 480, plain: 560 } as const;
const IVORY = '#F4E9D6';
const GRAIN = 1.5;

/** The same machine, with somebody beside it who writes down where every piece is. */
function watched(machine: Machine, aside: (part?: string) => number) {
  const pieces: THREE.Matrix4[] = [];
  const parts: (string | undefined)[] = [];
  const seen = { now: {} as Readonly<Record<string, number>>, pieces };
  const make: Machine['make'] = (bench) => {
    const live = machine.make({ ...bench, piece: (shape, part) => { const own = bench.piece(shape, part); pieces.push(own); parts.push(part); return own; } });
    return (now, dt) => { seen.now = now; live(now, dt); pieces.forEach((own, i) => { own.elements[12]! += aside(parts[i]); }); };
  };
  return { machine: { ...machine, make }, seen };
}

type Setup = { film: Film; scale: number; exposures: number };

/** Points spread evenly over a disc, the same every time. */
const disc = (i: number, n: number): [number, number] => { const [far, turn] = [Math.sqrt((i + 0.5) / n), i * 2.399963]; return [Math.cos(turn) * far, Math.sin(turn) * far]; };
/** Points spread over a square of one pixel (R2 sequence). */
const inPixel = (i: number): [number, number] => [((0.5 + (i + 1) * 0.7548776662) % 1) - 0.5, ((0.5 + (i + 1) * 0.5698402910) % 1) - 0.5];

export function openSet(canvas: HTMLCanvasElement, { film, scale, exposures }: Setup) {
  const [width, height] = film.size.map((side) => Math.round(side * scale)) as [number, number];
  canvas.width = width;
  canvas.height = height;
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true })!;
  const sheet = new OffscreenCanvas(width, height);
  const pen = sheet.getContext('2d', { willReadFrequently: true })!;

  /* Light, from what a screen shows and back. */
  const toLight = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const STEPS = 16384;
  const toScreen = Float32Array.from({ length: STEPS + 1 }, (_, i) => { const v = i / STEPS; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); });
  const sum = new Float32Array(width * height * 3);
  const picture = new Uint8Array(width * height * 3);
  /* The grain of the film: it also keeps the dark from showing steps. */
  const TILE = 512;
  let seed = 7;
  const chance = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const grain = Float32Array.from({ length: TILE * TILE }, () => (chance() + chance() - 1) * GRAIN);

  const paint = (title: Title, now: number) => {
    const high = title.high * height;
    const voice = title.voice ?? 'display';
    pen.font = `${WEIGHTS[voice]} ${high}px ${FACES[voice]}`;
    pen.letterSpacing = `${(voice === 'display' ? -0.018 : -0.01) * high}px`;
    pen.textBaseline = 'alphabetic';
    pen.fillStyle = title.color ?? IVORY;
    const words = title.text.split(' ');
    const gap = pen.measureText(' ').width;
    const wide = words.map((word) => pen.measureText(word).width);
    const total = wide.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
    const base = title.y * height + high * 0.34;
    let x = (width - total) / 2;
    words.forEach((word, i) => {
      /* Each word comes up from under its line, one after the other, and goes on up when its time is over. */
      const comes = ease.arrive((now - title.at - i * 0.085) / 0.62);
      const goes = title.leaves === 'cut' ? 0 : ease.leave((now - title.until + 0.26 - i * 0.03) / 0.26);
      const from = (1 - comes) * 1.22 - goes * 1.22;
      if (comes > 0 && goes < 1) {
        pen.save();
        pen.beginPath();
        pen.rect(x - high * 0.2, base - high * 0.98, wide[i]! + high * 0.4, high * 1.3);
        pen.clip();
        pen.fillText(word, x, base + from * high);
        pen.restore();
      }
      x += wide[i]! + gap;
    });
  };
  /* Our name: the owner's own letters, cut out of the logo as they are. What is dark around them lets the picture through. */
  const NAME = { x: 110, y: 1062, wide: 860, high: 190, top: [17, 29], bottom: [163, 171], left: [42, 50], right: [836, 844] } as const;
  const name = new OffscreenCanvas(NAME.wide, NAME.high);
  const smooth = (low: number, high: number, value: number) => { const t = Math.max(0, Math.min(1, (value - low) / (high - low))); return t * t * (3 - 2 * t); };
  const cutName = async () => {
    const logo = new Image();
    logo.src = '/logo-1080.webp';
    await logo.decode();
    const own = name.getContext('2d')!;
    own.drawImage(logo, -NAME.x, -NAME.y);
    const cut = own.getImageData(0, 0, NAME.wide, NAME.high);
    /* Only what is near something bright belongs to a letter: the veins of the stone behind do not. */
    const near = new OffscreenCanvas(NAME.wide, NAME.high).getContext('2d')!;
    near.filter = 'grayscale(1) brightness(1.5) contrast(6) blur(5px) brightness(4)';
    near.drawImage(logo, -NAME.x, -NAME.y);
    const close = near.getImageData(0, 0, NAME.wide, NAME.high).data;
    for (let at = 0; at < cut.data.length; at += 4) {
      const [x, y] = [(at / 4) % NAME.wide, Math.floor(at / 4 / NAME.wide)];
      const bright = Math.max(cut.data[at]!, cut.data[at + 1]!, cut.data[at + 2]!) / 255;
      cut.data[at + 3] = 255 * smooth(0.06, 0.30, bright) * smooth(0.25, 0.7, close[at]! / 255) * smooth(NAME.top[0], NAME.top[1], y) * smooth(NAME.bottom[1], NAME.bottom[0], y) * smooth(NAME.left[0], NAME.left[1], x) * smooth(NAME.right[1], NAME.right[0], x);
    }
    own.putImageData(cut, 0, 0);
  };
  const sign = (now: number) => {
    const level = film.sign ? lit(film.sign, now) : 0;
    if (!level) return;
    const wide = film.sign!.wide * width;
    const high = (wide * NAME.high) / NAME.wide;
    pen.save();
    pen.imageSmoothingQuality = 'high';
    pen.globalAlpha = level;
    pen.drawImage(name, (width - wide) / 2, film.sign!.y * height - high / 2, wide, high);
    pen.restore();
  };
  const write = (where: 'behind' | 'front', now: number) => film.titles.filter((title) => (title.where ?? 'front') === where && now >= title.at && now < title.until).forEach((title) => paint(title, now));

  /** The wall behind: nearly black, a little warmer where the lamp is. */
  const wall = () => {
    pen.fillStyle = PAPER;
    pen.fillRect(0, 0, width, height);
    const glow = pen.createRadialGradient(width * 0.34, height * 0.2, 0, width * 0.34, height * 0.2, height * 0.62);
    glow.addColorStop(0, 'rgba(58, 46, 34, .30)');
    glow.addColorStop(0.45, 'rgba(26, 24, 26, .20)');
    glow.addColorStop(1, 'rgba(4, 6, 10, 0)');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, width, height);
  };

  const look = new THREE.Vector3();
  const reach = new THREE.Vector3();
  const place = (view: View, i: number) => (camera: THREE.PerspectiveCamera) => {
    camera.fov = view.fov;
    camera.aspect = width / height;
    camera.near = 0.02;
    camera.up.set(0, 1, 0);
    camera.position.set(...view.from);
    camera.lookAt(look.set(...view.to));
    camera.rotateZ(((view.roll ?? 0) * Math.PI) / 180);
    camera.updateProjectionMatrix();
    const matrix = camera.projectionMatrix.elements;
    const [px, py] = exposures > 1 ? inPixel(i) : [0, 0];
    matrix[8]! -= (2 * px) / width;
    matrix[9]! -= (2 * py) / height;
    const open = exposures > 1 ? view.open ?? 0 : 0;
    if (open > 0) {
      /* The eye moves over the lens, and what is sharp stays where it was. */
      camera.updateMatrixWorld();
      const far = -reach.set(...(view.sharp ?? view.to)).applyMatrix4(camera.matrixWorldInverse).z;
      const [lx, ly] = disc((i * 7) % exposures, exposures).map((value) => value * open) as [number, number];
      camera.translateX(lx);
      camera.translateY(ly);
      matrix[8]! -= (matrix[0]! * lx) / far;
      matrix[9]! -= (matrix[5]! * ly) / far;
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };

  let scene: InsideScene | null = null;
  let seen: ReturnType<typeof watched>['seen'] | null = null;
  let glows: Readonly<Record<string, string>> = {};
  let shot: Shot | null = null;
  let start = 0;
  let time = 0;
  let acted = 0;
  const step = (dt: number) => {
    const acts = shot!.acts ?? [];
    while (acted < acts.length && acts[acted]![0] <= time + 1e-6) { acts[acted]![1](scene!); acted += 1; }
    const [x, y] = shot!.light?.(time) ?? [0, 0];
    hand.x = x;
    hand.y = y;
    scene!.frame(dt);
    time += dt;
  };
  const expose = (i: number, dt: number) => {
    scene!.film(place(shot!.camera(Math.max(0, time)), i));
    step(dt);
    wall();
    write('behind', start + time);
    pen.globalAlpha = shot!.dim?.(time) ?? 1;
    if (shot!.stage !== 'water') pen.drawImage(canvas, 0, 0);
    pen.globalAlpha = 1;
    sign(start + time);
    write('front', start + time);
    const { data } = pen.getImageData(0, 0, width, height);
    for (let from = 0, to = 0; from < data.length; from += 4, to += 3) {
      sum[to]! += toLight[data[from]!]!;
      sum[to + 1]! += toLight[data[from + 1]!]!;
      sum[to + 2]! += toLight[data[from + 2]!]!;
    }
  };
  const open = SHUTTER / film.fps / exposures;
  const closed = (1 - SHUTTER) / film.fps;

  return {
    size: [width, height] as const,
    ready: () => Promise.all([cutName(), ...Object.entries(FACES).map(([voice, face]) => document.fonts.load(`${WEIGHTS[voice as keyof typeof FACES]} 100px ${face}`, 'Aáñ¿¡'))]),
    /** Puts a shot on the set, and goes to one of its pictures without drawing what comes before. */
    begin(index: number, first: number) {
      scene?.dispose();
      shot = film.shots[index]!;
      start = film.shots.slice(0, index).reduce((all, { seconds }) => all + seconds, 0);
      const watch = watched(insides[shot.stage === 'water' ? 'tap' : shot.stage], (part) => (film.swaps ?? []).filter((swap) => swap.part === part).reduce((all, swap) => all + swapped(swap, start + time), 0));
      seen = watch.seen;
      glows = {};
      scene = createInsideScene(watch.machine)(gl, width, height);
      const lit = scene.glow;
      scene.glow = (next) => { glows = next; lit(next); };
      acted = 0;
      const warm = shot.warm ?? 1;
      time = -warm;
      /* What is not seen is drawn as small as a stamp. */
      scene.resize(16, 16);
      scene.film(place(shot.camera(0), 0));
      for (let i = 0; i < Math.round(warm * 60); i += 1) step(1 / 60);
      time = 0;
      for (let picture = 0; picture < first; picture += 1) { for (let i = 0; i < exposures; i += 1) step(open); step(closed); }
      scene.resize(width, height);
    },
    /** Writes down one shot instead of filming it: where everything is at each picture, for the big camera (blender/film.py). */
    score(index: number) {
      this.begin(index, 0);
      scene!.resize(16, 16);
      const own = shot!;
      const rounded = (values: readonly number[]) => values.map((value) => Math.round(value * 1e6) / 1e6);
      const written = () => ({ view: own.camera(time), light: own.light?.(time) ?? [0, 0], dim: own.dim?.(time) ?? 1, glows, now: Object.fromEntries(Object.entries(seen!.now).map(([key, value]) => [key, Math.round(value * 1e5) / 1e5])), pieces: seen!.pieces.map(({ elements }) => rounded(elements)) });
      const frames = [written()];
      for (let i = 0; i < Math.round(own.seconds * film.fps); i += 1) { for (let part = 0; part < 4; part += 1) step(1 / film.fps / 4); frames.push(written()); }
      return { name: own.name, stage: own.stage, start, seconds: own.seconds, frames };
    },
    /** Only what is written over the picture, to be laid on what the big camera filmed. */
    lettered(number: number) {
      pen.clearRect(0, 0, width, height);
      const letters = new Uint8ClampedArray(width * height * 4);
      const many = 6;
      const all = new Float32Array(width * height * 4);
      const now = number / film.fps;
      if (![...film.titles, ...(film.sign ? [film.sign] : [])].some(({ at, until }) => now >= at - 0.1 && now <= until + 0.1)) return letters;
      for (let i = 0; i < many; i += 1) {
        pen.clearRect(0, 0, width, height);
        sign(now + (i / many) * (SHUTTER / film.fps));
        write('behind', now + (i / many) * (SHUTTER / film.fps));
        write('front', now + (i / many) * (SHUTTER / film.fps));
        const { data } = pen.getImageData(0, 0, width, height);
        for (let at = 0; at < data.length; at += 4) { const a = data[at + 3]!; if (a) { all[at]! += data[at]! * a; all[at + 1]! += data[at + 1]! * a; all[at + 2]! += data[at + 2]! * a; all[at + 3]! += a; } }
      }
      for (let at = 0; at < all.length; at += 4) { const a = all[at + 3]!; if (a) { letters[at] = all[at]! / a; letters[at + 1] = all[at + 1]! / a; letters[at + 2] = all[at + 2]! / a; letters[at + 3] = a / many; } }
      return letters;
    },
    /** Films the next picture. */
    next(number: number) {
      sum.fill(0);
      for (let i = 0; i < exposures; i += 1) expose(i, open);
      scene!.resize(16, 16);
      step(closed);
      scene!.resize(width, height);
      const [ox, oy] = [(number * 197) % TILE, (number * 331) % TILE];
      for (let y = 0, at = 0; y < height; y += 1) {
        const row = ((y + oy) % TILE) * TILE;
        for (let x = 0; x < width; x += 1) {
          const noise = grain[row + ((x + ox) % TILE)]!;
          for (let c = 0; c < 3; c += 1, at += 1) picture[at] = Math.max(0, Math.min(255, toScreen[Math.min(STEPS, Math.round((sum[at]! / exposures) * STEPS))]! + noise + 0.5));
        }
      }
      return picture;
    },
  };
}
