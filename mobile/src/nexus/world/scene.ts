/* eslint-disable ts-patterns/no-magic-numbers -- the room's camera, depth and lighting constants, each named in the table below */
/* eslint-disable ts-patterns/no-param-reassign -- the scene is one long-lived three.js graph updated in place every frame */
/**
 * The Nexus room in real 3D (chapters 09, 12, 15, 16).
 *
 * Roxi and the sixteen vitrines share one coordinate system and one depth
 * buffer: a vitrine behind her is hidden by her, one in front covers her. The
 * gravity engine still decides where each district floats on the screen;
 * this module turns that into a place in the room (screen point plus depth),
 * so the labels, the touch targets and the 3D always agree. While a district
 * is being chosen, the choreography takes that vitrine over and moves it with
 * the movement library, toward Roxi's hand, to the member, and open.
 */
import * as THREE from 'three';
import { STAGES, advance, begin, choreo, cueOf, interrupt, progressOf, PHOTO_ROXI, type Phase } from '../choreo';
import { body3, drive, type Body3, type V3 } from '../motion';
import { PLATE, ROXI_ASPECT, ZONE } from '../gravity';
import { CASE, ageTouch, live, makeVitrine, poke, setStates, touch, type Vitrine } from './vitrine';
import { detailOf, examineOf } from './living';
import { SNAP_BODY, SNAP_MAT, type Snap } from './snap';
import { CALM_MIND, INDICES as ROXI_INDICES, PHOTO, TEX as ROXI_TEX, deform, poseAt } from '../roxiPuppet';

export const ROOM = {
  fov: 34,
  /** Camera to Roxi, in room units. */
  roxiDepth: 6,
  /** How far forward (z = 1) or back (z = -1) of Roxi the ring reaches, as a share of her depth. */
  depthSpan: 0.3,
  /** Every case leans its top toward the member so the world inside is seen from above. */
  lean: 0.38,
  tilt: { x: 0.18, y: 0.12 },
  neighbourRadius: 2.2,
  neighbourPush: 0.55,
} as const;

export { SNAP_BODY, SNAP_MAT, type Snap } from './snap';

type Built = { root: THREE.Group; vitrines: Vitrine[]; roxi: THREE.Mesh; roxiMat: THREE.ShaderMaterial };
let cache: Built | null = null;

