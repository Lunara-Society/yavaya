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

/**
 * The miniature look (AX-D067), baked into the models so it costs the phone nothing per frame:
 * - contact shade: each thing standing on the ground darkens toward its foot (ambient occlusion);
 * - warm light from above: faces turned up take a warm tint, faces turned down fall into shadow;
 * - a soft shadow on the ground under each standing thing, leaning away from the key light.
 */
export const LOOK = {
  /** How dark a thing is at its foot, and how high the darkening reaches (model metres). */
  aoFloor: 0.84,
  aoReach: 0.03,
  /** Things flatter than this (floors, slabs) get no foot shading. */
  flat: 0.012,
  warmTop: [1.1, 1.04, 0.95] as const,
  under: 0.78,
  /** Which faces count as turned up or down (normal y). */
  facing: 0.5,
  shadow: {
    /** Only things whose foot is this close to the ground cast a ground shadow. */
    lowest: -0.002,
    highest: 0.03,
    /** Things wider than this (slabs, domes) cast none. */
    widest: 0.36,
    /** The shadow is this much larger than the footprint, plus a margin, just above the ground. */
    grow: 1.5,
    pad: 0.02,
    lift: 0.0015,
    /** How far it leans away from the key light, per metre of height. */
    lean: 0.35,
    darkness: 0.42,
  },
} as const;
/** The key light's direction across the ground (world/scene.ts puts it up, left and in front). */
export const AWAY_FROM_KEY: readonly [number, number] = [0.45, -0.89];

const SHADE_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SHADE_FRAG = /* glsl */ `
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  gl_FragColor = vec4(0.0, 0.0, 0.0, (1.0 - smoothstep(0.25, 1.0, r)) * ${LOOK.shadow.darkness.toFixed(2)});
}`;
/** Soft ground shadows: one merged mesh per world (and per moving part that stands on the ground). */
export const SHADE = new THREE.ShaderMaterial({
  vertexShader: SHADE_VERT, fragmentShader: SHADE_FRAG,
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
});

const smooth = (a: number, b: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** A soft shadow under a standing thing, or null if it does not stand on the ground. */
function shadowFor(g: THREE.BufferGeometry): THREE.BufferGeometry | null {
  g.computeBoundingBox();
  const bb = g.boundingBox;
  if (!bb) return null;
  const S = LOOK.shadow;
  const height = bb.max.y - bb.min.y;
  const w = bb.max.x - bb.min.x;
  const d = bb.max.z - bb.min.z;
  if (bb.min.y < S.lowest || bb.min.y > S.highest || height < LOOK.flat || Math.max(w, d) > S.widest) return null;
  const lean = height * S.lean;
  const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  quad.scale(w * S.grow + S.pad, 1, d * S.grow + S.pad);
  quad.translate((bb.min.x + bb.max.x) / 2 + AWAY_FROM_KEY[0] * lean, bb.min.y + S.lift, (bb.min.z + bb.max.z) / 2 + AWAY_FROM_KEY[1] * lean);
  return quad;
}

const ZERO: P3 = [0, 0, 0];
const scratch = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const c = new THREE.Color();

/** `color` null: the geometry brings its own colour per vertex (a packed Blender model). */
function prepare(src: THREE.BufferGeometry, color: THREE.ColorRepresentation | null, at: P3, rot: P3, scale: P3, lit: boolean): THREE.BufferGeometry {
  // A shared geometry (a decoded model) is copied, never changed: toNonIndexed or clone.
  const copy = (): THREE.BufferGeometry => (color === null ? src.clone() : src);
  const g = src.index ? src.toNonIndexed() : copy();
  g.deleteAttribute('uv');
  scratch.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...rot)), new THREE.Vector3(...scale));
  g.applyMatrix4(scratch);
  const own = color === null ? g.getAttribute('color') : null;
  if (color !== null) c.set(color);
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const n = pos.count;
  g.computeBoundingBox();
  const foot = g.boundingBox?.min.y ?? 0;
  const tall = (g.boundingBox?.max.y ?? 0) - foot >= LOOK.flat;
  const colors = new Float32Array(n * 3);
  Array.from({ length: n }).forEach((_, i) => {
    const [r, gr, b] = own ? [own.getX(i), own.getY(i), own.getZ(i)] : [c.r, c.g, c.b];
    if (lit) {
      colors.set([r, gr, b], i * 3);
      return;
    }
    const ao = tall ? LOOK.aoFloor + (1 - LOOK.aoFloor) * smooth(0, LOOK.aoReach, pos.getY(i) - foot) : 1;
    const ny = nor ? nor.getY(i) : 0;
    const warm = ny > LOOK.facing ? LOOK.warmTop : [1, 1, 1];
    const shade = ny < -LOOK.facing ? LOOK.under : 1;
    colors.set([r * ao * shade * warm[0], gr * ao * shade * warm[1], b * ao * shade * warm[2]], i * 3);
  });
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

