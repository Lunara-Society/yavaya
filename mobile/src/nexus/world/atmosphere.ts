/* eslint-disable ts-patterns/no-magic-numbers -- the ATMOS table names the room's volumes and timings; shader constants are written once in GLSL */
/* eslint-disable ts-patterns/no-param-reassign -- three.js uniforms and draw ranges are updated in place every frame */
/**
 * The room's atmosphere (Operation Maximum Ascension, 02): light the eye reads
 * as depth and air, all of it drawn on the GPU in one call per effect so a
 * mid-range Android phone keeps its frame rate.
 *
 * - Photonic motes: thousands of points of champagne light drifting through
 *   the space around the ring. Each point's whole motion lives in the vertex
 *   shader (no per-point work on the JavaScript thread). Fewer on a slower
 *   phone (world/governor.ts).
 * - Reconstruction burst: when a world opens, points stream out of its glass
 *   and rise, as if the district were being rebuilt from light.
 *
 * Pure helpers (positions, timings) are separated from the three.js objects
 * so they are tested under node.
 */
import * as THREE from 'three';

export const ATMOS = {
  /** The volume the motes fill, in room units (camera at the origin looking down -z). */
  box: { x: 1.8, y: 2.6, zNear: -3.4, zFar: -9.5 },
  /** Most motes any tier draws (the buffer's size); tiers draw fewer. */
  maxMotes: 1800,
  /** Points released by one reconstruction. */
  burstPoints: 420,
  /** How far the burst reaches (case radii) and how long it lasts (s). */
  burstReach: 2.4,
  burstS: 1.1,
} as const;

/** A small deterministic generator (mulberry32), so the field is the same every visit and in tests. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mote positions (x, y, z per point) and per-point seeds, inside ATMOS.box. */
export function moteField(count: number, seed = 7): { positions: Float32Array; seeds: Float32Array } {
  const rnd = seeded(seed);
  const b = ATMOS.box;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  Array.from({ length: count }).forEach((_, i) => {
    positions[i * 3] = (rnd() * 2 - 1) * b.x;
    positions[i * 3 + 1] = (rnd() * 2 - 1) * b.y;
    positions[i * 3 + 2] = b.zNear + (b.zFar - b.zNear) * rnd();
    seeds[i] = rnd() * 100;
  });
  return { positions, seeds };
}

/** Unit directions for the burst, spread over a sphere, biased upward (light rises). */
export function burstDirections(count: number, seed = 11): Float32Array {
  const rnd = seeded(seed);
  const out = new Float32Array(count * 3);
  Array.from({ length: count }).forEach((_, i) => {
    const u = rnd() * 2 - 1;
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    out[i * 3] = r * Math.cos(a);
    out[i * 3 + 1] = Math.abs(u) * 0.6 + 0.4;
    out[i * 3 + 2] = r * Math.sin(a);
  });
  return out;
}

/** The burst's progress 0..1 at `age` seconds after it starts; 0 when not running. */
export function burstProgress(age: number): number {
  if (age < 0 || age > ATMOS.burstS) return 0;
  return age / ATMOS.burstS;
}

const MOTE_VERT = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uSize;
varying float vAlpha;
void main() {
  vec3 p = position;
  // Each point drifts on its own slow orbit and rises gently, wrapping at the top.
  p.x += sin(uTime * 0.21 + aSeed) * 0.09;
  p.z += cos(uTime * 0.17 + aSeed * 1.3) * 0.12;
  p.y = mod(p.y + uTime * (0.03 + fract(aSeed) * 0.05) + 2.6, 5.2) - 2.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float twinkle = 0.55 + 0.45 * sin(uTime * (1.3 + fract(aSeed * 7.0)) + aSeed * 3.0);
  vAlpha = twinkle * smoothstep(-10.5, -6.0, mv.z) * smoothstep(-2.2, -3.6, mv.z);
  gl_PointSize = uSize * (0.6 + fract(aSeed * 13.0)) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const MOTE_FRAG = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  float a = exp(-r * 3.0) * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor * a, a);
}`;

const BURST_VERT = /* glsl */ `
attribute vec3 aDir;
uniform vec3 uCenter;
uniform float uProgress;
uniform float uScale;
uniform float uSize;
varying float vAlpha;
void main() {
  float e = 1.0 - pow(1.0 - uProgress, 3.0);
  vec3 p = uCenter + aDir * e * uScale * ${ATMOS.burstReach.toFixed(2)} + vec3(0.0, e * e * uScale * 0.8, 0.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vAlpha = (1.0 - uProgress) * smoothstep(0.0, 0.08, uProgress);
  gl_PointSize = uSize * (1.0 - uProgress * 0.5) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

export type Atmosphere = {
  motes: THREE.Points;
  moteMat: THREE.ShaderMaterial;
  burst: THREE.Points;
  burstMat: THREE.ShaderMaterial;
};

export function makeAtmosphere(gold: string): Atmosphere {
  const field = moteField(ATMOS.maxMotes);
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(field.positions, 3));
  mg.setAttribute('aSeed', new THREE.BufferAttribute(field.seeds, 1));
  const moteMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSize: { value: 26 }, uColor: { value: new THREE.Color(gold).lerp(new THREE.Color('#fff4dc'), 0.35) } },
    vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(mg, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 3;

  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ATMOS.burstPoints * 3), 3));
  bg.setAttribute('aDir', new THREE.BufferAttribute(burstDirections(ATMOS.burstPoints), 3));
  const burstMat = new THREE.ShaderMaterial({
    uniforms: { uCenter: { value: new THREE.Vector3() }, uProgress: { value: 0 }, uScale: { value: 1 }, uSize: { value: 34 }, uColor: { value: new THREE.Color(gold) } },
    vertexShader: BURST_VERT, fragmentShader: MOTE_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const burst = new THREE.Points(bg, burstMat);
  burst.frustumCulled = false;
  burst.visible = false;
  burst.renderOrder = 4;

  return { motes, moteMat, burst, burstMat };
}

/** How many motes to draw now (a tier of world/governor.ts). */
export function setMoteCount(a: Atmosphere, count: number): void {
  a.motes.geometry.setDrawRange(0, Math.max(0, Math.min(ATMOS.maxMotes, Math.round(count))));
}
