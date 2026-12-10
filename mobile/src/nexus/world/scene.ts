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
import { PLATE, ZONE } from '../gravity';
import { CASE, ageTouch, live, makeVitrine, poke, setStates, touch, type Vitrine } from './vitrine';
import { detailOf, examineOf } from './living';
import { burstProgress, makeAtmosphere, setMoteCount, type Atmosphere } from './atmosphere';
import { TIERS, type TierSpec } from './governor';
import { GLOW } from './kit';
import { dayLight, hourNow } from './daylight';
import { seasonAt } from './season';
import { SNAP_BODY, SNAP_MAT, type Snap } from './snap';
import { CALM_MIND } from '../roxiPuppet';
import { makePuppetAvatar, type PuppetAvatar } from '../../roxi/avatar/puppet';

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

type Built = {
  root: THREE.Group; vitrines: Vitrine[];
  /** Roxi's body, through the avatar interface (roxi/avatar): today her photograph. */
  roxi: PuppetAvatar;
  /** Operation Maximum Ascension: the air, the key light that answers the focused world, the light in her palm. */
  atmos: Atmosphere; key: THREE.DirectionalLight; palm: THREE.PointLight; accents: THREE.Color[]; keyBase: THREE.Color;
  /** The sky light, which day and night dims and brightens (world/daylight.ts). */
  sky: THREE.HemisphereLight;
  /** Roxi's rim at rest (gold); the world she presents tints it (AX-D069). */
  rimGold: THREE.Color;
};
let cache: Built | null = null;

/** Build the room once and keep it: a second visit reuses the same objects. */
export function buildRoom(ids: readonly string[], accents: readonly string[], gold: string, roxiTexture: THREE.Texture): Built {
  if (cache) {
    cache.roxi.setTexture(roxiTexture);
    return cache;
  }
  const root = new THREE.Group();
  const sky = new THREE.HemisphereLight('#fff1d6', '#2a1f14', SKY_INTENSITY);
  root.add(sky);
  const keyBase = new THREE.Color('#ffe2b0');
  const key = new THREE.DirectionalLight(keyBase.clone(), KEY_INTENSITY);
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
  const roxi = makePuppetAvatar(roxiTexture, gold);
  root.add(roxi.object);
  const atmos = makeAtmosphere(gold);
  root.add(atmos.motes, atmos.burst);
  // The light a held world casts on her hand and its neighbours while she presents it.
  const palm = new THREE.PointLight(gold, 0, 3.2, 1.6);
  root.add(palm);
  cache = { root, vitrines, roxi, atmos, key, palm, accents: accents.map((a) => new THREE.Color(a)), keyBase, sky, rimGold: new THREE.Color(gold) };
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
  /** The quality tier's effects (world/governor.ts), and the drawing buffer's pixel ratio. */
  tier: TierSpec;
  dpr: number;
  /** When the last reconstruction burst started (room clock), or a large negative. */
  burstAt: number;
  /** When the room last read the clock for day and night (room seconds), and the clock it reads (local hour). */
  dayAt: number;
  clock: () => number;
  /** Real activity counts last seen per world, and the latest flash of light (news or a firework) (AX-D069). */
  lastActivity: number[] | null;
  flashAt: number;
  flashPortal: number;
  flashColor: THREE.Color;
  fireworks: boolean;
  /** Look inside (AX-D069): how far the camera has glided into a world (0..1), and which one. */
  insideK: number;
  insidePortal: number;
};

