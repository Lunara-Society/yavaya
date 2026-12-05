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
  float fres = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.2);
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
  vec3 col = mix(uGold, uAccent, 0.55) * (0.25 + fres * 1.6) * (0.55 + uActive * 0.6);
  // Clear obsidian glass: a soft fresnel and the touch ripple only. The circuitry traces and the
  // lightning that flooded them are gone (owner's review, AX-D060).
  col = mix(vec3(0.62, 0.64, 0.70), uAccent, 0.25) * fres * (0.35 + uActive * 0.5);
  col += mix(uAccent, vec3(1.0), 0.5) * ripple * 1.2;
  float alpha = clamp(0.02 + fres * 0.26 + ripple * 0.8, 0.0, 1.0);
  alpha *= (1.0 - uOpen) * smoothstep(0.0, 0.2, uMaterialize);
  gl_FragColor = vec4(col, alpha);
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
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(CASE.r * 0.98, CASE.r * 0.98, 0.012, 6), new THREE.MeshLambertMaterial({ color: new THREE.Color(accent).multiplyScalar(0.18) }));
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
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  glass.position.y = CASE.plinth + CASE.h / 2;
  glass.renderOrder = 2;
  root.add(glass);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(wall), new THREE.LineBasicMaterial({ color: gold, transparent: true, opacity: 0.85, toneMapped: false }));
  edges.position.copy(glass.position);
  root.add(edges);
  return { root, glass, uniforms, world: d.group, animate: d.animate, edges };
}

/** Set the material states from the gravity engine's numbers. */
export function setStates(v: Vitrine, t: number, active: number, materialize: number, open: number): void {
  v.uniforms.uTime.value = t;
  v.uniforms.uActive.value = active;
  v.uniforms.uMaterialize.value = materialize;
  v.uniforms.uOpen.value = open;
  const edge = v.edges.material as THREE.LineBasicMaterial;
  // Gold edges only on the case in front of her; the others keep a faint line (selective gold, AX-D060).
  edge.opacity = (0.08 + active * active * 0.8) * Math.min(1, materialize * 1.4) * (1 - open);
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
