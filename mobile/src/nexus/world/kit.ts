/* eslint-disable ts-patterns/no-magic-numbers -- a modelling kit: segment counts and default sizes are named by their parameters */
/**
 * The miniature-world modelling kit (directive, chapter 09).
 *
 * Every district's world is built from real geometry: boxes, cylinders,
 * cones and spheres placed in metres, coloured per vertex. Still parts are
 * merged into one mesh per material, so a whole district costs two draw calls
 * plus one per moving part. Moving parts are separate groups that the
 * district's animation turns, slides or scales every frame; nothing is a
 * picture and nothing is a recorded clip.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type P3 = [number, number, number];
export type Anim = (t: number) => void;

/** Lit, faceted surfaces: the miniature look. */
export const SOLID = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
/** Things that give light: windows, lamps, screens, candles. */
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

const ZERO: P3 = [0, 0, 0];
const scratch = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const c = new THREE.Color();

function prepare(src: THREE.BufferGeometry, color: THREE.ColorRepresentation, at: P3, rot: P3, scale: P3): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src;
  g.deleteAttribute('uv');
  scratch.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...rot)), new THREE.Vector3(...scale));
  g.applyMatrix4(scratch);
  c.set(color);
  const n = g.getAttribute('position').count;
  const colors = new Float32Array(n * 3);
  Array.from({ length: n }).forEach((_, i) => colors.set([c.r, c.g, c.b], i * 3));
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

export class Kit {
  readonly group = new THREE.Group();
  readonly anims: Anim[] = [];
  private solid: THREE.BufferGeometry[] = [];
  private glow: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, at: P3, rot: P3 = ZERO, scale: P3 = [1, 1, 1], lit = false): this {
    (lit ? this.glow : this.solid).push(prepare(geo, color, at, rot, scale));
    return this;
  }

  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, at: P3, rot: P3 = ZERO, lit = false): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, [at[0], at[1] + h / 2, at[2]], rot, [1, 1, 1], lit);
  }

  cyl(rTop: number, rBottom: number, h: number, color: THREE.ColorRepresentation, at: P3, seg = 8, rot: P3 = ZERO, lit = false): this {
    return this.add(new THREE.CylinderGeometry(rTop, rBottom, h, seg), color, [at[0], at[1] + h / 2, at[2]], rot, [1, 1, 1], lit);
  }

  cone(r: number, h: number, color: THREE.ColorRepresentation, at: P3, seg = 6, rot: P3 = ZERO): this {
    return this.add(new THREE.ConeGeometry(r, h, seg), color, [at[0], at[1] + h / 2, at[2]], rot);
  }

  ball(r: number, color: THREE.ColorRepresentation, at: P3, detail = 0, lit = false): this {
    return this.add(new THREE.IcosahedronGeometry(r, detail), color, at, ZERO, [1, 1, 1], lit);
  }

  /** A part that moves on its own: built around its own origin, placed at `at`. */
  part(at: P3, build: (k: Kit) => void): THREE.Group {
    const k = new Kit();
    build(k);
    const g = k.finish();
    g.position.set(...at);
    this.group.add(g);
    this.anims.push(...k.anims);
    return g;
  }

  animate(fn: Anim): this {
    this.anims.push(fn);
    return this;
  }

  /** Merge the still geometry: one mesh per material. */
  finish(): THREE.Group {
    const meshes = [
      [this.solid, SOLID],
      [this.glow, GLOW],
    ] as const;
    meshes.forEach(([list, mat]) => {
      if (list.length === 0) return;
      const merged = mergeGeometries([...list], false);
      if (merged) this.group.add(new THREE.Mesh(merged, mat));
      list.forEach((g) => g.dispose());
    });
    this.solid = [];
    this.glow = [];
    return this.group;
  }
}

/** Small pieces every world reuses. */
export const piece = {
  tree(k: Kit, at: P3, s = 1, leaf: THREE.ColorRepresentation = '#3f7d4a'): void {
    k.cyl(0.012 * s, 0.016 * s, 0.07 * s, '#5a3a22', at, 5);
    k.cone(0.06 * s, 0.13 * s, leaf, [at[0], at[1] + 0.06 * s, at[2]], 6);
  },
  palm(k: Kit, at: P3, s = 1): void {
    k.cyl(0.008 * s, 0.013 * s, 0.16 * s, '#7a5a3a', at, 5);
    Array.from({ length: 5 }).forEach((_, i) => {
      const a = (i / 5) * Math.PI * 2;
      k.box(0.11 * s, 0.006 * s, 0.03 * s, '#4c9a52', [at[0] + Math.cos(a) * 0.04 * s, at[1] + 0.155 * s, at[2] + Math.sin(a) * 0.04 * s], [0, -a, -0.35]);
    });
  },
  person(k: Kit, at: P3, color: THREE.ColorRepresentation, s = 1): void {
    k.cyl(0.012 * s, 0.017 * s, 0.045 * s, color, at, 6);
    k.ball(0.012 * s, '#e8c4a0', [at[0], at[1] + 0.058 * s, at[2]]);
  },
  house(k: Kit, at: P3, w: number, h: number, wall: THREE.ColorRepresentation, roof: THREE.ColorRepresentation, rotY = 0): void {
    k.box(w, h, w * 0.8, wall, at, [0, rotY, 0]);
    k.add(new THREE.ConeGeometry(w * 0.78, h * 0.55, 4), roof, [at[0], at[1] + h + h * 0.27, at[2]], [0, rotY + Math.PI / 4, 0], [1, 1, 0.8]);
    k.box(w * 0.22, h * 0.32, 0.004, '#ffd27a', [at[0], at[1] + h * 0.3, at[2] + w * 0.4 + 0.002], [0, rotY, 0], true);
  },
  lamp(k: Kit, at: P3, s = 1): void {
    k.cyl(0.004 * s, 0.005 * s, 0.12 * s, '#2a2622', at, 5);
    k.ball(0.014 * s, '#ffd88a', [at[0], at[1] + 0.125 * s, at[2]], 0, true);
  },
};
