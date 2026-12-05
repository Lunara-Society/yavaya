/* eslint-disable ts-patterns/no-param-reassign -- three.js bones, actions and transforms are updated in place every frame */
/**
 * A rigged glTF body for Roxi (MetaHuman, Blender or Unreal export), driven
 * by the same behaviour as her photograph:
 *
 * - each of her acts plays its clip from the manifest; a change of act
 *   blends the clips over AVATAR.crossfadeS, so she never pops;
 * - her gaze is added on top of whatever the clip does: the body turns toward
 *   a world, the head leads and lowers for a nod or while she examines;
 * - the rig's own axes come from the manifest, so a MetaHuman head and a
 *   Blender head both turn the right way without code changes.
 *
 * It takes an already parsed glTF (scene and clips), so it does not care how
 * the file reached the phone. Tested under node with a skeleton built in code
 * and in Chromium with a Blender-made test body (docs/aether/ASCENSION.md).
 */
import * as THREE from 'three';
import type { Act } from '../behavior.ts';
import type { AvatarAdapter, Drive } from './adapter.ts';
import { AVATAR, clipFor, gazeAngles, validateManifest, type AvatarManifest, type Axis } from './manifest.ts';

export type ParsedGltf = { scene: THREE.Object3D; animations: readonly THREE.AnimationClip[] };

const DEFAULT_AXES = { yaw: 'y', pitch: 'x', yawSign: 1, pitchSign: 1 } as const;
const UNIT: Readonly<Record<Axis, THREE.Vector3>> = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
};

export type SkeletalAvatar = AvatarAdapter & {
  /** The act whose clip is playing (or fading in). */
  readonly playing: () => Act | null;
  readonly mixer: THREE.AnimationMixer;
};

export function makeSkeletalAvatar(manifest: AvatarManifest, gltf: ParsedGltf): SkeletalAvatar {
  const problems = validateManifest(manifest);
  if (manifest.kind !== 'gltf-skeletal' || problems.length) {
    throw new Error(`avatar ${manifest.id}: ${problems.join('; ') || 'not a glTF avatar'}`);
  }
  const height = manifest.height ?? 1;
  const axes = manifest.axes ?? DEFAULT_AXES;
  // Her body turns inside `turn`; `object` is what the room moves and scales.
  const object = new THREE.Group();
  const turn = new THREE.Group();
  object.add(turn);
  turn.add(gltf.scene);
  object.name = `avatar:${manifest.id}`;
  const head = manifest.bones?.head ? gltf.scene.getObjectByName(manifest.bones.head) ?? null : null;
  const rest = head ? head.quaternion.clone() : new THREE.Quaternion();
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const actions = new Map<string, THREE.AnimationAction>();
  gltf.animations.forEach((clip) => actions.set(clip.name, mixer.clipAction(clip)));
  const materials: THREE.Material[] = [];
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // Skinned bodies move beyond their bind-pose bounds; never culled for a stale box.
    mesh.frustumCulled = false;
    (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => {
      m.transparent = true;
      materials.push(m);
    });
  });
  let act: Act | null = null;
  let current: THREE.AnimationAction | null = null;
  const yawQ = new THREE.Quaternion();
  const pitchQ = new THREE.Quaternion();

  const play = (next: Act): void => {
    const name = clipFor(manifest, next);
    const action = name ? actions.get(name) ?? null : null;
    act = next;
    if (!action || action === current) return;
    action.reset().setEffectiveWeight(1).play();
    if (current) current.crossFadeTo(action, AVATAR.crossfadeS, false);
    current = action;
  };

  return {
    manifest,
    object,
    mixer,
    playing: () => act,
    place(feet, h, opacity, materialize) {
      object.position.copy(feet);
      object.scale.setScalar(h / height);
      const alpha = opacity * Math.min(1, materialize);
      materials.forEach((m) => {
        m.opacity = alpha;
      });
      object.visible = alpha > 0;
    },
    drive(d: Drive) {
      if (d.act !== act) play(d.act);
      if (head) head.quaternion.copy(rest);
      mixer.update(d.still ? 0 : d.dt);
      const g = gazeAngles(d.mind, d.t);
      turn.rotation.y = g.bodyYaw;
      if (!head) return;
      yawQ.setFromAxisAngle(UNIT[axes.yaw], g.headYaw * axes.yawSign);
      pitchQ.setFromAxisAngle(UNIT[axes.pitch], g.headPitch * axes.pitchSign);
      head.quaternion.multiply(yawQ).multiply(pitchQ);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(gltf.scene);
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry.dispose();
      });
      materials.forEach((m) => m.dispose());
    },
  };
}
