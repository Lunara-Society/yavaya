import * as THREE from 'three';

/**
 * A forge: pipes, rods, turned pieces and skins are beaten into one piece, each keeping its own colour, shine and name, so a
 * whole machine is drawn in one stroke. Everything is in metres; x is along the machine, y is up, z is towards who looks.
 */
export type Point = readonly [number, number, number];
export type Look = {
  tint: Point;
  /** From chalk, 0, to a mirror, 1. */
  gloss: number;
  /** From lacquer over a colour, 0, to bare metal, 1. */
  metal: number;
  /** What it belongs to, for the light that singles it out. 0 belongs to nothing. */
  part?: number;
  /** Painted the colour its owner chose. */
  painted?: boolean;
  /** A shell that is cut open to look inside (insideScene.ts). */
  shell?: boolean;
};

const UP = new THREE.Vector3(0, 1, 0);
const vector = (point: Point) => new THREE.Vector3(...point);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const towards = (axis: Point) => new THREE.Quaternion().setFromUnitVectors(UP, vector(axis).normalize());

/** How finely things are finished. A phone never comes close enough to see a corner; a film does, and says so (tools/studio). */
export const finish = { fine: false };
const FINER = 4;
/** What has this many sides or fewer is a nut: its sides are flat, and stay that many. */
const NUT = 8;
const sides = (many: number) => (finish.fine && many > NUT ? many * FINER : many);
/** An edge that was only broken, not rounded: as wide as this, and only where the line turns more than this. */
const EDGE = { wide: 0.0024, turns: 0.9, steps: 6 };
type Profile = readonly (readonly [number, number])[];
/** The same line without corners: a slow bend becomes one curve, and a sharp edge is broken as a tool would. */
function softened(profile: Profile): Profile {
  return profile.flatMap((point, i) => {
    const [before, after] = [profile[i - 1], profile[i + 1]];
    if (!before || !after) return [point];
    const [a, b] = [before, after].map((other) => Math.hypot(other[0] - point[0], other[1] - point[1])) as [number, number];
    if (!a || !b) return [point];
    const turn = Math.acos(Math.max(-1, Math.min(1, ((point[0] - before[0]) * (after[0] - point[0]) + (point[1] - before[1]) * (after[1] - point[1])) / (a * b))));
    const cut = turn > EDGE.turns ? Math.min(EDGE.wide, 0.25 * Math.min(a, b)) : 0.5 * Math.min(a, b);
    const [start, end] = [[before, a], [after, b]].map(([other, far]) => [0, 1].map((side) => point[side]! + (((other as readonly [number, number])[side]! - point[side]!) * cut) / (far as number))) as [number[], number[]];
    return range(EDGE.steps + 1).map((step) => { const t = step / EDGE.steps; return [0, 1].map((side) => (1 - t) ** 2 * start[side]! + 2 * t * (1 - t) * point[side]! + t * t * end[side]!) as unknown as readonly [number, number]; });
  });
}

/** A pipe bent through some points. */
export const pipe = (points: readonly Point[], radius: number, { along = points.length * 8, around = 10 } = {}): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(vector), false, 'centripetal'), sides(along), radius, sides(around), false);

/** A rod from one point to another, as wide at each end as it is told. */
export function rod(from: Point, to: Point, start: number, end = start, around = 14): THREE.BufferGeometry {
  const [a, b] = [vector(from), vector(to)];
  const shape = new THREE.CylinderGeometry(end, start, a.distanceTo(b), sides(around), 1);
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()));
  return shape.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** Turned on a lathe: a profile of [radius, height] spun around an axis and set in its place. */
export function turned(profile: Profile, at: Point, axis: Point = [0, 0, 1], around = 36): THREE.BufferGeometry {
  const round = new THREE.LatheGeometry((finish.fine ? softened(profile) : profile).map(([radius, height]) => new THREE.Vector2(radius, height)), sides(around));
  const shape = around > NUT ? round : round.toNonIndexed();
  if (around <= NUT) shape.computeVertexNormals();
  shape.applyQuaternion(towards(axis));
  return shape.translate(...at);
}

/** A ring around z, or around another axis. */
export function ring(at: Point, radius: number, thick: number, { axis = [0, 0, 1] as Point, around = 64, across = 12 } = {}): THREE.BufferGeometry {
  const shape = new THREE.TorusGeometry(radius, thick, sides(across), sides(around));
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), vector(axis).normalize()));
  return shape.translate(...at);
}

/** A rib across x: half as wide as `wide`, so far up and so far down from its middle. `square` goes from round, 2, to a box, 8. */
export type Rib = { at: Point; wide: number; up: number; down: number; square?: number };

