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
uniform vec3 uSkyTop;
uniform vec3 uSkyLow;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewDir;

const float TAU = 6.2831853;
const float PANE = TAU / 6.0;

// The room as the glass sees it (AX-D083): a dark ceiling with one soft light, the gold columns all
// around, the great window behind her with the sky of the hour, and the dark polished floor. The
// panes reflect this, so as the ring turns the columns and the window slide across the glass.
vec3 room(vec3 R) {
  float az = atan(R.x, R.z);
  float up = R.y;
  vec3 ceiling = vec3(0.025, 0.022, 0.02) + vec3(1.0, 0.95, 0.86) * smoothstep(0.86, 0.98, up) * 0.32;
  float cols = pow(abs(sin(az * 7.0)), 60.0) * smoothstep(0.75, 0.1, abs(up));
  vec3 walls = vec3(0.035, 0.03, 0.026) + vec3(1.0, 0.82, 0.55) * cols * 0.55;
  // The window: behind her (toward -z), an arch of sky between the columns.
  float back = smoothstep(-0.55, -0.8, R.z);
  float arch = back * smoothstep(0.42, 0.3, abs(R.x)) * smoothstep(-0.02, 0.06, up) * smoothstep(0.7, 0.45, up);
  vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(0.05, 0.6, up));
  walls = mix(walls, sky * 0.9, arch);
  vec3 floorC = vec3(0.02, 0.018, 0.016) + vec3(1.0, 0.85, 0.6) * 0.04 * smoothstep(-0.05, -0.4, up);
  vec3 c = mix(floorC, walls, smoothstep(-0.12, 0.02, up));
  return mix(c, ceiling, smoothstep(0.3, 0.7, up));
}

void main() {
  // Touch: a soft ring of light from the contact point.
  float d = distance(vLocal, uContact);
  float age = uContactAge;
  float alive = step(0.0, age) * (1.0 - smoothstep(0.9, 1.4, age));
  float ripple = alive * exp(-pow((d - age * 2.2) * 14.0, 2.0)) * (1.0 - age * 0.6);
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(vViewDir);
  float ndv = abs(dot(N, V));
  // Crystal (AX-D083): a thick, clear pane whose reflection grows at the grazing edges (Schlick).
  float fres = 0.05 + 0.95 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N);
  vec3 env = room(R);
  vec3 L = normalize(vec3(-2.0, 6.0, 4.0));
  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 160.0) * 1.6;
  // Bevelled edges where two panes meet and along the top: thick crystal shows its edge as a fine
  // bright line with a darker line inside it, and a faint split of warm and cool light (its fire).
  float side = abs(N.y) < 0.5 ? 1.0 : 0.0;
  float f = fract(atan(vLocal.x, vLocal.z) / PANE);
  float toEdge = min(f, 1.0 - f) * 1.047;
  float toTop = 0.37 - vLocal.y;
  float e = side * min(toEdge, max(toTop, 0.0) * 1.4);
  float bevel = smoothstep(0.022, 0.006, e);
  float inner = smoothstep(0.05, 0.03, e) * (1.0 - bevel);
  vec3 fire = mix(vec3(1.0, 0.86, 0.66), vec3(0.78, 0.86, 1.0), smoothstep(-0.2, 0.2, dot(N, normalize(vec3(1.0, 0.0, 1.0)))));
  // A faint smoky body, deeper at the grazing edges; the worlds at the back stand behind smokier
  // glass, so the one in front is always the clearest (AX-D068).
  float body = 0.035 + 0.22 * fres + (1.0 - clamp(uActive, 0.0, 1.0)) * 0.5 + inner * 0.25;
  float lift = 0.55 + uActive * 0.6;
  vec3 light = (env * fres * 0.85 + spec * vec3(1.0, 0.96, 0.88)) * lift;
  light += fire * bevel * (0.35 + 0.5 * fres) * lift;
  light += mix(uAccent, vec3(1.0), 0.5) * ripple * 1.2;
  vec3 smoke = vec3(0.02, 0.018, 0.022);
  // It appears with its world (no dissolve) and parts as the world opens.
  float fade = (1.0 - uOpen) * smoothstep(0.0, 0.6, uMaterialize);
  float shine = clamp(0.02 + fres * 0.4 + spec * 0.5 + bevel * 0.6 + ripple * 0.8, 0.0, 1.0);
  float alpha = clamp(body + spec * 0.3 + bevel * 0.35 + ripple * 0.5, 0.0, 1.0) * fade;
  gl_FragColor = vec4((smoke * body + light * shine) * fade, alpha);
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

/**
 * The sky the glass reflects through the window (AX-D083), shared by every case; the room sets it
 * with the clock (scene.ts), so one update recolours every reflection.
 */
export const GLASS_SKY = { uSkyTop: { value: new THREE.Color('#2865b5') }, uSkyLow: { value: new THREE.Color('#b4d3ee') } };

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
    ...GLASS_SKY,
  };
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#0b0a09', metalness: 0.7, roughness: 0.28 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(CASE.r * 1.04, CASE.r * 1.1, CASE.plinth, 6), plinthMat);
  plinth.position.y = CASE.plinth / 2;
  root.add(plinth);
  // A fine band of polished gold where the glass meets its plinth (AX-D083): a jeweller's setting.
  const trim = new THREE.Mesh(new THREE.CylinderGeometry(CASE.r * 1.042, CASE.r * 1.042, 0.016, 6, 1, true), new THREE.MeshStandardMaterial({ color: gold, metalness: 0.55, roughness: 0.3, side: THREE.DoubleSide }));
  trim.position.y = CASE.plinth - 0.008;
  root.add(trim);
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
  // A whisper of a champagne line where the panes meet; the bevel in the glass itself now carries the edge (AX-D083).
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(wall), new THREE.LineBasicMaterial({ color: EDGE_CHAMPAGNE, transparent: true, opacity: 0.1, toneMapped: false }));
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
