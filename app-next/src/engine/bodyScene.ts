import * as THREE from 'three';
import { BODY } from './bodyMesh.ts';
import { BACK_ZONES } from './zones.ts';
import { damp, disposeTree, hand, makeRenderer, studio, type Gl, type Scene3D } from './kit.ts';

/**
 * "¿Dónde te duele?": a person in obsidian glass that turns under the finger. Touching a place
 * lights that part from inside, gold for a mild pain and ember red for a strong one, so a person
 * who cannot find the word can show the doctor instead.
 *
 * It opens once with a line of light that draws the body from the feet up, then stays still but
 * alive: it breathes, and turns only when it is touched or asked to show its back.
 */
export type BodyScene = Scene3D & {
  /** Turns with a drag, in points of screen. */
  drag: (dx: number) => void;
  /** Lets go: the turn slows down by itself. */
  release: (velocity: number) => void;
  /** The zone under a point (0 to 1 across and down the view), or null for the air. */
  pick: (x: number, y: number) => number | null;
  /** Pain per zone, 0 to 10; a zone that is absent does not hurt. */
  setPains: (pains: Record<number, number>) => void;
  /** Lights a zone while it is being asked about, and turns the body to show it. */
  focus: (zone: number | null) => void;
  /** Where a zone's label should point, 0 to 1 across and down, and whether it faces us. */
  anchor: (zone: number) => { x: number; y: number; facing: boolean };
};

const POSITION_SCALE = 30000;
const NORMAL_SCALE = 127;
const POSITION_BYTES = 6;
const NORMAL_BYTES = 4;
/** The strongest pain on the usual hospital scale. */
export const WORST_PAIN = 10;

const FOV = 24;
const DISTANCE = 5.5;
/** Looking a little below the middle, so the feet stand on their reflection. */
const LIFT = -0.07;
const REVEAL_SECONDS = 1.5;
const BREATH_SECONDS = 4.6;
const TURN_SPEED = 0.0088;
const FRICTION = 2.6;
/** How near a touch must be to the skin, as a share of the view's height. */
const TOUCH = 0.034;
/** Places that can be lit at once: more than a person points at in one visit. */
const LIGHTS = 8;