/** A smooth line through points that never swings past them (Fritsch and Carlson): `at` says how high it is at any x. */
function through(xs: readonly number[], ys: readonly number[]): (x: number) => number {
  const rise = range(xs.length - 1).map((i) => (ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]!));
  const slope = xs.map((_, i) => {
    const [before, after] = [rise[i - 1] ?? rise[0]!, rise[i] ?? rise.at(-1)!];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return (x) => {
    const i = Math.max(0, Math.min(xs.length - 2, xs.findLastIndex((start) => start <= x)));
    const wide = xs[i + 1]! - xs[i]!;
    const t = (x - xs[i]!) / wide;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * ys[i]! + (t3 - 2 * t2 + t) * wide * slope[i]! + (3 * t2 - 2 * t3) * ys[i + 1]! + (t3 - t2) * wide * slope[i + 1]!;
  };
}

/** The same ribs with `more` between each two, so the skin over them has no corners. They have to go from front to back. */
export function smooth(ribs: readonly Rib[], more = 5): Rib[] {
  const xs = ribs.map(({ at }) => at[0]);
  const line = (of: (rib: Rib) => number) => through(xs, ribs.map(of));
  const [y, z, wide, up, down, square] = [line(({ at }) => at[1]), line(({ at }) => at[2]), line((rib) => rib.wide), line((rib) => rib.up), line((rib) => rib.down), line((rib) => rib.square ?? 2.4)];
  const places = range(ribs.length - 1).flatMap((i) => range(more).map((j) => xs[i]! + ((xs[i + 1]! - xs[i]!) * j) / more));
  return [...places, xs.at(-1)!].map((x) => ({ at: [x, y(x), z(x)], wide: wide(x), up: up(x), down: down(x), square: square(x) }));
}

/** A skin stretched over ribs, closed at both ends: a tank, a seat, a casing. `open` leaves them open, for what has a hole through it. */
export function skin(ribs: readonly Rib[], many = 28, open = false): THREE.BufferGeometry {
  const around = sides(many);
  const bent = (value: number, power: number) => Math.sign(value) * Math.pow(Math.abs(value), 2 / power);
  const points = ribs.flatMap(({ at: [x, y, z], wide, up, down, square = 2.4 }) => range(around).map((i): Point => {
    const angle = (i / around) * Math.PI * 2;
    const [side, high] = [bent(Math.cos(angle), square), bent(Math.sin(angle), square)];
    return [x, y + high * (high > 0 ? up : down), z + side * wide];
  }));
  const [first, last] = [ribs[0]!.at, ribs.at(-1)!.at];
  const faces = range(ribs.length - 1).flatMap((r) => range(around).flatMap((i) => {
    const [a, b] = [r * around + i, r * around + ((i + 1) % around)];
    return [a, b, a + around, b, b + around, a + around];
  }));
  const [front, back] = [points.length, points.length + 1];
  const end = (ribs.length - 1) * around;
  const caps = range(around).flatMap((i) => { const j = (i + 1) % around; return [front, j, i, back, end + i, end + j]; });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute([...points, first, last].flat(), 3));
  shape.setIndex(open ? faces : [...faces, ...caps]);
  shape.computeVertexNormals();
  return shape;
}

/** A slice of something that stands: how high it is, half as wide and half as deep, and where its middle is. */
export type Slice = { y: number; wide: number; deep: number; x?: number; z?: number; square?: number };

/** A skin around something that stands: up its outside and, for a vessel, over its rim and down its inside. Each stretch goes only up or only down. `ring` joins its end to its beginning. */
export function standing(stretches: readonly (readonly Slice[])[], { around = 40, more = 4, ring = false } = {}): THREE.BufferGeometry {
  const ribs = stretches.flatMap((slices) => {
    const lying = slices.map(({ y, wide, deep, x = 0, z = 0, square = 2.4 }): Rib => ({ at: [y, -x, z], wide: deep, up: wide, down: wide, square }));
    return lying[0]!.at[0] < lying.at(-1)!.at[0] ? smooth(lying, sides(more * 3) / 3) : smooth(lying.reverse(), sides(more * 3) / 3).reverse();
  });
  return skin(ring ? [...ribs, ribs[0]!] : ribs, around, ring).rotateZ(Math.PI / 2);
}

/** A block with soft edges. `lean` tips it around z. */
export function block(at: Point, [long, high, deep]: Point, { square = 7, lean = 0 } = {}): THREE.BufferGeometry {
  const [w, up] = [deep / 2, high / 2];
  const soft = Math.min(long, high, deep) * 0.16;
  const rib = (x: number, less: number): Rib => ({ at: [x, 0, 0], wide: w - less, up: up - less, down: up - less, square });
  const shape = skin([rib(-long / 2, soft), rib(-long / 2 + soft * 0.35, soft * 0.3), rib(-long / 2 + soft, 0), rib(long / 2 - soft, 0), rib(long / 2 - soft * 0.35, soft * 0.3), rib(long / 2, soft)], 20);
  return shape.rotateZ(lean).translate(...at);
}

