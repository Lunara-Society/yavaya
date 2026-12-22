import * as THREE from 'three';
import { damp, type Gl, type Scene3D } from './kit.ts';
import type { Turnable } from './orbit.ts';
import { ground, makePieces, matter, type Piece } from './parts.ts';
import { makeTable } from './table.ts';

/**
 * A room that builds itself, block by block, to the measures that are dialled: the walls rise course
 * by course with their joints staggered, around the door and the windows, so what has to be bought
 * is something one can look at.
 */
export type RoomSize = { wide: number; long: number; high: number; doors: number; windows: number; painted: boolean };
export type RoomScene = Scene3D & Turnable & { build: (size: RoomSize) => void };

/** One block with its joint, in metres. */
const BLOCK = { long: 0.4, high: 0.2, deep: 0.15 };
const JOINT = 0.012;
const DOOR = { wide: 0.9, high: 2.1 };
const WINDOW = { wide: 1.2, high: 1, sill: 1 };
const MOST = 2600;
/** The widest side of the room, whatever it measures, takes this much of the table. */
const FITS = 2.1;
const BUILD_SECONDS = 2.2;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const chance = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };

type Opening = { from: number; to: number; low: number; high: number };
type Wall = { length: number; x: number; z: number; turn: number; openings: Opening[] };

/** Where the doors and windows go: doors on the front, windows spread over the other walls. */
function wallsOf(size: RoomSize): Wall[] {
  const [w, l] = [size.wide, size.long];
  const sides = [
    { length: w, x: -w / 2, z: l / 2, turn: 0 },
    { length: l, x: w / 2, z: l / 2, turn: Math.PI / 2 },
    { length: w, x: w / 2, z: -l / 2, turn: Math.PI },
    { length: l, x: -w / 2, z: -l / 2, turn: -Math.PI / 2 },
  ];
  const spread = (count: number, wide: number, low: number, high: number, order: readonly number[], skip: Opening[][]): Opening[][] => {
    const perWall = order.map((_, i) => Math.floor(count / order.length) + (i < count % order.length ? 1 : 0));
    return sides.map((side, s) => {
      const n = perWall[order.indexOf(s)] ?? 0;
      const taken = skip[s] ?? [];
      return range(n).flatMap((i) => {
        const middle = (side.length * (i + 1)) / (n + 1) + (taken.length ? side.length * 0.22 : 0);
        const from = middle - wide / 2;
        return from > 0.3 && from + wide < side.length - 0.3 ? [{ from, to: from + wide, low, high }] : [];
      });
    });
  };
  const doors = spread(size.doors, DOOR.wide, 0, DOOR.high, [0, 1, 2, 3], []);
  const windows = spread(size.windows, WINDOW.wide, WINDOW.sill, WINDOW.sill + WINDOW.high, [1, 3, 2, 0], doors);
  return sides.map((side, i) => ({ ...side, openings: [...doors[i]!, ...windows[i]!] }));
}

const FACE = /* glsl */ `
  vec2 q = vec2(abs(vAt.x) > .499 ? vAt.z * vSize.z : vAt.x * vSize.x, vAt.y * vSize.y);
  c *= .80 + .34 * noise(q * 190. + vFact.x) ;
  c *= .92 + .12 * hash(vec2(vFact.x, 3.));
  /* The hollow of the block, seen from above until the next course covers it. */
  vec2 hole = abs(vec2(abs(vAt.x) - .24, vAt.z)) - vec2(.17, .26);
  c = mix(c, c * .22, step(.499, vAt.y) * step(max(hole.x, hole.y), 0.));
  c = mix(c, vec3(.50, .40, .27) * (.9 + .12 * noise(vPlace.xy * 40.)), painted * vFact.y * (1. - step(.499, abs(vAt.y))));`;

