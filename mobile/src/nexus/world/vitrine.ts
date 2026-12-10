/* eslint-disable ts-patterns/no-magic-numbers -- the case's proportions and its shader's constants, named once here */
/* eslint-disable ts-patterns/no-param-reassign -- three.js uniforms and transforms are updated in place every frame */
/**
 * The obsidian vitrine: a hexagonal glass case on an obsidian plinth, with a
 * district's miniature world standing inside (chapters 06, 07, 09, 16).
 *
 * The glass is a shader that knows where it was touched: a contact point in
 * the case's own space starts a ripple there, circuitry lights outward from
 * that point across the panes, and the light runs along the edges. The same
 * uniforms carry the material states: materialise (dissolve in), active
 * (lit or resting), and open (the panes part as the world reconstructs).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildDiorama } from './dioramas';
import { LIVING, beaconHeight, hopScale } from './living';
/** The activity shaft's light: steady and quiet (AX-D074). */
const BEACON_OPACITY = 0.28;

const GLASS_VERT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewDir;
void main() {
  vLocal = position;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const GLASS_FRAG = /* glsl */ `
uniform vec3 uAccent;
uniform vec3 uGold;
uniform float uTime;
uniform float uActive;
uniform float uMaterialize;
uniform float uOpen;
uniform vec3 uContact;
uniform float uContactAge;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewDir;

float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }

void main() {
  // Circuitry: a fine grid of traces on the panes, lit by activity.
  vec2 g = abs(fract(vec2(atan(vLocal.z, vLocal.x) * 3.0, vLocal.y * 9.0)) - 0.5);
  float trace = smoothstep(0.47, 0.5, max(g.x, g.y));
  // Touch: a ripple ring from the contact point, and light running out along the traces.
  float d = distance(vLocal, uContact);
  float age = uContactAge;
  float alive = step(0.0, age) * (1.0 - smoothstep(0.9, 1.4, age));
  float ringFront = age * 2.2;
  float ripple = alive * exp(-pow((d - ringFront) * 14.0, 2.0)) * (1.0 - age * 0.6);
  float flood = alive * smoothstep(ringFront, ringFront - 0.35, d) * trace;
  float hot = alive * exp(-d * 24.0) * (1.0 - age);
  // Materialise: the glass condenses out of noise.
  float n = hash(floor(vLocal * 40.0));
  if (n > uMaterialize * 1.15) discard;
  // Ultra-thin optical obsidian (Ascension 02): physically shaped light, not decoration.
  // A sharp Schlick edge (thin glass shows light only at its edges), reflections of an analytic
  // studio (a soft top light and two long light bars), the key light's highlight, and a faint
  // thin-film iridescence at grazing angles. The circuitry and lightning stay gone (AX-D060).
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(vViewDir);
  float ndv = abs(dot(N, V));
  float thin = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N);
  float top = smoothstep(0.55, 0.95, R.y);
  float bars = exp(-pow((R.y - 0.18) * 18.0, 2.0)) * 0.6 + exp(-pow((R.y + 0.05) * 22.0, 2.0)) * 0.25;
  vec3 env = vec3(1.0, 0.95, 0.86) * (top * 0.9 + bars);
  vec3 L = normalize(vec3(-2.0, 6.0, 4.0));
  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 120.0) * 1.4;
  vec3 film = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + (1.0 - ndv) * 1.3 + uTime * 0.015));
  // Smoky obsidian (the owner, 5 Dec 2026: glass, not a wire cage): a faint dark body that
  // deepens toward the grazing edges, so the case reads as a solid block of dark glass with the
  // miniature clear inside. Output is premultiplied: the body darkens what is behind it, the
  // reflections add light on top.
  // Worlds at the back stand behind smokier glass, so the one in front is always clear (AX-D068).
  float body = 0.04 + 0.28 * thin + (1.0 - clamp(uActive, 0.0, 1.0)) * 0.5;
  vec3 light = (env * thin + spec * vec3(1.0, 0.96, 0.88)) * (0.55 + uActive * 0.6);
  light += film * thin * 0.12 * (0.4 + uActive);
  light += mix(uAccent, vec3(1.0), 0.5) * ripple * 1.2;
  vec3 obsidian = vec3(0.022, 0.02, 0.024);
  float fade = (1.0 - uOpen) * smoothstep(0.0, 0.2, uMaterialize);
  // Reflections only where thin glass shows them: the edges, the studio lights, the key highlight.
  float shine = clamp(0.015 + thin * 0.3 + (top * 0.1 + bars * 0.2) * thin + spec * 0.5 + ripple * 0.8, 0.0, 1.0);
  float alpha = clamp(body + spec * 0.3 + ripple * 0.5, 0.0, 1.0) * fade;
  gl_FragColor = vec4((obsidian * body + light * shine) * fade, alpha);
}`;

/** The fine edge: champagne, a whisper on cases at the back, a fine line on the one in front. */
const EDGE_CHAMPAGNE = '#efe2c4';
const EDGE = { rest: 0.03, front: 0.42, sharpness: 4 } as const;
/** The warm light inside every case. */
const WARM_POOL = '#ffcf8a';

const POOL_VERT = /* glsl */ `
varying vec3 vLocal;
void main() { vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const POOL_FRAG = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uWarm;
varying vec3 vLocal;
void main() {
  float r = length(vLocal.xz);
  // The floor is unlit, so it carries the brightness the room's lights gave it before, plus the pool.
  gl_FragColor = vec4(uBase * (1.8 + 0.6 * (1.0 - r)) + uWarm * exp(-r * r * 3.2) * 0.28, 1.0);
}`;

export type Vitrine = {
  root: THREE.Group;
  /** The case itself, for raycasting a finger onto its glass. */
  glass: THREE.Mesh;
  uniforms: {
    uAccent: { value: THREE.Color }; uGold: { value: THREE.Color }; uTime: { value: number };
    uActive: { value: number }; uMaterialize: { value: number }; uOpen: { value: number };
    uContact: { value: THREE.Vector3 }; uContactAge: { value: number };
  };
  world: THREE.Group;
  animate: (t: number) => void;
  edges: THREE.LineSegments;
  /** A thin column of light over the case when the civilization had real events today. */
  beacon: THREE.Mesh;
  /** Seconds since the world was last tapped (large when at rest). */
  hopAge: number;
  /** How far the miniature has turned while Roxi examines it, radians. */
  spin: number;
};

/** Case size in its own units: radius 1, glass height 0.74, plinth 0.16. */
export const CASE = { r: 1, h: 0.74, plinth: 0.16, worldScale: 2.15 } as const;

export function makeVitrine(id: string, accent: string, gold: string): Vitrine {
  const root = new THREE.Group();
  const uniforms = {
    uAccent: { value: new THREE.Color(accent) },
    uGold: { value: new THREE.Color(gold) },
    uTime: { value: 0 },
    uActive: { value: 0.5 },
    uMaterialize: { value: 0 },
    uOpen: { value: 0 },
    uContact: { value: new THREE.Vector3(0, -10, 0) },
    uContactAge: { value: -1 },
  };
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#0b0a09', metalness: 0.7, roughness: 0.28 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(CASE.r * 1.04, CASE.r * 1.1, CASE.plinth, 6), plinthMat);
  plinth.position.y = CASE.plinth / 2;
  root.add(plinth);
  // The case floor, with a soft warm pool of light in the middle, as if lit from inside (AX-D067).
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(CASE.r * 0.98, CASE.r * 0.98, 0.012, 6), new THREE.ShaderMaterial({
    uniforms: { uBase: { value: new THREE.Color(accent).multiplyScalar(0.18) }, uWarm: { value: new THREE.Color(WARM_POOL) } },
    vertexShader: POOL_VERT, fragmentShader: POOL_FRAG,
  }));
  ground.position.y = CASE.plinth + 0.006;
  root.add(ground);

  const d = buildDiorama(id);
  d.group.scale.setScalar(CASE.worldScale);
  d.group.position.y = CASE.plinth + 0.012;
  root.add(d.group);

  const wall = new THREE.CylinderGeometry(CASE.r, CASE.r, CASE.h, 6, 1, true);
  const lidGeo = new THREE.CircleGeometry(CASE.r, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6).translate(0, CASE.h / 2, 0);
  const glassGeo = mergeGeometries([wall.toNonIndexed(), lidGeo.toNonIndexed()], false) ?? wall;
  const glass = new THREE.Mesh(glassGeo, new THREE.ShaderMaterial({
    uniforms, vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
  }));
  glass.position.y = CASE.plinth + CASE.h / 2;
  glass.renderOrder = 2;
  root.add(glass);
  // A very fine champagne line where the panes meet (not gold: the owner found the gold outlines heavy).
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(wall), new THREE.LineBasicMaterial({ color: EDGE_CHAMPAGNE, transparent: true, opacity: 0.3, toneMapped: false }));
  edges.position.copy(glass.position);
  root.add(edges);
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.012, 1, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).lerp(new THREE.Color(gold), 0.5), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  beacon.visible = false;
  root.add(beacon);
  return { root, glass, uniforms, world: d.group, animate: d.animate, edges, beacon, hopAge: 99, spin: 0 };
}

