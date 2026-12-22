import * as THREE from 'three';
import { BODY } from './bodyMesh.ts';
import { decodeBody } from './bodyGlass.ts';
import { BONES, SKIN } from './bodySkin.ts';
import { damp, studio } from './kit.ts';
import { carry, ROWS, type Build, type Stance } from './pose.ts';

/**
 * People of glass who take any posture (pose.ts), for showing what to do with the hands. The one who needs help is dark glass
 * with cool edges; the one who helps is edged in gold, so it is always clear which of the two is you. A place that matters
 * lights up from inside, and goes on being lit wherever the body moves.
 */
export type Person = {
  mesh: THREE.Group;
  /** Takes a posture, now. */
  take: (stance: Stance) => void;
  /** Lights places of the body, by the numbers of zones.ts: how strong, 0 to 1, and how red; less than 0 is cold. */
  light: (places: readonly Lit[]) => void;
  /** How far the chest is pushed in, 0 to 1, or filled with air, 0 to -1. */
  press: (depth: number) => void;
  /** Comes out of the dark, or goes back to it. */
  show: (seen: number) => void;
  /** One side of the face hangs, 0 to 1. */
  droop: (much: number) => void;
  /** Somebody who is having a baby, 0 to 1. */
  expecting: (child: number) => void;
  /** Up to where the ground reaches, they are under water. */
  wade: (wet: boolean) => void;
  step: (dt: number) => void;
  build: Build;
};
export type Lit = { zone: number; strong?: number; red?: number; /** Another place than the middle of its zone. */ at?: readonly [number, number, number]; reach?: number };

const LIGHTS = 6;
const SHARES = 5;
/** Where the hands press on a chest: the middle of it, on the lower half of the bone. */
export const HEART: readonly [number, number, number] = [0, 0.44, 0.11];

/** The body's shape with its bones: made once, whoever wears it. */
function makeShape(): THREE.BufferGeometry {
  const shape = decodeBody();
  const bytes = Uint8Array.from(atob(SKIN), (char) => char.charCodeAt(0));
  const [follows, share] = [new Float32Array(BODY.vertices * 3), new Float32Array(BODY.vertices * 3)];
  Array.from({ length: BODY.vertices }, (_, i) => i).forEach((i) => {
    const [a, b, c, first, second] = bytes.subarray(i * SHARES, i * SHARES + SHARES) as unknown as [number, number, number, number, number];
    follows.set([a, b, c], i * 3);
    share.set([first / 255, second / 255, (255 - first - second) / 255], i * 3);
  });
  shape.setAttribute('follows', new THREE.BufferAttribute(follows, 3));
  shape.setAttribute('share', new THREE.BufferAttribute(share, 3));
  return shape;
}