function decode(): THREE.BufferGeometry {
  const text = atob(BODY.data);
  const bytes = Uint8Array.from(text, (char) => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const normals = BODY.vertices * POSITION_BYTES;
  const indices = normals + BODY.vertices * NORMAL_BYTES;
  // Four numbers per vertex keep each one on a boundary phones read quickly.
  const position = new Float32Array(BODY.vertices * 3);
  const normal = new Float32Array(BODY.vertices * 3);
  const zone = new Float32Array(BODY.vertices);
  Array.from({ length: BODY.vertices }, (_, i) => i).forEach((i) => {
    [0, 1, 2].forEach((k) => {
      position[i * 3 + k] = view.getInt16(i * POSITION_BYTES + k * 2, true) / POSITION_SCALE;
      normal[i * 3 + k] = view.getInt8(normals + i * NORMAL_BYTES + k) / NORMAL_SCALE;
    });
    zone[i] = view.getInt8(normals + i * NORMAL_BYTES + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('zone', new THREE.BufferAttribute(zone, 1));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes.buffer.slice(indices, indices + BODY.triangles * 6)), 1));
  return geometry;
}

const vertexShader = /* glsl */ `
  in float zone;
  uniform float uBreath;
  out vec3 vN; out vec3 vV; out vec3 vP; flat out float vZone;
  void main() {
    // The chest and belly rise and fall; nothing else moves.
    float chest = exp(-pow((position.y - .42) / .24, 2.)) * smoothstep(.34, .0, abs(position.x));
    vec3 p = position + vec3(normal.x * .35, .12, max(normal.z, 0.)) * chest * uBreath * .011;
    vec4 seen = modelViewMatrix * vec4(p, 1.);
    vN = normalize(normalMatrix * normal); vV = -seen.xyz; vP = p; vZone = zone;
    gl_Position = projectionMatrix * seen;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  in vec3 vN; in vec3 vV; in vec3 vP; flat in float vZone;
  uniform vec3 uCentre[${LIGHTS}]; uniform vec3 uReach[${LIGHTS}]; uniform vec2 uAche[${LIGHTS}];
  uniform float uReveal; uniform float uBack; uniform float uMirror;
  out vec4 color;
  ${studio}
  void main() {
    // Drawn from the feet up by a line of light, once.
    float edge = uReveal - (vP.y * .5 + .5);
    if (edge < 0.) discard;
    vec3 N = normalize(vN) * mix(1., -1., uBack), V = normalize(vV);
    float nv = clamp(dot(N, V), 0., 1.);
    vec3 c = obsidian(N, V, .42);
    // Level curves, as a survey draws a hill: they give the glass its volume.
    float h = vP.y * 66.;
    float line = 1. - clamp(abs(fract(h - .5) - .5) / max(fwidth(h) * .9, 1e-4), 0., 1.);
    c += mix(COOL, GOLD, .6) * line * (.010 + .030 * nv);
    // Each pain is a light inside the glass, soft at its rim, ringed by two fine level curves.
    for (int i = 0; i < ${LIGHTS}; i++) {
      float on = uAche[i].x; if (on < .004) continue;
      vec3 d = (vP - uCentre[i]) / uReach[i];
      float field = exp(-dot(d, d) * .55);
      vec3 ache = mix(vec3(.92,.62,.24), vec3(.74,.085,.045), smoothstep(.2, .95, uAche[i].y));
      float rim = 0.;
      float w = max(fwidth(field), 1e-4);
      rim += 1. - clamp(abs(field - .30) / (w * 1.15), 0., 1.);
      rim += (1. - clamp(abs(field - .56) / (w * 1.0), 0., 1.)) * .6;
      float glow = smoothstep(.10, .95, field);
      c = mix(c, c * .35 + ache * (.10 + .62 * nv * nv) * (.35 + .65 * glow) + ache * line * .16, glow * on * .94);
      c += mix(ache, GOLD, .55) * rim * on * .34;
    }
    c += GOLD * exp(-edge * 52.) * .8 * step(uReveal, 1.04);
    float alpha = mix(.90, .26, uBack);
    // The floor is polished: it gives the feet back, fading within a hand's width.
    float floorFade = mix(1., .22 * smoothstep(-.62, -1.02, vP.y), uMirror);
    alpha *= floorFade;
    color = vec4(pow(c, vec3(1. / 2.2)) * alpha, alpha);
  }
`;

/** Tipping the phone shows a little of its side. */
const GLANCE = 0.16;

export function createBodyScene(gl: Gl, width: number, height: number, options: { still?: boolean } = {}): BodyScene {
  const renderer = makeRenderer(gl, width, height);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, width / height, 1, 12);
  camera.position.set(0, LIFT, DISTANCE);
  // One light per place: which zone it stands in, how bright it is now and where it is going.
  const lights = Array.from({ length: LIGHTS }, () => ({ zone: 0, on: 0, goal: 0, pain: 0, wanted: 0 }));
  const uniforms = {
    uCentre: { value: lights.map(() => new THREE.Vector3()) },
    uReach: { value: lights.map(() => new THREE.Vector3(1, 1, 1)) },
    uAche: { value: lights.map(() => new THREE.Vector2()) },
    uReveal: { value: options.still ? 1.1 : 0 },
    uBreath: { value: 0 },
  };
  const geometry = decode();
  // Two layers of the same glass: the far wall, faint, and the near one over it.
  const layer = (back: boolean, mirror = false) => {
    const material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader,
      fragmentShader,
      uniforms: { ...uniforms, uBack: { value: back ? 1 : 0 }, uMirror: { value: mirror ? 1 : 0 } },
      // Turned upside down, a triangle's front becomes its back.
      side: back !== mirror ? THREE.BackSide : THREE.FrontSide,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: !back,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = back ? 0 : 1;
    return mesh;
  };
  const figure = new THREE.Group();
  const reflection = layer(false, true);
  reflection.scale.y = -1;
  reflection.position.y = -2.006;
  reflection.renderOrder = -1;
  figure.add(reflection, layer(true), layer(false));
  scene.add(figure);
  /** The light standing in a zone, or a free one moved there. */
  const lightFor = (zone: number) => {
    const free = lights.find((light) => light.zone === zone) ?? lights.find((light) => light.goal === 0 && light.on < 0.02) ?? lights.find((light) => light.goal === 0);
    if (!free) return null;
    if (free.zone !== zone) {
      const [centre, reach] = BODY.centres[zone] ?? [[0, 0, 0], [1, 1, 1]];
      const at = lights.indexOf(free);
      free.zone = zone;
      free.on = 0;
      free.pain = 0;
      uniforms.uCentre.value[at]!.set(centre[0]!, centre[1]!, centre[2]!);
      uniforms.uReach.value[at]!.set(reach[0]!, reach[1]!, reach[2]!);
    }
    return free;
  };
  let asked: number | null = null;
  let hurting: Record<number, number> = {};
  /** What should be lit: every pain, and the zone being asked about even before it has one. */
  const relight = () => {
    lights.forEach((light) => { light.goal = 0; });
    const zones = new Set(Object.keys(hurting).map(Number).concat(asked === null ? [] : [asked]));
    [...zones].slice(-LIGHTS).forEach((zone) => {
      const light = lightFor(zone);
      if (!light) return;
      light.goal = 1;
      light.wanted = (hurting[zone] ?? 0) / WORST_PAIN;
    });
  };

  let yaw = options.still ? 0.42 : -0.9;
  let goal: number | null = 0.42;
  let speed = 0;
  let held = false;
  let clock = 0;
  const point = new THREE.Vector3();
  const matrix = new THREE.Matrix4();

  const place = () => {
    figure.rotation.y = yaw + hand.x * GLANCE;
    figure.updateMatrixWorld(true);
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(figure.matrixWorld);
  };
  camera.updateMatrixWorld();
  place();

  /** The nearest full turn to where the body already is, so it never spins the long way round. */
  const nearest = (angle: number) => angle + Math.round((yaw - angle) / (Math.PI * 2)) * Math.PI * 2;

  return {
    frame(dt) {
      clock += dt;
      if (uniforms.uReveal.value < 1.1) {
        const t = Math.min(1, clock / REVEAL_SECONDS);
        uniforms.uReveal.value = 1.1 * (1 - Math.pow(1 - t, 2.4));
      }
      uniforms.uBreath.value = options.still ? 0 : Math.sin((clock / BREATH_SECONDS) * Math.PI * 2);
      if (!held) {
        if (goal !== null) yaw = damp(yaw, goal, 3.4, dt);
        else {
          yaw += speed * dt;
          speed *= Math.exp(-FRICTION * dt);
        }
      }
      lights.forEach((light, i) => {
        light.on = damp(light.on, light.goal, 6, dt);
        light.pain = damp(light.pain, light.wanted, 7, dt);
        uniforms.uAche.value[i]!.set(light.on, light.pain);
      });
      place();
      renderer.render(scene, camera);
    },
    resize(nextWidth, nextHeight) {
      renderer.setSize(nextWidth, nextHeight, false);
      camera.aspect = nextWidth / nextHeight;
      camera.updateProjectionMatrix();
    },
    dispose() {
      disposeTree(scene);
      renderer.dispose();
    },
    drag(dx) {
      held = true;
      goal = null;
      speed = 0;
      yaw += dx * TURN_SPEED;
    },
    release(velocity) {
      held = false;
      speed = velocity * TURN_SPEED;
    },
    pick(x, y) {
      place();
      const positions = geometry.getAttribute('position').array as Float32Array;
      const zones = geometry.getAttribute('zone').array as Float32Array;
      const e = matrix.elements;
      const aspect = camera.aspect;
      let best = Infinity;
      let found: number | null = null;
      // Every point of the skin near the finger, and of those the one closest to us.
      Array.from(zones.keys()).forEach((i) => {
        const px = positions[i * 3]!;
        const py = positions[i * 3 + 1]!;
        const pz = positions[i * 3 + 2]!;
        const w = e[3]! * px + e[7]! * py + e[11]! * pz + e[15]!;
        const sx = ((e[0]! * px + e[4]! * py + e[8]! * pz + e[12]!) / w) * 0.5 + 0.5;
        const sy = 0.5 - ((e[1]! * px + e[5]! * py + e[9]! * pz + e[13]!) / w) * 0.5;
        const away = Math.hypot((sx - x) * aspect, sy - y);
        if (away > TOUCH) return;
        // Depth decides between front and back; nearness to the finger between neighbours.
        const score = w + away * 2.2;
        if (score < best) { best = score; found = zones[i]!; }
      });
      return found;
    },
    setPains(next) {
      hurting = { ...next };
      relight();
    },
    focus(zone) {
      asked = zone;
      relight();
      const centre = zone === null ? undefined : BODY.centres[zone]?.[0];
      if (zone === null || !centre) return;
      const behind = BACK_ZONES.includes(zone);
      goal = nearest((behind ? Math.PI : 0) - Math.sign(centre[0]!) * Math.min(0.62, Math.abs(centre[0]!) * 1.7) + (Math.abs(centre[0]!) < 0.05 ? 0.3 : 0));
      speed = 0;
      held = false;
    },
    anchor(zone) {
      const centre = BODY.centres[zone]?.[0] ?? [0, 0, 0];
      place();
      point.set(centre[0]!, centre[1]!, centre[2]!).applyMatrix4(matrix);
      const turned = Math.cos(yaw) * (BACK_ZONES.includes(zone) ? -1 : 1);
      return { x: point.x * 0.5 + 0.5, y: 0.5 - point.y * 0.5, facing: turned > -0.15 };
    },
  };
}
