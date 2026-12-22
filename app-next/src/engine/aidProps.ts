import * as THREE from 'three';
import { block, forge, pipe, ring, rod, skin, smooth, turned, type Look } from './forge.ts';
import { damp } from './kit.ts';
import { matter } from './parts.ts';
import type { Point } from './pose.ts';

/** The few things the people of "Primeros auxilios" need by them. Measures are the body's: 1 is some 87 centimetres. */
export type Thing = 'phone' | 'pillow' | 'band' | 'wall' | 'panel' | 'buoy' | 'rope' | 'snake' | 'cup' | 'card' | 'dock' | 'stream' | 'cloth' | 'pen' | 'cable' | 'jar' | 'sugar' | 'salt';
export type Prop = {
  what: Thing;
  at: Point;
  /** Where its top and its front look. */
  up?: Point;
  front?: Point;
  /** For what goes from one place to another. */
  to?: Point;
};

const ink = (tint: Point, gloss = 0.3, metal = 0): Look => ({ tint, gloss, metal });
const GOLD: Point = [0.86, 0.66, 0.36];
const DARK: Point = [0.2, 0.23, 0.28];
const PALE: Point = [0.86, 0.9, 0.98];
const RED: Point = [0.62, 0.12, 0.07];
const cast = (...pieces: readonly (readonly [Look, ...THREE.BufferGeometry[]])[]) => {
  const fire = forge();
  pieces.forEach(([look, ...shapes]) => fire.add(look, ...shapes));
  return fire.cast();
};
const SEGMENTS = 4;
const MARKS = 42;
/** The road a coiled snake follows, from its tail to its raised neck. */
const COIL: readonly Point[] = [
  [0.34, 0.03, 0.2], [0.2, 0.028, 0.27], [0.02, 0.034, 0.2], [-0.12, 0.036, 0.04], [-0.06, 0.038, -0.13], [0.12, 0.04, -0.16], [0.2, 0.044, -0.03], [0.1, 0.05, 0.07], [-0.03, 0.07, 0.03], [-0.09, 0.15, -0.02], [-0.11, 0.24, -0.01], [-0.17, 0.3, 0],
];