const vertexShader = /* glsl */ `
  in vec3 follows; in vec3 share; in float zone;
  uniform vec4 uBones[${BONES.length * ROWS}];
  uniform float uPress, uMirror, uDroop, uChild;
  out vec3 vN; out vec3 vV; out vec3 vP; out float vHigh; flat out float vZone;
  vec3 carried(float bone, vec4 p) { int i = int(bone + .5) * ${ROWS}; return vec3(dot(uBones[i], p), dot(uBones[i + 1], p), dot(uBones[i + 2], p)); }
  void main() {
    // The hands push the breastbone in; a breath lifts all of the chest.
    vec2 off = (position.xy - vec2(${HEART[0].toFixed(3)}, ${HEART[1].toFixed(3)})) / vec2(.13, .12);
    float bone = exp(-dot(off, off)) * smoothstep(-.02, .08, position.z);
    float lungs = exp(-pow((position.y - .44) / .17, 2.)) * smoothstep(.30, .05, abs(position.x)) * smoothstep(-.06, .10, position.z);
    vec3 rest = position + vec3(0., 0., -.062) * bone * max(uPress, 0.) + vec3(normal.x * .3, .1, .9) * lungs * max(-uPress, 0.) * .034;
    // One side of the mouth and the cheek hang, when a side of the face stops obeying.
    vec2 lip = (position.xy - vec2(.034, .800)) / vec2(.030, .034);
    rest.y -= exp(-dot(lip, lip)) * smoothstep(.05, .10, position.z) * uDroop * .020;
    // And whoever is having a baby is rounder in front.
    vec2 womb = (position.xy - vec2(0., .205)) / vec2(.145, .165);
    rest.z += exp(-dot(womb, womb)) * smoothstep(-.02, .10, position.z) * uChild * .190;
    vec4 p = vec4(rest, 1.), n = vec4(normalize(normal + vec3(womb * .9, 0.) * exp(-dot(womb, womb)) * smoothstep(-.02, .10, position.z) * uChild), 0.);
    vec3 at = carried(follows.x, p) * share.x + carried(follows.y, p) * share.y + carried(follows.z, p) * share.z;
    vec3 out_ = carried(follows.x, n) * share.x + carried(follows.y, n) * share.y + carried(follows.z, n) * share.z;
    vHigh = at.y;
    // The floor is polished: under it everything is upside down.
    float flip = mix(1., -1., uMirror);
    vec4 seen = modelViewMatrix * vec4(at.x, at.y * flip, at.z, 1.);
    vN = normalize(normalMatrix * normalize(vec3(out_.x, out_.y * flip, out_.z))); vV = -seen.xyz; vP = position; vZone = zone;
    gl_Position = projectionMatrix * seen;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  in vec3 vN; in vec3 vV; in vec3 vP; in float vHigh; flat in float vZone;
  uniform vec3 uCentre[${LIGHTS}]; uniform vec3 uReach[${LIGHTS}]; uniform vec2 uGlow[${LIGHTS}];
  uniform float uBack, uMirror, uGold, uSeen, uWater;
  out vec4 color;
  ${studio}
  void main() {
    // Whoever is in the water is only seen above it.
    if (uWater > .5 && vHigh < .004) discard;
    vec3 N = normalize(vN) * mix(1., -1., uBack), V = normalize(vV);
    float nv = clamp(dot(N, V), 0., 1.);
    // A shirt with short sleeves and long trousers: how far inside their edges this point is.
    float arm = step(10.5, vZone) * step(vZone, 20.5), leg = step(20.5, vZone), torso = step(3.5, vZone) * step(vZone, 10.5);
    float along = dot(vec3(abs(vP.x), vP.yz) - vec3(.190, .619, -.027), vec3(.2212, -.9770, -.1106));
    float inside = arm * (.172 - along) + leg * (vP.y + .815) + torso - (1. - arm - leg - torso);
    float cloth = step(0., inside), trousers = max(leg, torso * step(vP.y, .085)) * cloth;
    float hem = (1. - clamp(abs(inside - .005) / max(fwidth(inside) * 1.3, 1e-4), 0., 1.)) * (arm + leg) + (1. - clamp(abs(vP.y - .085) / max(fwidth(vP.y) * 1.3, 1e-4), 0., 1.)) * torso;
    vec3 c = obsidian(N, V, mix(.42, .34, uGold)) * mix(1., mix(.62, .42, trousers), cloth);
    float edge = pow(1. - nv, 2.6);
    // Who helps is edged in gold, as if a lamp stood behind.
    c += GOLD * edge * uGold * .46;
    vec3 own = mix(COOL, GOLD, uGold);
    float upwards = clamp(N.y * .5 + .5, 0., 1.);
    c += own * (.012 + .022 * upwards) * mix(1.25, .9, uGold) * mix(1.7, mix(1., .35, trousers), cloth);
    // The weave: level curves, as a survey draws a hill, only on what they wear.
    float h = vP.y * 66.;
    float line = (1. - clamp(abs(fract(h - .5) - .5) / max(fwidth(h) * .9, 1e-4), 0., 1.)) * cloth * mix(1., .45, trousers);
    c += mix(COOL, GOLD, mix(.35, 1., uGold)) * line * (.010 + .030 * nv);
    c += own * hem * (.10 + .16 * nv);
    for (int i = 0; i < ${LIGHTS}; i++) {
      float on = uGlow[i].x; if (on < .004) continue;
      vec3 d = (vP - uCentre[i]) / uReach[i];
      float field = exp(-dot(d, d) * .55);
      vec3 heat = uGlow[i].y < 0. ? vec3(.20, .62, .92) : mix(vec3(.92,.62,.24), vec3(.80,.095,.045), smoothstep(.2, .95, uGlow[i].y));
      float w = max(fwidth(field), 1e-4);
      float rim = (1. - clamp(abs(field - .30) / (w * 1.15), 0., 1.)) + (1. - clamp(abs(field - .56) / w, 0., 1.)) * .6;
      float glow = smoothstep(.10, .95, field);
      c = mix(c, c * .35 + heat * (.12 + .66 * nv * nv) * (.35 + .65 * glow) + heat * line * .16, glow * on * .94);
      c += mix(heat, GOLD, .55) * rim * on * .30;
    }
    float alpha = mix(.92, .24, uBack);
    alpha *= mix(1., .20 * smoothstep(.55, 0., vHigh), uMirror) * uSeen;
    color = vec4(pow(c, vec3(1. / 2.2)) * alpha, alpha);
  }
`;

