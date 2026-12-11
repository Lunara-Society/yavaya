/* eslint-disable ts-patterns/no-magic-numbers -- the case's proportions and its shader's constants, named once here */
/* eslint-disable ts-patterns/no-param-reassign -- three.js uniforms and transforms are updated in place every frame */
/**
 * A world's pedestal (AX-D084): a hexagon of polished black volcanic stone with a
 * fine gold inlay along its top edge, and the district's miniature standing on it
 * (chapters 06, 07, 09, 16). The glass cases are gone: on the phone sixteen of
 * them laid a grey film over every world and a hundred thin lines over the room.
 * An invisible volume of the old case's size remains, so a finger still finds the
 * world it lands on.
 */
import * as THREE from 'three';
import { buildDiorama } from './dioramas';
import { LIVING, beaconHeight, hopScale } from './living';
/** The activity shaft's light: steady and quiet (AX-D074). */
const BEACON_OPACITY = 0.28;

// (The glass and its shaders are gone (AX-D084): each world stands on a polished stone pedestal.)

/** The fine edge: champagne, a whisper on cases at the back, a fine line on the one in front. */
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
  /** An invisible volume the size of the old case, so a finger still finds the world it lands on. */
  hit: THREE.Mesh;
  world: THREE.Group;
  animate: (t: number) => void;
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
  // Polished obsidian: nearly black, with the key light's highlight running along its faces.
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#060608', metalness: 0.25, roughness: 0.16 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(CASE.r * 1.04, CASE.r * 1.1, CASE.plinth, 6), plinthMat);
  plinth.position.y = CASE.plinth / 2;
  root.add(plinth);
  // A fine gold inlay along the stone's top edge: a jeweller's setting, the only line on the pedestal.
  const trim = new THREE.Mesh(new THREE.CylinderGeometry(CASE.r * 1.043, CASE.r * 1.043, 0.022, 6, 1, true), new THREE.MeshStandardMaterial({ color: gold, metalness: 0.55, roughness: 0.28, side: THREE.DoubleSide }));
  trim.position.y = CASE.plinth - 0.011;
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

  // The old case's volume, never drawn: the finger's ray still lands on the world's own space.
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(CASE.r, CASE.r, CASE.h, 6), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = CASE.plinth + CASE.h / 2;
  root.add(hit);
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.012, 1, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).lerp(new THREE.Color(gold), 0.5), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  beacon.visible = false;
  root.add(beacon);
  return { root, hit, world: d.group, animate: d.animate, beacon, hopAge: 99, spin: 0 };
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

/** The world shows once it has begun to arrive (the pedestal itself grows with it, in scene.ts). */
export function setStates(v: Vitrine, materialize: number): void {
  v.world.visible = materialize > 0.05;
}