/** A toothed wheel around z, with a round hole in the middle and some more around it. */
export function toothed(at: Point, radius: number, teeth: number, thick: number, { hole = radius * 0.42, holes = 0, tall = 0.007 } = {}): THREE.BufferGeometry {
  const outline = new THREE.Shape(range(teeth * 4).map((i) => {
    const angle = (i / (teeth * 4)) * Math.PI * 2;
    const far = radius + (i % 4 === 1 || i % 4 === 2 ? tall / 2 : -tall / 2);
    return new THREE.Vector2(Math.cos(angle) * far, Math.sin(angle) * far);
  }));
  const cut = (x: number, y: number, r: number) => outline.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true) as THREE.Path);
  cut(0, 0, hole);
  const middle = (hole + radius) / 2;
  range(holes).forEach((i) => { const angle = (i / holes) * Math.PI * 2; cut(Math.cos(angle) * middle, Math.sin(angle) * middle, (radius - hole) * 0.27); });
  return new THREE.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: false, curveSegments: 18 }).translate(at[0], at[1], at[2] - thick / 2);
}

/** A mudguard: part of a hoop around z, from one angle to another, rounded across. */
export function hoop([x, y, z]: Point, radius: number, from: number, to: number, half: number, { along = 36, across = 10, round = 0.022 } = {}): THREE.BufferGeometry {
  const shape = new THREE.BufferGeometry();
  const points = range(along + 1).flatMap((i) => {
    // Narrower where it ends, as they are cut.
    const part = i / along;
    const [angle, narrow] = [from + (to - from) * part, half * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, Math.max(0, part))) ** 0.5)];
    return range(across + 1).map((j): Point => {
      const side = (j / across) * 2 - 1;
      const far = radius - round * side * side;
      return [x + Math.cos(angle) * far, y + Math.sin(angle) * far, z + side * narrow];
    });
  });
  const wide = across + 1;
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  shape.setIndex(range(along).flatMap((i) => range(across).flatMap((j) => { const a = i * wide + j; return [a, a + 1, a + wide, a + 1, a + wide + 1, a + wide]; })));
  shape.computeVertexNormals();
  return shape;
}

/** How many straight pieces make one turn of a spring. */
const WINDING = 12;
/** A spring wound from one point to another. */
export function spring(from: Point, to: Point, radius: number, turns: number, wire: number): THREE.BufferGeometry {
  const [a, b] = [vector(from), vector(to)];
  const long = a.distanceTo(b);
  const steps = turns * WINDING;
  const wound = range(steps + 1).map((i): Point => { const angle = (i / WINDING) * Math.PI * 2; return [Math.cos(angle) * radius, (i / steps) * long, Math.sin(angle) * radius]; });
  const shape = pipe(wound, wire, { along: steps, around: 5 });
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.sub(a).normalize()));
  return shape.translate(...from);
}

/** The same on the other side of the machine. */
export function mirrored(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  const other = shape.clone().scale(1, 1, -1);
  const index = other.getIndex();
  if (index) other.setIndex(range(index.count / 3).flatMap((i) => [index.getX(i * 3), index.getX(i * 3 + 2), index.getX(i * 3 + 1)]));
  return other;
}

/** Collects shapes and casts them as one. */
export function forge() {
  const pieces: { shape: THREE.BufferGeometry; look: Look }[] = [];
  return {
    add(look: Look, ...shapes: THREE.BufferGeometry[]) { shapes.forEach((shape) => pieces.push({ shape, look })); },
    cast(): THREE.BufferGeometry {
      const count = pieces.reduce((sum, { shape }) => sum + shape.getAttribute('position').count, 0);
      const [position, normal, tint, fact] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 4)];
      const index: number[] = [];
      pieces.reduce((start, { shape, look }) => {
        const own = shape.getAttribute('position').count;
        position.set(shape.getAttribute('position').array, start * 3);
        normal.set(shape.getAttribute('normal').array, start * 3);
        range(own).forEach((i) => { tint.set(look.tint, (start + i) * 3); fact.set([look.gloss, look.metal, look.part ?? 0, look.painted || look.shell ? 1 : 0], (start + i) * 4); });
        const order = shape.getIndex();
        range(order?.count ?? own).forEach((i) => index.push(start + (order ? order.getX(i) : i)));
        shape.dispose();
        return start + own;
      }, 0);
      const whole = new THREE.BufferGeometry();
      whole.setAttribute('position', new THREE.BufferAttribute(position, 3));
      whole.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      whole.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
      whole.setAttribute('fact', new THREE.BufferAttribute(fact, 4));
      whole.setIndex(index);
      return whole;
    },
  };
}
