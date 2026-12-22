import * as THREE from 'three';
import { warmUp } from './warm.ts';

/**
 * The app's small 3D kit: what every live scene shares, free of React and of the phone, so the
 * same scene draws in the app (expo-gl, Stage3D.tsx) and in a browser when we check how it looks
 * (tools/scene-check).
 *
 * The look follows docs/aether/DESIGN_STANDARD.md: obsidian and glass lit by a warm softbox from
 * the upper left and a thin cool strip from the right, gold only where the light catches an edge.
 * No particles, no bloom, nothing that moves without a reason.
 */
export type Scene3D = {
  /** Draws one frame. `dt` is in seconds and already capped, so a pause never makes things jump. */
  frame: (dt: number) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
};

export type Gl = WebGL2RenderingContext;

/** How the phone is held, -1 to 1 to each side of the middle, and how loud it is being spoken to, 0 to 1 (src/hub/senses.ts). */
export const hand = { x: 0, y: 0 };
export const voice = { level: 0 };

/** Longest step a scene is told about: after a pause it continues, it does not catch up. */
export const MAX_STEP = 0.05;

export const palette = {
  gold: new THREE.Color(0.94, 0.76, 0.48),
  cool: new THREE.Color(0.52, 0.7, 0.82),
  obsidian: new THREE.Color(0.012, 0.018, 0.028),
  ember: new THREE.Color(0.86, 0.2, 0.12),
} as const;

/** The studio both shaders and materials agree on (view space, for a camera looking down -z). */
export const studio = /* glsl */ `
  const vec3 GOLD = vec3(.94,.76,.48);
  const vec3 COOL = vec3(.52,.70,.82);
  float softbox(vec3 r, vec3 d, float a, float b) { return smoothstep(a, b, dot(r, normalize(d))); }
  vec3 obsidian(vec3 N, vec3 V, float glass) {
    float nv = clamp(dot(N, V), 0., 1.);
    vec3 R = reflect(-V, N);
    float edge = pow(1. - nv, 3.2);
    vec3 c = vec3(.0030,.0044,.0072) + vec3(.004,.006,.010) * (.5 + .5 * N.y);
    c += GOLD * (softbox(R, vec3(-.62,.44,.64), .70, .99) * .20 + softbox(R, vec3(-.62,.44,.64), .93, .99) * .30);
    c += COOL * softbox(R, vec3(.92,.10,.24), .86, .985) * .17;
    c += GOLD * smoothstep(.45, 1., N.y) * .012;
    c += mix(COOL * .8, GOLD, smoothstep(-.35, .5, -N.x)) * edge * glass;
    return c;
  }
`;

/** A renderer on a context somebody else owns (the phone's GLView, or a page's canvas). */
export function makeRenderer(gl: Gl, width: number, height: number): THREE.WebGLRenderer {
  const nothing = () => undefined;
  // three only asks its canvas for a size and for context-lost events; a phone has no canvas.
  const canvas = { width, height, clientWidth: width, clientHeight: height, style: {}, addEventListener: nothing, removeEventListener: nothing, getContext: () => gl };
  const renderer = new THREE.WebGLRenderer({ canvas: canvas as unknown as HTMLCanvasElement, context: gl, alpha: true, antialias: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);
  // Reading a shader's log is not supported everywhere on phones; a scene that cannot compile falls back (Stage3D.tsx).
  renderer.debug.checkShaderErrors = false;
  const warming = warmUp(renderer.render.bind(renderer), () => renderer.clear(), () => renderer.getRenderTarget() === null);
  unseen.set(gl, warming.cold);
  renderer.render = (...what) => { if (!resting) warming.draw(...what); };
  return renderer;
}

/** The scenes that are still being made ready (warm.ts), by the context they draw on. */
const unseen = new WeakMap<object, () => boolean>();
/** What it draws is not shown yet: it does not say how fast this phone is, and somebody who waits for one picture has to ask again. */
export const isCold = (gl: object): boolean => unseen.get(gl)?.() ?? false;

/** While a scene is taken to where it is going without being seen, nothing is drawn. */
let resting = false;
/** Three seconds in small steps: whatever swings or glides has stopped by then. */
const REST_STEPS = 60;

/** For somebody who asked for less movement: the scene is already where it was going, and only then is it shown. */
export function settle(scene: Scene3D): void {
  resting = true;
  try { Array.from({ length: REST_STEPS }).forEach(() => scene.frame(MAX_STEP)); } finally { resting = false; }
}

/** Moves a scene on by more than one step holds, so it keeps to the clock on a phone that draws few frames. Only the last is drawn. */
export function advance(scene: Scene3D, dt: number): void {
  const skipped = Math.max(0, Math.ceil(dt / MAX_STEP) - 1);
  resting = true;
  try { Array.from({ length: skipped }).forEach(() => scene.frame(MAX_STEP)); } finally { resting = false; }
  scene.frame(dt - skipped * MAX_STEP);
}

/** Frees everything a scene put on the GPU. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as Partial<THREE.Mesh>;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    materials.forEach((material) => material.dispose());
  });
}

/** A value that glides to where it is sent, whatever the frame rate: critically damped, never overshoots. */
export function damp(from: number, to: number, speed: number, dt: number): number {
  return to + (from - to) * Math.exp(-speed * dt);
}