export class Kit {
  readonly group = new THREE.Group();
  readonly anims: Anim[] = [];
  private solid: THREE.BufferGeometry[] = [];
  private glow: THREE.BufferGeometry[] = [];
  private shade: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, at: P3, rot: P3 = ZERO, scale: P3 = [1, 1, 1], lit = false): this {
    const g = prepare(geo, color, at, rot, scale, lit);
    (lit ? this.glow : this.solid).push(g);
    const under = lit ? null : shadowFor(g);
    if (under) this.shade.push(under);
    return this;
  }

  /**
   * A model made in Blender (packed.ts) that brings its own colours: the miniature look is baked
   * in as for any piece, but it casts no ground shadow of its own (a moving model places one with `shadow`).
   */
  painted(geo: THREE.BufferGeometry, at: P3 = ZERO, rot: P3 = ZERO, scale: P3 = [1, 1, 1], lit = false): this {
    (lit ? this.glow : this.solid).push(prepare(geo, null, at, rot, scale, lit));
    return this;
  }

  /** A soft ground shadow of a given footprint (w along x, d along z), centred at `at`. */
  shadow(w: number, d: number, at: P3): this {
    const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    quad.scale(w, 1, d);
    quad.translate(at[0], at[1] + LOOK.shadow.lift, at[2]);
    this.shade.push(quad);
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
      [this.shade, SHADE],
    ] as const;
    meshes.forEach(([list, mat]) => {
      if (list.length === 0) return;
      const merged = mergeGeometries([...list], false);
      if (merged) {
        const mesh = new THREE.Mesh(merged, mat);
        // Ground shadows draw after the solid worlds and before the glass (renderOrder 2).
        if (mat === SHADE) mesh.renderOrder = 1;
        this.group.add(mesh);
      }
      list.forEach((g) => g.dispose());
    });
    this.solid = [];
    this.glow = [];
    this.shade = [];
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
  /** A Christmas tree: three tiers, coloured baubles, a gold star (December only); nothing on it blinks (AX-D074). */
  xmasTree(k: Kit, at: P3, s = 1): void {
    k.cyl(0.008 * s, 0.01 * s, 0.025 * s, '#5a3a22', at, 5);
    [0, 1, 2].forEach((i) => k.cone((0.062 - i * 0.016) * s, (0.06 - i * 0.008) * s, '#1f5f3a', [at[0], at[1] + (0.02 + i * 0.035) * s, at[2]], 8));
    k.ball(0.009 * s, '#d9a94a', [at[0], at[1] + 0.155 * s, at[2]], 0);
    k.part([at[0], at[1], at[2]], (p) => {
      Array.from({ length: 9 }).forEach((_, i) => {
        const a = i * 2.4;
        const y = (0.035 + (i % 3) * 0.035) * s;
        const r = (0.05 - (i % 3) * 0.014) * s;
        p.ball(0.0045 * s, ['#c23a46', '#d9a94a', '#3f86b8'][i % 3], [Math.cos(a) * r, y, Math.sin(a) * r], 0);
      });
    });
  },
  /** A string of coloured bulbs hanging between two points, sagging in the middle; solid glass, not glowing dots (AX-D074). */
  stringLights(k: Kit, from: P3, to: P3, n = 12, sag = 0.02): void {
    Array.from({ length: n }).forEach((_, i) => {
      const u = i / (n - 1);
      const y = from[1] + (to[1] - from[1]) * u - Math.sin(u * Math.PI) * sag;
      k.ball(0.004, ['#c23a46', '#d9a94a', '#5f9a3c', '#3f86b8'][i % 4], [from[0] + (to[0] - from[0]) * u, y, from[2] + (to[2] - from[2]) * u], 0);
    });
  },
  /** A lantern on a post, glowing warm. */
  lantern(k: Kit, at: P3, s = 1): void {
    k.cyl(0.003 * s, 0.004 * s, 0.07 * s, '#2a2622', at, 5);
    k.box(0.016 * s, 0.02 * s, 0.016 * s, '#ffc46a', [at[0], at[1] + 0.07 * s, at[2]], undefined, true);
  },
  lamp(k: Kit, at: P3, s = 1): void {
    k.cyl(0.004 * s, 0.005 * s, 0.12 * s, '#2a2622', at, 5);
    k.ball(0.014 * s, '#ffd88a', [at[0], at[1] + 0.125 * s, at[2]], 0, true);
  },
};
