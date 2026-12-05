/* eslint-disable ts-patterns/no-magic-numbers -- the AVATAR table names every limit; degrees are written once and converted */
/**
 * Roxi's body is an interchangeable asset (Operation Maximum Ascension, 03):
 * the room and her behaviour talk to an avatar through one small interface
 * (roxi/avatar/adapter.ts), and which avatar answers is data, not code.
 *
 * - Today she is her definitive photograph on a bending mesh (photo-puppet).
 * - Tomorrow a rigged 3D Roxi made in MetaHuman, Blender or Unreal and
 *   exported as glTF (gltf-skeletal) is one more entry here: its file, its
 *   clip names for each of her acts, the bones for her gaze and the axes of
 *   that rig. The room, her behaviour and Roxi Core do not change.
 * - Identity lock: the home only ever shows an avatar marked definitive, and a
 *   3D avatar can only be marked definitive with the owner's approval date.
 *   Interim and test bodies are for previews; they never replace her.
 *
 * Pure, so it is tested under node.
 */
import type { Act } from '../behavior.ts';
import type { Mind } from '../../nexus/roxiPuppet.ts';

export type AvatarKind = 'photo-puppet' | 'gltf-skeletal';
export type Identity = 'definitive' | 'interim';
export type Axis = 'x' | 'y' | 'z';

export type AvatarManifest = {
  id: string;
  kind: AvatarKind;
  identity: Identity;
  /** The day the owner approved this body as Roxi (YYYY-MM-DD). Required for a definitive 3D avatar. */
  approvedOn?: string;
  /** Where the body comes from: a bundled asset name or an https URL. */
  asset: string;
  /** Height of the model in its own units, feet to crown (glTF: metres). */
  height?: number;
  /** The animation clip that plays for each of her acts; missing acts fall back (clipFor). */
  clips?: Partial<Record<Act, string>>;
  /** Bone names in the rig. The head turns for her gaze; the body for where she faces. */
  bones?: { head: string; neck?: string };
  /** How this rig's head bone turns: which local axis is yaw (left/right) and which is pitch (down), and their signs. */
  axes?: { yaw: Axis; pitch: Axis; yawSign: 1 | -1; pitchSign: 1 | -1 };
};

export const AVATAR = {
  /** Seconds a clip takes to blend into the next act's clip. */
  crossfadeS: 0.35,
  /** Furthest her head turns from her body, and lowers, in degrees. */
  headYawDeg: 28,
  headPitchDeg: 22,
  /** Furthest her whole body turns toward a world, in degrees. */
  bodyYawDeg: 18,
  /** How far a nod lowers her head, as a share of headPitchDeg, and how long it lasts (s). */
  nodShare: 0.45,
  nodS: 0.9,
  /** Hard limits a manifest may not exceed, so no asset can twist her neck. */
  maxYawDeg: 60,
  maxPitchDeg: 45,
} as const;

const DEG = Math.PI / 180;

/** Her definitive body today: the photograph on the bending mesh (nexus/roxiPuppet.ts). */
export const ROXI_PHOTO: AvatarManifest = {
  id: 'roxi-photo-v1',
  kind: 'photo-puppet',
  identity: 'definitive',
  asset: 'roxi-definitive.png',
};

/**
 * Every body the app knows. A future rigged Roxi is added here with
 * identity 'interim' for previews, and becomes 'definitive' only with the
 * owner's approval date.
 */
export const AVATARS: Readonly<Record<string, AvatarManifest>> = {
  [ROXI_PHOTO.id]: ROXI_PHOTO,
};

export const HOME_AVATAR = ROXI_PHOTO.id;

/** What is wrong with a manifest; empty when it can be used. */
export function validateManifest(m: AvatarManifest): string[] {
  const problems: string[] = [];
  if (!m.id.trim()) problems.push('id is empty');
  if (!m.asset.trim()) problems.push('asset is empty');
  if (m.kind === 'gltf-skeletal') {
    if (!m.clips?.idle) problems.push('a 3D avatar needs an idle clip');
    if (!m.bones?.head) problems.push('a 3D avatar needs a head bone for her gaze');
    if (!(m.height && m.height > 0)) problems.push('a 3D avatar needs its height');
    if (m.identity === 'definitive' && !m.approvedOn) problems.push('a definitive 3D avatar needs the owner approval date');
  }
  return problems;
}

/**
 * The avatar for a place. The home shows only a valid definitive avatar,
 * otherwise her photograph; a preview may show any valid one.
 */
export function avatarFor(place: 'home' | 'preview', wanted?: string, registry: Readonly<Record<string, AvatarManifest>> = AVATARS): AvatarManifest {
  const m = wanted ? registry[wanted] : undefined;
  if (!m || validateManifest(m).length) return ROXI_PHOTO;
  if (place === 'home' && m.identity !== 'definitive') return ROXI_PHOTO;
  return m;
}

/** When an act has no clip of its own, the nearest act that does, calmest last. */
const FALLBACK: Readonly<Record<Act, readonly Act[]>> = {
  idle: [],
  attending: ['idle'],
  anticipating: ['attending', 'idle'],
  examining: ['attending', 'idle'],
  acknowledging: ['attending', 'idle'],
  listening: ['attending', 'idle'],
  thinking: ['listening', 'attending', 'idle'],
  speaking: ['listening', 'attending', 'idle'],
};

/** The clip to play for an act, or null when the avatar has no clips. */
export function clipFor(m: AvatarManifest, act: Act): string | null {
  const clips = m.clips ?? {};
  const found = [act, ...FALLBACK[act]].find((a) => clips[a]);
  return found ? (clips[found] ?? null) : null;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/**
 * Where her head and body turn for a state of mind (radians): her gaze aims
 * at `look`, her body turns part of the way as `body` catches up, her head
 * makes up the rest (so it leads, then settles), and it
 * lowers for a nod or while she examines a world. Same signals as the
 * photograph (nexus/roxiPuppet.ts poseAt), so both bodies mean the same thing.
 */
export function gazeAngles(mind: Mind, t: number): { bodyYaw: number; headYaw: number; headPitch: number } {
  const body = mind.body ?? mind.look;
  const since = t - mind.nodAt;
  const nod = since >= 0 && since < AVATAR.nodS ? Math.sin((since / AVATAR.nodS) * Math.PI) * AVATAR.nodShare : 0;
  const down = Math.max(nod, mind.hold ?? 0);
  return {
    bodyYaw: clamp(body, -1, 1) * AVATAR.bodyYawDeg * DEG,
    headYaw: clamp(clamp(mind.look, -1, 1) * (AVATAR.bodyYawDeg + AVATAR.headYawDeg) - clamp(body, -1, 1) * AVATAR.bodyYawDeg, -AVATAR.maxYawDeg, AVATAR.maxYawDeg) * DEG,
    headPitch: clamp(down * AVATAR.headPitchDeg, 0, AVATAR.maxPitchDeg) * DEG,
  };
}