export function makeRoom(built: Built, camera: THREE.PerspectiveCamera, onPhase: Room['onPhase']): Room {
  return {
    built, camera, w: 1, h: 1, c: choreo(), body: null, baseScale: 1,
    recoil: built.vitrines.map(() => ({ off: new THREE.Vector3(), vel: new THREE.Vector3(), delay: -1, impulse: new THREE.Vector3() })),
    lastT: 0, still: false, onPhase, focusIdx: -1, focusAt: 0, tier: TIERS.mid, dpr: TIERS.mid.dpr, burstAt: -100, dayAt: -1e9, clock: hourNow, lastActivity: null, flashAt: -100, flashPortal: -1, flashColor: new THREE.Color(), fireworks: false, insideK: 0, insidePortal: -1,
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
  const { vitrines, roxi } = r.built;
  const t = snap.t;
  // The camera leans with the phone (chapter 09: depth through movement), and pushes gently toward a
  // world while it reconstructs (Ascension 02: cinematic transitions).
  r.camera.position.set(snap.tilt.x * ROOM.tilt.x, -snap.tilt.y * ROOM.tilt.y, 0);
  const pushing = r.c.phase === 'reconstruct' ? progressOf(r.c, t, PHOTO_ROXI) : 0;
  const push = pushing * pushing * (3 - 2 * pushing);
  if (push > 0) r.camera.position.lerp(vitrines[r.c.portal].root.position, CAMERA_PUSH * push);
  // Look inside (AX-D069): the camera glides in front of the chosen world, a little above it, and
  // looks down into it; it glides back when the member taps outside.
  const wantIn = snap.inside !== undefined && snap.inside >= 0 && r.c.phase === 'idle' && vitrines[snap.inside]?.root.visible ? 1 : 0;
  if (wantIn) r.insidePortal = snap.inside as number;
  r.insideK += (wantIn - r.insideK) * Math.min(1, dt * INSIDE.ease);
  lookAt.set(0, 0, -ROOM.roxiDepth);
  if (r.insideK > INSIDE.rest && r.insidePortal >= 0) {
    const v = vitrines[r.insidePortal];
    const s = v.root.scale.x;
    insideCenter.copy(v.root.position);
    insideCenter.y += s * (CASE.plinth + CASE.h * INSIDE.aim);
    insideEye.copy(insideCenter).add(insideOff.set(0, s * INSIDE.up, s * INSIDE.back));
    const k = r.insideK * r.insideK * (3 - 2 * r.insideK);
    r.camera.position.lerp(insideEye, k);
    lookAt.lerp(insideCenter, k);
  }
  r.camera.lookAt(lookAt);
  const fov = ROOM.fov - CAMERA_ZOOM_DEG * push;
  if (Math.abs(r.camera.fov - fov) > 1e-3) {
    r.camera.fov = fov;
    r.camera.updateProjectionMatrix();
  }
  // Roxi, in the same space as the districts.
  const R = snap.roxi;
  // Her breathing and body language come from her body (the bent photograph today), not from scaling a picture.
  const hWorld = R.h * unitsPerPx(r, ROOM.roxiDepth) * R.s;
  screenToRoom(r, R.x + R.dx * r.w, R.floorY, ROOM.roxiDepth, tmp);
  roxi.place(tmp, hWorld, R.a, Math.min(1, snap.entry * 1.3));
  roxi.drive({ t, dt, act: snap.act ?? 'idle', mind: snap.mind ?? CALM_MIND, still: r.still });
  // The world she presents lights the edges of her photograph in its colour; her pixels never change.
  const lit = snap.mode === 0 && snap.focus >= 0 ? snap.focus : -1;
  rimTarget.copy(r.built.rimGold);
  if (lit >= 0) rimTarget.lerp(r.built.accents[lit], RIM_TINT).multiplyScalar(RIM_BOOST);
  (roxi.material.uniforms.uRim.value as THREE.Color).lerp(rimTarget, Math.min(1, dt * RIM_EASE));

  // The choreography, if a district is being chosen.
  const entered = r.c.phase === 'idle' ? [] : advance(r.c, t, PHOTO_ROXI);
  entered.forEach((p) => r.onPhase(p, r.c.portal));
  if (entered.includes('reconstruct')) r.burstAt = t;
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
  ascend(r, snap, t, dt);
  r.lastT = t;
}

/** The camera's push toward a reconstructing world (share of the way) and its narrowing (degrees). */
const CAMERA_PUSH = 0.14;
const CAMERA_ZOOM_DEG = 3.5;
/** How quickly the key light takes the focused civilization's colour, and how much of it. */
const KEY_EASE = 2.5;
const KEY_TINT = 0.32;
/** Her palm's light while she holds or presents a world. */
const PALM_INTENSITY = 2.2;
const PALM_EASE = 5;
/** The key and sky lights at midday strength; day and night scales them (world/daylight.ts). */
const KEY_INTENSITY = 2.6;
const SKY_INTENSITY = 1.7;
/** How often the room reads the clock (seconds); the light changes over hours, not frames. */
const DAY_EVERY_S = 30;
const tint = new THREE.Color();
const rimTarget = new THREE.Color();
/** Look inside: how fast the camera glides, where it ends (case radii above and in front), what it aims at (share of the glass height). */
const INSIDE = { ease: 2.6, rest: 0.001, up: 3.2, back: 7.5, aim: 0.35 } as const;
const lookAt = new THREE.Vector3();
const insideCenter = new THREE.Vector3();
const insideEye = new THREE.Vector3();
const insideOff = new THREE.Vector3();
/** More worlds than this rising in one frame is a refresh of the day's counts, not news. */
const NEWS_AT_ONCE = 2;
/** Fireworks: one every so often, over the worlds in turn, in festive colours. */
const FIREWORK_EVERY_S = 1.4;
const FIREWORK_SEED = 7.31;
const FESTIVE = ['#ff4a5a', '#ffd27a', '#7ac943', '#5ab8e8'].map((c) => new THREE.Color(c));

function flash(r: Room, portal: number, color: THREE.Color, t: number): void {
  r.flashPortal = portal;
  r.flashAt = t;
  r.flashColor.copy(color);
}
/** How much of the presented world's colour reaches her rim, how much brighter it gets, and how fast. */
const RIM_TINT = 0.65;
const RIM_BOOST = 1.5;
const RIM_EASE = 3;

/**
 * Operation Maximum Ascension (02): the air and light of the room, on top of the worlds.
 * Motes drift (fewer on a slower tier), the key light answers the focused civilization's
 * colour, her palm glows while she holds one, and a reconstruction releases a burst of light
 * from its glass. (The light shaft of 0.10.0 was removed: on the phone it read as a solid wedge.)
 */
function ascend(r: Room, snap: Snap, t: number, dt: number): void {
  const { atmos, key, palm, accents, keyBase, vitrines } = r.built;
  // Motes: their whole motion is in the shader; reduced motion freezes them.
  setMoteCount(atmos, r.tier.motes);
  atmos.moteMat.uniforms.uTime.value = r.still ? 0 : t;
  atmos.moteMat.uniforms.uSize.value = MOTE_PX * r.dpr * (r.h / MOTE_REF_H);
  atmos.motes.visible = snap.entry > 0.2;
  // Day and night (AX-D068): the key and sky lights follow the clock; windows and lamps glow at night.
  if (t - r.dayAt > DAY_EVERY_S || t < r.dayAt) {
    r.dayAt = t;
    const day = dayLight(r.clock());
    r.built.keyBase.setRGB(day.key[0], day.key[1], day.key[2]);
    key.intensity = KEY_INTENSITY * day.keyMul;
    r.built.sky.intensity = SKY_INTENSITY * day.skyMul;
    GLOW.color.setScalar(day.glow);
    r.fireworks = seasonAt(new Date()).fireworks;
  }
  // The key light takes a little of the focused civilization's colour.
  const focus = snap.mode === 0 && snap.focus >= 0 ? snap.focus : -1;
  tint.copy(keyBase);
  if (focus >= 0) tint.lerp(accents[focus], KEY_TINT);
  key.color.lerp(tint, Math.min(1, dt * KEY_EASE));
  // Roxi takes the key light's colour (normalised, so it tints and never darkens her), AX-D072.
  const grade = r.built.roxi.material.uniforms.uGrade.value as THREE.Color;
  grade.copy(key.color).multiplyScalar(1 / Math.max(key.color.r, key.color.g, key.color.b, 1e-3));
  // Her palm glows while she holds or presents a world.
  const holding = r.c.phase !== 'idle' && r.c.phase !== 'done' && r.c.phase !== 'returning';
  palm.intensity += ((holding ? PALM_INTENSITY : 0) - palm.intensity) * Math.min(1, dt * PALM_EASE);
  if (holding && r.c.portal >= 0) {
    palm.position.copy(vitrines[r.c.portal].root.position);
    palm.color.copy(accents[r.c.portal]).lerp(keyBase, 0.3);
  }
  // Real news (AX-D069): a world whose real activity count just rose hops and releases its light.
  // Several rising at once is a refresh of the day's counts, not news, and stays quiet.
  const act = snap.activity ?? [];
  const last = r.lastActivity;
  const rose = last ? act.map((n, i) => n > (last[i] ?? 0) && vitrines[i]?.root.visible) : [];
  if (last && rose.filter(Boolean).length <= NEWS_AT_ONCE) {
    rose.forEach((up, i) => {
      if (!up) return;
      poke(vitrines[i]);
      flash(r, i, accents[i], t);
    });
  }
  r.lastActivity = act.slice();
  // New Year: fireworks rise over the worlds in turn.
  if (r.fireworks && !r.still && t - r.flashAt > FIREWORK_EVERY_S) {
    const start = Math.floor(t * FIREWORK_SEED) % vitrines.length;
    const pick = Array.from({ length: vitrines.length }, (_, j) => (start + j) % vitrines.length).find((j) => vitrines[j].root.visible);
    if (pick !== undefined) flash(r, pick, FESTIVE[Math.floor(t) % FESTIVE.length], t);
  }
  // One burst of light at a time: a reconstruction first, else the latest flash.
  const recon = r.still ? 0 : burstProgress(t - r.burstAt);
  const flashed = r.still ? 0 : burstProgress(t - r.flashAt);
  const portal = recon > 0 && r.c.portal >= 0 ? r.c.portal : flashed > 0 ? r.flashPortal : -1;
  const progress = portal === r.c.portal && recon > 0 ? recon : flashed;
  atmos.burst.visible = portal >= 0 && progress > 0;
  if (atmos.burst.visible) {
    const v = vitrines[portal];
    (atmos.burstMat.uniforms.uCenter.value as THREE.Vector3).copy(v.root.position).add(tmp.set(0, v.root.scale.x * (CASE.plinth + CASE.h * 0.5), 0));
    atmos.burstMat.uniforms.uProgress.value = progress;
    atmos.burstMat.uniforms.uScale.value = v.root.scale.x;
    atmos.burstMat.uniforms.uSize.value = BURST_PX * r.dpr * (r.h / MOTE_REF_H);
    const color = atmos.burstMat.uniforms.uColor.value as THREE.Color;
    if (portal === r.c.portal && recon > 0) color.copy(accents[portal]).lerp(keyBase, 0.4);
    else color.copy(r.flashColor);
  }
}

/** Mote and burst point sizes in pixels at a reference screen height of MOTE_REF_H points. */
const MOTE_PX = 26;
const BURST_PX = 40;
const MOTE_REF_H = 800;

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