const ROXI_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ROXI_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uRim;
uniform float uTime;
uniform float uMaterialize;
uniform float uAlpha;
uniform vec2 uTexel;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.4) discard;
  float edge = 0.0;
  edge += 1.0 - texture2D(uMap, vUv + vec2(uTexel.x * 3.0, 0.0)).a;
  edge += 1.0 - texture2D(uMap, vUv - vec2(uTexel.x * 3.0, 0.0)).a;
  edge += 1.0 - texture2D(uMap, vUv + vec2(0.0, uTexel.y * 3.0)).a;
  edge = clamp(edge, 0.0, 1.0);
  float n = hash(floor(vUv * vec2(80.0, 250.0)));
  float rise = uMaterialize * 1.25 - (1.0 - vUv.y) * 0.25;
  if (n > rise) discard;
  vec3 col = c.rgb + uRim * edge * (0.22 + 0.1 * sin(uTime * 1.3));
  gl_FragColor = vec4(col, uAlpha);
}`;

/**
 * Roxi's photograph on the same fine mesh as in 2D (nexus/roxiPuppet.ts), so
 * she breathes, shifts her weight, turns toward a district and nods in the 3D
 * room too. Every pixel is still her photograph; only the mesh bends. A unit
 * tall plane centred on the origin, like the plane it replaces.
 */
function puppetGeometry(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(ROXI_TEX.length * 3);
  const uv = new Float32Array(ROXI_TEX.length * 2);
  ROXI_TEX.forEach((t, k) => {
    pos[k * 3] = t.x / PHOTO.w - 0.5;
    pos[k * 3 + 1] = 0.5 - t.y / PHOTO.h;
    uv[k * 2] = t.x / PHOTO.w;
    uv[k * 2 + 1] = 1 - t.y / PHOTO.h;
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // The 2D mesh's triangles turn clockwise on screen; three.js draws only counter-clockwise faces
  // by default, so each triangle's last two corners are swapped (otherwise she would be invisible).
  g.setIndex(ROXI_INDICES.map((_, k) => ROXI_INDICES[k - (k % 3) + [0, 2, 1][k % 3]]));
  return g;
}

/** Bend Roxi's mesh to her pose at time t. */
function bendRoxi(mesh: THREE.Mesh, t: number, snap: Snap, still: boolean): void {
  const attr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = attr.array as Float32Array;
  deform(poseAt(t, snap.mind ?? CALM_MIND, still)).forEach((p, k) => {
    arr[k * 3] = p.x / PHOTO.w - 0.5;
    arr[k * 3 + 1] = 0.5 - p.y / PHOTO.h;
  });
  attr.needsUpdate = true;
}

/** Build the room once and keep it: a second visit reuses the same objects. */
export function buildRoom(ids: readonly string[], accents: readonly string[], gold: string, roxiTexture: THREE.Texture): Built {
  if (cache) {
    (cache.roxiMat.uniforms.uMap.value as THREE.Texture) = roxiTexture;
    return cache;
  }
  const root = new THREE.Group();
  root.add(new THREE.HemisphereLight('#fff1d6', '#2a1f14', 1.7));
  const key = new THREE.DirectionalLight('#ffe2b0', 2.6);
  key.position.set(-2, 6, 4);
  root.add(key);
  const back = new THREE.DirectionalLight('#9fc4ff', 0.6);
  back.position.set(3, 2, -6);
  root.add(back);
  const vitrines = ids.map((id, i) => {
    const v = makeVitrine(id, accents[i], gold);
    root.add(v.root);
    return v;
  });
  const roxiMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: roxiTexture }, uRim: { value: new THREE.Color(gold) }, uTime: { value: 0 },
      uMaterialize: { value: 0 }, uAlpha: { value: 1 }, uTexel: { value: new THREE.Vector2(1 / 646, 1 / 2048) },
    },
    vertexShader: ROXI_VERT, fragmentShader: ROXI_FRAG, transparent: true,
  });
  const roxi = new THREE.Mesh(puppetGeometry(), roxiMat);
  roxi.renderOrder = 1;
  // The mesh moves a little every frame; never culled for a stale bounding box.
  roxi.frustumCulled = false;
  root.add(roxi);
  cache = { root, vitrines, roxi, roxiMat };
  return cache;
}

/** One room's live state: the choreography, the chosen body, neighbours' recoil. */
export type Room = {
  built: Built;
  camera: THREE.PerspectiveCamera;
  w: number; h: number;
  c: ReturnType<typeof choreo>;
  body: Body3 | null;
  baseScale: number;
  recoil: { off: THREE.Vector3; vel: THREE.Vector3; delay: number; impulse: THREE.Vector3 }[];
  lastT: number;
  /** Reduced motion: the worlds stand still. */
  still: boolean;
  onPhase: (p: Phase, portal: number) => void;
  /** The world in focus and when it came into focus (room clock), for Roxi's examination. */
  focusIdx: number;
  focusAt: number;
};

export function makeRoom(built: Built, camera: THREE.PerspectiveCamera, onPhase: Room['onPhase']): Room {
  return {
    built, camera, w: 1, h: 1, c: choreo(), body: null, baseScale: 1,
    recoil: built.vitrines.map(() => ({ off: new THREE.Vector3(), vel: new THREE.Vector3(), delay: -1, impulse: new THREE.Vector3() })),
    lastT: 0, still: false, onPhase, focusIdx: -1, focusAt: 0,
  };
}

const ray = new THREE.Vector3();
/** The room point under screen pixel (x, y) at camera depth d, for the untilted camera. */
export function screenToRoom(r: Room, x: number, y: number, d: number, out = new THREE.Vector3()): THREE.Vector3 {
  const tan = Math.tan(THREE.MathUtils.degToRad(ROOM.fov / 2));
  const aspect = r.w / r.h;
  ray.set((x / r.w * 2 - 1) * tan * aspect, -(y / r.h * 2 - 1) * tan, -1);
  return out.copy(ray).multiplyScalar(d);
}

/** Room units per screen pixel at depth d. */
export function unitsPerPx(r: Room, d: number): number {
  return (2 * d * Math.tan(THREE.MathUtils.degToRad(ROOM.fov / 2))) / r.h;
}

function depthOf(z: number): number {
  return ROOM.roxiDepth * (1 - ROOM.depthSpan * z);
}

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

function anchors(r: Room, snap: Snap): { palm: V3; otherHand: V3; eyes: V3; front: V3 } {
  const d = ROOM.roxiDepth * 0.86;
  const z = snap.clear;
  const at = (k: number): V3 => {
    screenToRoom(r, z[k * ZONE], z[k * ZONE + 1], d, tmp);
    return [tmp.x, tmp.y, tmp.z];
  };
  screenToRoom(r, r.w / 2, r.h * 0.46, ROOM.roxiDepth * 0.42, tmp2);
  return { eyes: at(0), palm: at(1), otherHand: at(2), front: [tmp2.x, tmp2.y, tmp2.z] };
}

/** Advance and draw one frame of the room from the latest snapshot. */
export function frame(r: Room, snap: Snap, dt: number): void {
  const { vitrines, roxi, roxiMat } = r.built;
  const t = snap.t;
  // The camera leans with the phone (chapter 09: depth through movement).
  r.camera.position.set(snap.tilt.x * ROOM.tilt.x, -snap.tilt.y * ROOM.tilt.y, 0);
  r.camera.lookAt(0, 0, -ROOM.roxiDepth);
  // Roxi, in the same space as the districts.
  const R = snap.roxi;
  // Her breathing and body language come from the bent mesh, not from scaling the whole picture.
  const hWorld = R.h * unitsPerPx(r, ROOM.roxiDepth) * R.s;
  screenToRoom(r, R.x + R.dx * r.w, R.floorY - (R.h * R.s) / 2, ROOM.roxiDepth, tmp);
  roxi.position.copy(tmp);
  roxi.scale.set(hWorld * ROXI_ASPECT, hWorld, 1);
  roxiMat.uniforms.uTime.value = t;
  roxiMat.uniforms.uMaterialize.value = Math.min(1, snap.entry * 1.3);
  roxiMat.uniforms.uAlpha.value = R.a;
  roxi.visible = R.a > 0.02;
  if (roxi.visible) bendRoxi(roxi, t, snap, r.still);

  // The choreography, if a district is being chosen.
  const entered = r.c.phase === 'idle' ? [] : advance(r.c, t, PHOTO_ROXI);
  entered.forEach((p) => r.onPhase(p, r.c.portal));
  if (r.c.phase === 'idle') r.body = null;
  const a = anchors(r, snap);
  const cue = r.c.phase === 'idle' ? null : cueOf(r.c, a, t, PHOTO_ROXI);
  if (r.c.phase === 'activate' && r.c.contactAt >= 0 && entered.includes('activate')) {
    const v = vitrines[r.c.portal];
    tmp.set(...a.otherHand);
    v.root.worldToLocal(tmp);
    touch(v, tmp.setY(Math.min(Math.max(tmp.y, CASE.plinth), CASE.plinth + CASE.h)));
  }
  // Choreography distances are in metres of a 1.7 m Roxi; the room's units follow her drawn height.
  const clearR = (cue?.clearRadius ?? 0) * (hWorld / 1.7);
  tmp2.set(...a.palm);
  if (snap.focus !== r.focusIdx) {
    r.focusIdx = snap.focus;
    r.focusAt = t;
  }

  vitrines.forEach((v, i) => {
    const b = i * SNAP_BODY;
    const m = i * SNAP_MAT;
    const [x, y, z, s, alpha] = snap.bodies.slice(b, b + SNAP_BODY);
    const d = depthOf(z);
    const px = PLATE.w * s;
    const scale = (px * unitsPerPx(r, d) * (PLATE.unitPerWidth * r.w)) / (2 * CASE.r * 1.1);
    const chosen = Boolean(r.body) && i === r.c.portal;
    screenToRoom(r, x, y, d, tmp);
    tmp.y -= scale * (CASE.plinth + CASE.h) * 0.5;
    if (chosen && r.body && cue) {
      // On the way home the target is wherever the gravity engine now keeps it.
      if (r.c.phase === 'returning') {
        r.body.home = [tmp.x, tmp.y, tmp.z];
        r.baseScale += (scale - r.baseScale) * Math.min(1, dt * 6);
      }
      drive(r.body, cue.portal, t, dt);
      v.root.position.set(...r.body.p);
      v.root.scale.setScalar(Math.max(0.0001, r.baseScale * r.body.s));
    } else {
      // Neighbours make room for her hand while she holds a district (chapters 11, 15).
      if (clearR > 0) {
        const away = tmp.clone().sub(tmp2);
        const dist = away.length();
        if (dist < clearR && dist > 1e-4) tmp.add(away.multiplyScalar((Math.min(clearR - dist, clearR * 0.5) / dist) * ROOM.neighbourPush));
      }
      const rc = r.recoil[i];
      if (rc.delay >= 0) {
        rc.delay -= dt;
        if (rc.delay < 0) rc.vel.add(rc.impulse);
      }
      rc.vel.addScaledVector(rc.off, -60 * dt).multiplyScalar(Math.exp(-9 * dt));
      rc.off.addScaledVector(rc.vel, dt);
      v.root.position.copy(tmp).add(rc.off);
      v.root.scale.setScalar(Math.max(0.0001, scale * Math.min(1, alpha * 1.6)));
    }
    const pointy = snap.mats[m + 3];
    v.root.rotation.set(ROOM.lean - (chosen ? 0.15 : 0), pointy * (Math.PI / 6) + Math.sin(t * 0.4 + i) * 0.08, 0);
    v.root.visible = alpha > 0.03 || chosen;
    const open = chosen && r.c.phase === 'reconstruct' ? progressOf(r.c, t, PHOTO_ROXI) : snap.mats[m + 2];
    setStates(v, t, chosen ? 1 : snap.mats[m], snap.mats[m + 1], open);
    ageTouch(v, dt);
    // Levels of detail and the living layer (Omnis II, world/living.ts).
    const focused = i === snap.focus && snap.mode === 0;
    const detail = detailOf(z, alpha, focused || chosen);
    const examine = focused && !chosen ? examineOf(t, r.focusAt, snap.touchedAt ?? 0) : 0;
    if (!r.still && v.root.visible && detail > 0) v.animate(t);
    live(v, t, dt, snap.activity?.[i] ?? 0, examine, r.still);
  });
  r.lastT = t;
}

/** A district was chosen: the sequence starts from wherever its vitrine is now. */
export function choose(r: Room, portal: number, t: number): void {
  const v = r.built.vitrines[portal];
  r.body = body3([v.root.position.x, v.root.position.y, v.root.position.z], 1, 1);
  r.baseScale = v.root.scale.x;
  begin(r.c, portal, t);
}

/** A finger or a swipe during the sequence stops it; the district goes home. */
export function stop(r: Room, t: number): boolean {
  return interrupt(r.c, t);
}

const caster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
/**
 * Chapter 16: a touch knows where it lands. The finger's ray is cast into the
 * room; the glass it hits starts its ripple at that exact point, and the
 * districts around it feel it a moment later, the nearer ones first.
 */
export function touchAt(r: Room, x: number, y: number): number {
  ndc.set((x / r.w) * 2 - 1, -(y / r.h) * 2 + 1);
  caster.setFromCamera(ndc, r.camera);
  const glass = r.built.vitrines.map((v) => v.glass).filter((g) => g.parent?.visible);
  const hit = caster.intersectObjects(glass, false)[0];
  if (!hit) return -1;
  const i = r.built.vitrines.findIndex((v) => v.glass === hit.object);
  const v = r.built.vitrines[i];
  poke(v);
  touch(v, v.root.worldToLocal(hit.point.clone()));
  const here = v.root.position;
  r.built.vitrines.forEach((o, j) => {
    if (j === i || !o.root.visible) return;
    const away = o.root.position.clone().sub(here);
    const dist = away.length();
    const reach = ROOM.neighbourRadius * v.root.scale.x * 2;
    if (dist > reach || dist < 1e-4) return;
    const k = 1 - dist / reach;
    r.recoil[j].impulse.copy(away.normalize().multiplyScalar(k * 0.9 * v.root.scale.x));
    r.recoil[j].delay = dist / reach * 0.18;
    touch(o, o.root.worldToLocal(here.clone().lerp(o.root.position, 0.8)));
    o.uniforms.uContactAge.value = -dist / reach * 0.18;
  });
  return i;
}

export const PHASES = STAGES;