const heap = (tint: Point, size: number) => cast([ink(tint, 0.2), turned([[0.001, 0.05 * size], [0.018 * size, 0.043 * size], [0.042 * size, 0.018 * size], [0.056 * size, 0.001]], [0, 0, 0], [0, 1, 0], 24)]);
const SHAPES: Record<Exclude<Thing, 'stream' | 'jar'>, () => THREE.BufferGeometry> = {
  sugar: () => heap([1.05, 1.05, 1.08], 1),
  salt: () => heap([0.95, 0.72, 0.62], 0.72),
  phone: () => cast([ink([0.34, 0.38, 0.46], 0.9), block([0, 0, 0], [0.1, 0.19, 0.018], { square: 12 })], [ink([1.5, 1.2, 0.7]), block([0, 0.004, 0.0095], [0.086, 0.16, 0.002], { square: 14 }), block([0, 0.004, -0.0095], [0.03, 0.03, 0.002], { square: 14 })]),
  pillow: () => cast([ink([0.5, 0.54, 0.62], 0.1), skin(smooth([
    { at: [-0.18, 0, 0], wide: 0.05, up: 0.006, down: 0.006 }, { at: [-0.165, 0, 0], wide: 0.098, up: 0.016, down: 0.014 }, { at: [-0.1, 0, 0], wide: 0.108, up: 0.036, down: 0.026, square: 3.2 }, { at: [0, 0, 0], wide: 0.106, up: 0.042, down: 0.028, square: 3.2 },
    { at: [0.1, 0, 0], wide: 0.108, up: 0.036, down: 0.026, square: 3.2 }, { at: [0.165, 0, 0], wide: 0.098, up: 0.016, down: 0.014 }, { at: [0.18, 0, 0], wide: 0.05, up: 0.006, down: 0.006 },
  ]))]),
  band: () => cast([ink(GOLD, 0.8, 1), ring([0, 0, 0], 0.116, 0.015, { axis: [0, 1, 0], around: 56 }), ring([0, 0.022, 0], 0.114, 0.013, { axis: [0, 1, 0], around: 56 })], [ink(PALE, 0.6), rod([-0.1, 0.012, 0.142], [0.1, 0.012, 0.142], 0.011)]),
  wall: () => cast([ink([0.036, 0.044, 0.06], 0.5), block([0, 0.62, 0], [0.05, 1.24, 1.1], { square: 14 })]),
  panel: () => cast([ink([0.26, 0.3, 0.37], 0.6), block([0, 0, 0], [0.06, 0.44, 0.32], { square: 12 })], [ink(GOLD, 0.6), block([0.036, 0.09, 0], [0.03, 0.07, 0.06])], [ink(DARK, 0.4), ...[-0.1, 0, 0.1].map((z) => block([0.034, -0.08, z], [0.02, 0.06, 0.04]))]),
  buoy: () => cast([ink(RED, 0.5), ring([0, 0, 0], 0.2, 0.052, { axis: [0, 1, 0], around: 56, across: 16 })],
    [ink([0.8, 0.8, 0.78], 0.4), ...Array.from({ length: SEGMENTS }, (_, i) => { const a = (i / SEGMENTS) * Math.PI * 2; return ring([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], 0.045, 0.013, { axis: [-Math.sin(a), 0, Math.cos(a)], around: 24 }); })]),
  rope: () => cast([ink(GOLD, 0.2), rod([0, 0, 0], [0, 1, 0], 0.009, 0.009, 8)]),
  snake: () => {
    const road = new THREE.CatmullRomCurve3(COIL.map((at) => new THREE.Vector3(...at)), false, 'centripetal');
    const spot = (part: number): Point => { const { x, y, z } = road.getPointAt(Math.min(1, part)); return [x, y, z]; };
    const wide = (part: number) => 0.03 * Math.min(1, 0.25 + part * 5) * (part > 0.92 ? 0.72 : 1);
    const pieces = Array.from({ length: MARKS }, (_, i) => i / MARKS);
    const mark = (dark: boolean) => pieces.filter((_, i) => (i % 3 === 0) === dark).map((part) => pipe([0, 1, 2, 3].map((n) => spot(part + (n / 3) * (1.04 / MARKS))), wide(part), { along: 6, around: 14 }));
    return cast([ink([0.42, 0.34, 0.2], 0.7), ...mark(false)], [ink([0.12, 0.09, 0.06], 0.7), ...mark(true)], [ink([0.36, 0.29, 0.17], 0.8), skin([
      { at: [-0.29, 0.292, 0], wide: 0.012, up: 0.01, down: 0.01 }, { at: [-0.26, 0.3, 0], wide: 0.03, up: 0.02, down: 0.018 }, { at: [-0.2, 0.306, 0], wide: 0.047, up: 0.026, down: 0.022 }, { at: [-0.15, 0.3, 0], wide: 0.028, up: 0.026, down: 0.026 }, { at: [-0.12, 0.28, 0], wide: 0.012, up: 0.012, down: 0.012 },
    ])], [ink(GOLD, 1), ...[-0.028, 0.028].map((z) => turned([[0.001, 0.006], [0.006, 0], [0.001, -0.006]], [-0.245, 0.315, z]))]);
  },
  cup: () => cast([ink(PALE, 0.7), turned([[0.001, -0.055], [0.032, -0.055], [0.042, 0.05], [0.038, 0.05], [0.03, -0.04], [0.001, -0.04]], [0, 0, 0], [0, 1, 0])], [ink(GOLD, 0.9), turned([[0.001, 0.026], [0.037, 0.026]], [0, 0, 0], [0, 1, 0])]),
  card: () => cast([ink([0.85, 0.66, 0.4], 0.1), block([0, 0.13, 0], [0.3, 0.26, 0.012], { square: 12 })]),
  dock: () => cast([ink([0.36, 0.25, 0.15], 0.2), ...[-0.42, -0.14, 0.14, 0.42].map((z) => block([0, -0.03, z], [1.1, 0.06, 0.26], { square: 12 }))], [ink([0.12, 0.09, 0.06], 0.2), rod([0.46, -0.05, 0.42], [0.46, -0.4, 0.42], 0.04), rod([0.46, -0.05, -0.42], [0.46, -0.4, -0.42], 0.04)]),
  cloth: () => cast([ink([0.44, 0.47, 0.54], 0.15), turned([[0.05, -0.15], [0.057, -0.146], [0.06, -0.06], [0.056, 0], [0.053, 0.1], [0.05, 0.128], [0.044, 0.132]], [0, 0, 0], [0, 1, 0], 28)]),
  pen: () => cast([ink(GOLD, 0.7), rod([0, -0.085, 0], [0, 0.07, 0], 0.013)], [ink([0.12, 0.3, 0.5], 0.6), rod([0, 0.07, 0], [0, 0.095, 0], 0.014)], [ink(RED, 0.6), rod([0, -0.1, 0], [0, -0.085, 0], 0.009)]),
  cable: () => cast([ink([0.5, 0.53, 0.6], 0.5), pipe([[0, 0, 0], [0.12, -0.02, 0.05], [0.3, -0.02, -0.04], [0.52, -0.02, 0.06], [0.8, -0.02, 0]], 0.013, { along: 60 })], [ink(GOLD, 0.9, 1), rod([-0.05, 0.004, 0], [0.004, 0, 0], 0.007)]),
};