let shape: { made: THREE.BufferGeometry; users: number } | null = null;
/** Two people wear one shape; the last to leave puts it away. */
function borrow() {
  shape ??= { made: makeShape(), users: 0 };
  shape.users += 1;
  const own = shape;
  return { made: own.made, leave: () => { own.users -= 1; if (own.users === 0) { own.made.dispose(); if (shape === own) shape = null; } } };
}

const GLOWS = 5;
export function makePerson({ gold = false, build = {}, order = 0 }: { gold?: boolean; build?: Build; order?: number } = {}): Person & { dispose: () => void } {
  const { made, leave } = borrow();
  const lights = Array.from({ length: LIGHTS }, () => ({ key: '', on: 0, goal: 0, red: 0 }));
  const uniforms = {
    uBones: { value: Array.from({ length: BONES.length * ROWS }, () => new THREE.Vector4()) },
    uCentre: { value: lights.map(() => new THREE.Vector3()) },
    uReach: { value: lights.map(() => new THREE.Vector3(1, 1, 1)) },
    uGlow: { value: lights.map(() => new THREE.Vector2()) },
    uPress: { value: 0 }, uDroop: { value: 0 }, uChild: { value: 0 }, uWater: { value: 0 }, uGold: { value: gold ? 1 : 0 }, uSeen: { value: 1 },
  };
  const layer = (back: boolean, mirror: boolean) => {
    const mesh = new THREE.Mesh(made, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader, fragmentShader,
      uniforms: { ...uniforms, uBack: { value: back ? 1 : 0 }, uMirror: { value: mirror ? 1 : 0 } },
      side: back !== mirror ? THREE.BackSide : THREE.FrontSide,
      transparent: true, premultipliedAlpha: true, depthWrite: !back,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = order + (mirror ? -10 : back ? 0 : 1);
    return mesh;
  };
  const mesh = new THREE.Group();
  mesh.add(layer(false, true), layer(true, false), layer(false, false));
  return {
    mesh, build,
    take: (stance) => carry(stance, build, uniforms.uBones.value),
    press: (depth) => { uniforms.uPress.value = depth; },
    droop: (much) => { uniforms.uDroop.value = much; },
    expecting: (child) => { uniforms.uChild.value = child; },
    wade: (wet) => { uniforms.uWater.value = wet ? 1 : 0; },
    show: (seen) => { uniforms.uSeen.value = seen; mesh.visible = seen > 0.004; },
    light(places) {
      lights.forEach((light) => { light.goal = 0; });
      places.slice(0, LIGHTS).forEach(({ zone, strong = 1, red = 1, at, reach = 1 }) => {
        const key = `${zone} ${at?.join() ?? ''}`;
        const mine = lights.find((light) => light.key === key) ?? lights.find((light) => light.goal === 0 && light.on < 0.02) ?? lights.find((light) => light.goal === 0);
        if (!mine) return;
        const i = lights.indexOf(mine);
        const [centre, wide] = BODY.centres[zone] ?? [[0, 0, 0], [0.1, 0.1, 0.1]];
        if (mine.key !== key) { mine.on = 0; mine.key = key; }
        uniforms.uCentre.value[i]!.set(...((at ?? centre) as [number, number, number]));
        uniforms.uReach.value[i]!.set(...(wide as [number, number, number])).multiplyScalar(reach);
        Object.assign(mine, { goal: strong, red });
      });
    },
    step(dt) { lights.forEach((light, i) => { light.on = damp(light.on, light.goal, GLOWS, dt); uniforms.uGlow.value[i]!.set(light.on, light.red); }); },
    dispose: leave,
  };
}