/**
 * The living layer of one case (world/living.ts): the activity column for
 * today's real events, the slow turn while Roxi examines it (0..1), and the
 * hop after a tap. `still` (reduced motion) keeps the column but no movement.
 */
export function live(v: Vitrine, t: number, dt: number, events: number, examine: number, still: boolean): void {
  const h = beaconHeight(events);
  v.beacon.visible = h > 0 && v.world.visible;
  if (v.beacon.visible) {
    v.beacon.scale.set(1, h, 1);
    v.beacon.position.y = CASE.plinth + CASE.h + h / 2;
    // A steady, quiet shaft of light: real activity is shown by its height, never by pulsing (AX-D074).
    (v.beacon.material as THREE.MeshBasicMaterial).opacity = BEACON_OPACITY;
  }
  if (still) return;
  v.spin += dt * examine * LIVING.examineTurn * Math.PI * 2;
  v.world.rotation.y = v.spin;
  v.hopAge += dt;
  v.world.scale.setScalar(CASE.worldScale * hopScale(v.hopAge));
}

/** A finger landed on this world: it hops once. */
export function poke(v: Vitrine): void {
  v.hopAge = 0;
}

/** Set the material states from the gravity engine's numbers. */
export function setStates(v: Vitrine, t: number, active: number, materialize: number, open: number): void {
  v.uniforms.uTime.value = t;
  v.uniforms.uActive.value = active;
  v.uniforms.uMaterialize.value = materialize;
  v.uniforms.uOpen.value = open;
  const edge = v.edges.material as THREE.LineBasicMaterial;
  // A fine line on the case in front of her; the others keep only a whisper of an edge (AX-D067).
  edge.opacity = (EDGE.rest + active ** EDGE.sharpness * EDGE.front) * Math.min(1, materialize * 1.4) * (1 - open);
  v.world.visible = materialize > 0.05;
}

/** A contact on the glass, in the case's own space: starts the ripple and the circuitry flood there. */
export function touch(v: Vitrine, localPoint: THREE.Vector3): void {
  v.uniforms.uContact.value.copy(localPoint).sub(v.glass.position);
  v.uniforms.uContactAge.value = 0;
}

export function ageTouch(v: Vitrine, dt: number): void {
  // -1 is at rest; a small negative age is a ripple still on its way from a neighbour.
  if (v.uniforms.uContactAge.value > -0.999) v.uniforms.uContactAge.value += dt;
  if (v.uniforms.uContactAge.value > 2) v.uniforms.uContactAge.value = -1;
}