/** Water falling: threads that run down, brighter at their edges. */
function makeStream(): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 1, 20, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, seen: { value: 0 } },
    vertexShader: 'varying vec3 vN, vV; varying vec2 vAt; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -p.xyz; vAt = uv; gl_Position = projectionMatrix * p; }',
    fragmentShader: /* glsl */ `
      varying vec3 vN, vV; varying vec2 vAt; uniform float time, seen;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
      void main() {
        float edge = 1. - abs(dot(normalize(vN), normalize(vV)));
        float run = noise(vec2(vAt.x * 26., vAt.y * 5. + time * 5.)) * .6 + noise(vec2(vAt.x * 50., vAt.y * 11. + time * 8.)) * .4;
        vec3 c = mix(vec3(.16, .34, .46), vec3(.80, .93, 1.), smoothstep(.45, .85, run) * .8 + edge * edge * .5);
        gl_FragColor = vec4(c, (.34 + .5 * edge * edge + .3 * smoothstep(.5, .8, run)) * seen);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
}

/** A litre of clean water in glass: brighter at its edges, with the light of the lamp down one side. */
const TALL = 0.52;
function makeJar(): THREE.Mesh {
  const wall = turned([[0.001, 0.012], [0.15, 0.012], [0.165, 0.03], [0.168, 0.36], [0.15, 0.42], [0.13, 0.45], [0.13, TALL], [0.139, TALL], [0.139, 0.452], [0.16, 0.42], [0.178, 0.36], [0.175, 0.02], [0.15, 0.001], [0.001, 0.001]], [0, 0, 0], [0, 1, 0], 56);
  return new THREE.Mesh(wall, new THREE.ShaderMaterial({
    uniforms: { seen: { value: 0 } },
    vertexShader: 'varying vec3 vN, vV, vAt; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -p.xyz; vAt = position; gl_Position = projectionMatrix * p; }',
    fragmentShader: /* glsl */ `
      varying vec3 vN, vV, vAt; uniform float seen;
      void main() {
        vec3 N = normalize(vN), V = normalize(vV);
        float edge = pow(1. - abs(dot(N, V)), 2.2);
        float wet = smoothstep(.405, .400, vAt.y) * smoothstep(.0, .02, vAt.y);
        float top = exp(-pow((vAt.y - .402) / .004, 2.));
        vec3 R = reflect(-V, N);
        float lamp = smoothstep(.72, .98, dot(R, normalize(vec3(-.62, .30, .64))));
        vec3 c = mix(vec3(.10, .12, .15), vec3(.10, .32, .44), wet) + vec3(.62, .78, .90) * edge * .75 + vec3(1., .86, .60) * lamp * .85 + vec3(.55, .82, .95) * top;
        gl_FragColor = vec4(c, (mix(.05, .26, wet) + edge * .55 + lamp * .5 + top * .5) * seen);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
}

/** Drawn after everything that is seen through them. */
const SEE_THROUGH: readonly Thing[] = ['stream', 'cloth', 'jar'];
const FADES = 6;
export function makeProps(room: THREE.Object3D) {
  const made = new Map<string, { mesh: THREE.Mesh; seen: number; goal: number; material: THREE.ShaderMaterial }>();
  const get = (what: Thing, turn: number) => {
    const key = `${what}${turn}`;
    const had = made.get(key);
    if (had) return had;
    const mesh = what === 'stream' ? makeStream() : what === 'jar' ? makeJar()
      // A screen, a cup and a switch give off a little light of their own. What is seen from behind is lit from behind.
      : new THREE.Mesh(SHAPES[what](), matter('if (dot(N, V) < 0.) N = -N; a = seen; shine = .10 + .55 * vFact.x; glow = vTint * vFact.y * .10;', { seen: { value: 0 } }, { transparent: true, side: THREE.DoubleSide }, 'uniform float seen;'));
    mesh.frustumCulled = false;
    mesh.renderOrder = SEE_THROUGH.includes(what) ? 6 : 1;
    room.add(mesh);
    const entry = { mesh, seen: 0, goal: 0, material: mesh.material as THREE.ShaderMaterial };
    made.set(key, entry);
    return entry;
  };
  const [x, y, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const basis = new THREE.Matrix4();
  return {
    place(props: readonly Prop[]) {
      made.forEach((entry) => { entry.goal = 0; });
      props.forEach(({ what, at, up = [0, 1, 0], front = [0, 0, 1], to }, i) => {
        const entry = get(what, props.slice(0, i).filter((other) => other.what === what).length);
        entry.goal = 1;
        entry.mesh.position.set(...at);
        y.set(...(to ? [to[0] - at[0], to[1] - at[1], to[2] - at[2]] as Point : up));
        const long = to ? y.length() : 1;
        y.normalize();
        x.crossVectors(y, z.set(...front));
        if (x.length() < 1e-3) x.set(1, 0, 0);
        x.normalize();
        z.crossVectors(x, y);
        entry.mesh.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
        entry.mesh.scale.set(1, long, 1);
      });
    },
    step(dt: number) {
      made.forEach((entry) => {
        entry.seen = damp(entry.seen, entry.goal, FADES, dt);
        entry.material.uniforms.seen!.value = entry.seen;
        entry.mesh.visible = entry.seen > 0.01;
        const { time } = entry.material.uniforms;
        if (time) time.value += dt;
      });
    },
  };
}