export function createRoomScene(gl: Gl, width: number, height: number): RoomScene {
  const view = makeTable(gl, width, height, { far: 6.4, high: 0.3, turn: -0.62, tilt: 0.62, lowest: 0.18, highest: 1.35 });
  const painted = { value: 0 };
  const blocks = makePieces(new THREE.BoxGeometry(1, 1, 1), matter(FACE, { painted }, {}, 'uniform float painted;'), MOST);
  const slab = makePieces(new THREE.BoxGeometry(1, 1, 1), matter('c *= .82 + .3 * noise(vPlace.xz * 60.); shine = .04;'), 1);
  const floor = ground(2.6);
  floor.position.y = -0.062;
  view.table.add(floor, slab.mesh, blocks.mesh);

  let courses: number[] = [];
  let shown = 0;
  let total = 0;
  let paint = 0;

  return {
    drag: view.orbit.drag,
    release: view.orbit.release,
    build(size) {
      const scale = FITS / Math.max(size.wide, size.long, size.high * 1.1);
      const pieces: Array<Piece & { course: number }> = [];
      const rows = Math.round(size.high / BLOCK.high);
      wallsOf(size).forEach((wall, w) => {
        const [cos, sin] = [Math.cos(wall.turn), Math.sin(wall.turn)];
        range(rows).forEach((row) => {
          const y = row * BLOCK.high;
          const shift = row % 2 ? -BLOCK.long / 2 : 0;
          range(Math.ceil(wall.length / BLOCK.long) + 1).forEach((n) => {
            const [from, to] = [Math.max(0, shift + n * BLOCK.long), Math.min(wall.length, shift + (n + 1) * BLOCK.long)];
            // A block that meets an opening is cut where the opening begins, as a mason does.
            const cuts = wall.openings.filter((o) => y + BLOCK.high / 2 > o.low && y + BLOCK.high / 2 < o.high);
            const parts = cuts.reduce<Array<[number, number]>>((left, o) => left.flatMap(([a, b]): Array<[number, number]> => (o.to <= a || o.from >= b ? [[a, b]] : [[a, Math.max(a, o.from)], [Math.min(b, o.to), b]])), [[from, to]]).filter(([a, b]) => b - a > 0.06);
            parts.forEach(([a, b]) => {
              if (pieces.length >= MOST) return;
              const middle = (a + b) / 2;
              const seed = w * 977 + row * 61 + n;
              const grey = 0.27 + chance(seed) * 0.05;
              pieces.push({
                course: row,
                at: [(wall.x + cos * middle) * scale, (y + BLOCK.high / 2) * scale, (wall.z - sin * middle) * scale],
                size: [(b - a - JOINT) * scale, (BLOCK.high - JOINT) * scale, BLOCK.deep * scale],
                turn: wall.turn, tint: [grey, grey * 0.985, grey * 0.95], fact: [chance(seed + 5) * 90, 1, 0, 0],
              });
            });
          });
        });
      });
      // Laid from the ground up: what is drawn first is what was laid first.
      pieces.sort((a, b) => a.course - b.course);
      blocks.place(pieces);
      total = pieces.length;
      courses = pieces.map((piece) => piece.course);
      slab.place([{ at: [0, -0.03, 0], size: [(size.wide + 0.4) * scale, 0.06, (size.long + 0.4) * scale], tint: [0.2, 0.195, 0.185] }]);
      view.look({ high: (size.high * scale) / 2 - 0.05, far: 5.9 + size.high * scale * 0.9 });
      paint = size.painted ? 1 : 0;
      shown = Math.min(shown, total);
      if (shown < 1) shown = 1;
    },
    frame(dt) {
      if (shown < total) shown = Math.min(total, shown + Math.max(8, total / BUILD_SECONDS) * dt);
      blocks.mesh.count = Math.max(0, Math.floor(shown));
      painted.value = damp(painted.value, shown >= total && courses.length ? paint : 0, 2.4, dt);
      view.draw(dt);
    },
    resize: view.resize,
    dispose: view.dispose,
  };
}
