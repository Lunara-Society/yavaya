import * as THREE from 'three';
import { damp, type Gl, type Scene3D } from './kit.ts';
import type { Turnable } from './orbit.ts';
import { ground, makePieces, matter, type Piece } from './parts.ts';
import { makeTable } from './table.ts';

/**
 * A piece of land beside a football pitch, both to the same scale: the one measure everybody here
 * has walked. The maize fills the land as it is dialled.
 */
export type FieldScene = Scene3D & Turnable & {
  /** Square metres. */
  setArea: (area: number) => void;
};

const PITCH = { long: 105, wide: 68 };
const ROWS = 15;
const PLANTS = ROWS * ROWS;
const GAP = 14;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const chance = (seed: number) => { const x = Math.sin(seed * 78.233) * 43758.5453; return x - Math.floor(x); };

/** A maize plant: a stalk and long leaves that rise and fall, as one light shape. */
function maize(): THREE.BufferGeometry {
  const leaves = range(5).flatMap((i) => {
    const angle = i * 2.4;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const base = 0.22 + i * 0.13;
    const spine = [0, 0.5, 1].map((t) => [x * t * 0.46, base + Math.sin(t * 2.2) * 0.26, z * t * 0.46] as const);
    const wide = [0.02, 0.055, 0.004];
    const edge = (n: number, side: number) => [spine[n]![0] - z * wide[n]! * side, spine[n]![1], spine[n]![2] + x * wide[n]! * side] as const;
    return [0, 1].flatMap((n) => [edge(n, 1), edge(n, -1), edge(n + 1, 1), edge(n + 1, 1), edge(n, -1), edge(n + 1, -1)]);
  });
  const stalk = range(3).flatMap((i) => { const [a, b] = [(i * 2 * Math.PI) / 3, ((i + 1) * 2 * Math.PI) / 3]; const p = (t: number, y: number) => [Math.cos(t) * 0.03 * (1.2 - y), y, Math.sin(t) * 0.03 * (1.2 - y)] as const; return [p(a, 0), p(b, 0), p(a, 1), p(a, 1), p(b, 0), p(b, 1)]; });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([...stalk, ...leaves].flat()), 3));
  shape.computeVertexNormals();
  return shape;
}

export function createFieldScene(gl: Gl, width: number, height: number): FieldScene {
  const view = makeTable(gl, width, height, { far: 5.3, high: 0.0, turn: -0.5, tilt: 0.72, lowest: 0.25, highest: 1.3 });
  const plants = makePieces(maize(), matter('if (!gl_FrontFacing) N = -N; c *= .55 + .75 * vAt.y; c = mix(c, vec3(.46, .36, .12), smoothstep(.86, 1., vAt.y) * .7); shine = .06;', {}, { side: THREE.DoubleSide }), PLANTS);
  const soil = makePieces(new THREE.BoxGeometry(1, 1, 1), matter('float top = step(.499, vAt.y); float row = abs(fract(vAt.x * 15.) - .5) * 2.; c *= mix(.7, .55 + .7 * row, top) * (.8 + .4 * noise(vPlace.xz * 70.)); shine = .02;'), 1);
  const pitch = makePieces(new THREE.BoxGeometry(1, 1, 1), matter(/* glsl */ `
    float top = step(.499, vAt.y);
    vec2 m = vAt.xz * vec2(105., 68.);
    c *= mix(.6, .84 + .22 * step(.5, fract(m.x / 11.)), top) * (.86 + .24 * noise(m * 1.4));
    vec2 e = vec2(52.5, 34.) - abs(m);
    float line = step(min(e.x, e.y), .55) * step(0., min(e.x, e.y)) + step(abs(m.x), .28) + step(abs(length(m) - 9.15), .30);
    vec2 area = vec2(52.5 - abs(m.x), abs(m.y));
    line += step(abs(area.x - 16.5), .28) * step(area.y, 20.16) + step(abs(area.y - 20.16), .28) * step(area.x, 16.5);
    line += step(abs(area.x - 5.5), .28) * step(area.y, 9.16) + step(abs(area.y - 9.16), .28) * step(area.x, 5.5);
    c = mix(c, vec3(.62, .62, .56), clamp(line, 0., 1.) * top * .8);`), 1);
  const goals = makePieces(new THREE.BoxGeometry(1, 1, 1), matter(), 2);
  view.table.add(ground(2.5), soil.mesh, plants.mesh, pitch.mesh, goals.mesh);

  const scale = { value: 1 };
  let area = 7000;
  let side = Math.sqrt(area);
  let drawn = -1;

  const lay = () => {
    const whole = side + GAP + PITCH.long;
    scale.value = 2.5 / Math.max(whole, 150);
    const s = scale.value;
    const left = (-whole / 2) * s;
    const land = [left + (side / 2) * s, 0] as const;
    const deep = side * s;
    soil.place([{ at: [land[0], 0.012, land[1]], size: [deep, 0.024, deep], tint: [0.16, 0.095, 0.055] }]);
    const tall = Math.max(0.055, Math.min(0.14, deep * 0.12));
    plants.place(range(PLANTS).map((i): Piece => {
      const [c, r] = [i % ROWS, Math.floor(i / ROWS)];
      const grown = 0.8 + chance(i) * 0.4;
      return {
        at: [land[0] + ((c + 0.5) / ROWS - 0.5) * deep, 0.024, land[1] + ((r + 0.5) / ROWS - 0.5) * deep + (chance(i + 7) - 0.5) * (deep / ROWS) * 0.4],
        size: [tall * 0.9, tall * grown, tall * 0.9], turn: chance(i + 3) * 6.28, tint: [0.13 + chance(i + 1) * 0.05, 0.26 + chance(i + 2) * 0.07, 0.075],
      };
    }));
    const x = left + (side + GAP + PITCH.long / 2) * s;
    pitch.place([{ at: [x, 0.012, 0], size: [PITCH.long * s, 0.024, PITCH.wide * s], tint: [0.075, 0.19, 0.075] }]);
    goals.place([-1, 1].map((end): Piece => ({ at: [x + end * (PITCH.long / 2) * s, 0.024 + 1.6 * s, 0], size: [0.5 * s, 3.2 * s, 9 * s], tint: [0.5, 0.5, 0.48] })));
  };

  return {
    drag: view.orbit.drag,
    release: view.orbit.release,
    setArea(next) { area = Math.max(20, next); },
    frame(dt) {
      side = damp(side, Math.sqrt(area), 7, dt);
      if (Math.abs(side - drawn) > drawn * 0.002) { lay(); drawn = side; }
      view.draw(dt);
    },
    resize: view.resize,
    dispose: view.dispose,
  };
}
