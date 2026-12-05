/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: angles, seconds, sizes */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AVATAR, HOME_AVATAR, ROXI_PHOTO, avatarFor, clipFor, gazeAngles, validateManifest, type AvatarManifest } from './manifest.ts';
import { makeSkeletalAvatar } from './skeletal.ts';
import { makePuppetAvatar } from './puppet.ts';
import type { Mind } from '../../nexus/roxiPuppet.ts';

const DEG = Math.PI / 180;
const near = (a: number, b: number, eps = 1e-4): boolean => Math.abs(a - b) < eps;

const TEST_BODY: AvatarManifest = {
  id: 'test-mannequin',
  kind: 'gltf-skeletal',
  identity: 'interim',
  asset: 'test-mannequin.glb',
  height: 1.7,
  clips: { idle: 'Idle', speaking: 'Talk', examining: 'Look' },
  bones: { head: 'Head' },
};

const CALM: Mind = { look: 0, nodAt: -100, engage: 0 };

/** A three-bone body built in code: hips, spine, head, skinned to a box, with three clips. */
function mannequin(): { scene: THREE.Object3D; animations: THREE.AnimationClip[] } {
  const hips = new THREE.Bone();
  hips.name = 'Hips';
  const spine = new THREE.Bone();
  spine.name = 'Spine';
  spine.position.y = 0.6;
  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.y = 0.6;
  hips.add(spine);
  spine.add(head);
  const geo = new THREE.BoxGeometry(0.4, 1.7, 0.3, 1, 3, 1).translate(0, 0.85, 0);
  const count = geo.getAttribute('position').count;
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(count * 4).fill(0), 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [1, 0, 0, 0]).flat(), 4));
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial());
  mesh.add(hips);
  mesh.bind(new THREE.Skeleton([hips, spine, head]));
  const scene = new THREE.Group();
  scene.add(mesh);
  const sway = (name: string, bone: string, deg: number): THREE.AnimationClip => {
    const q0 = new THREE.Quaternion();
    const q1 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), deg * DEG);
    return new THREE.AnimationClip(name, 2, [
      new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, [0, 1, 2], [...q0.toArray(), ...q1.toArray(), ...q0.toArray()]),
    ]);
  };
  return { scene, animations: [sway('Idle', 'Spine', 3), sway('Talk', 'Spine', 8), sway('Look', 'Spine', 5)] };
}

test('her photograph is the home avatar and needs nothing else', () => {
  assert.equal(HOME_AVATAR, ROXI_PHOTO.id);
  assert.deepEqual(validateManifest(ROXI_PHOTO), []);
});

test('a 3D body must bring an idle clip, a head bone and its height', () => {
  const bare: AvatarManifest = { id: 'x', kind: 'gltf-skeletal', identity: 'interim', asset: 'x.glb' };
  assert.equal(validateManifest(bare).length, 3);
  assert.deepEqual(validateManifest(TEST_BODY), []);
});

test('identity lock: a 3D body is definitive only with the owner approval date', () => {
  assert.ok(validateManifest({ ...TEST_BODY, identity: 'definitive' }).some((p) => p.includes('approval')));
  assert.deepEqual(validateManifest({ ...TEST_BODY, identity: 'definitive', approvedOn: '2027-01-15' }), []);
});

test('identity lock: the home never shows an interim body; a preview may', () => {
  const registry = { [ROXI_PHOTO.id]: ROXI_PHOTO, [TEST_BODY.id]: TEST_BODY };
  assert.equal(avatarFor('home', TEST_BODY.id, registry).id, ROXI_PHOTO.id);
  assert.equal(avatarFor('preview', TEST_BODY.id, registry).id, TEST_BODY.id);
  assert.equal(avatarFor('home', 'nobody', registry).id, ROXI_PHOTO.id);
  const approved = { ...TEST_BODY, identity: 'definitive' as const, approvedOn: '2027-01-15' };
  assert.equal(avatarFor('home', approved.id, { ...registry, [approved.id]: approved }).id, approved.id);
  const broken = { ...TEST_BODY, clips: {} };
  assert.equal(avatarFor('preview', broken.id, { [broken.id]: broken }).id, ROXI_PHOTO.id);
});

test('an act without a clip falls back to the nearest calmer one', () => {
  assert.equal(clipFor(TEST_BODY, 'speaking'), 'Talk');
  assert.equal(clipFor(TEST_BODY, 'thinking'), 'Idle');
  assert.equal(clipFor(TEST_BODY, 'attending'), 'Idle');
  assert.equal(clipFor(ROXI_PHOTO, 'idle'), null);
});

test('gaze: the head leads, the body follows, the head settles', () => {
  const leading = gazeAngles({ ...CALM, look: 1, body: 0 }, 0);
  assert.equal(leading.bodyYaw, 0);
  assert.ok(near(leading.headYaw, (AVATAR.bodyYawDeg + AVATAR.headYawDeg) * DEG));
  const settled = gazeAngles({ ...CALM, look: 1, body: 1 }, 0);
  assert.ok(near(settled.bodyYaw, AVATAR.bodyYawDeg * DEG));
  assert.ok(near(settled.headYaw, AVATAR.headYawDeg * DEG));
  assert.equal(gazeAngles(CALM, 0).headPitch, 0);
});

test('gaze: a nod lowers the head and comes back; examining holds it down', () => {
  const mid = gazeAngles({ ...CALM, nodAt: 1 }, 1 + AVATAR.nodS / 2);
  assert.ok(mid.headPitch > 0);
  assert.equal(gazeAngles({ ...CALM, nodAt: 1 }, 1 + AVATAR.nodS + 0.1).headPitch, 0);
  assert.ok(near(gazeAngles({ ...CALM, hold: 1 }, 0).headPitch, AVATAR.headPitchDeg * DEG));
});

test('the glTF body refuses a manifest it cannot honour', () => {
  assert.throws(() => makeSkeletalAvatar(ROXI_PHOTO, mannequin()));
  assert.throws(() => makeSkeletalAvatar({ ...TEST_BODY, bones: undefined }, mannequin()));
});

test('the glTF body plays the clip for her act and blends to the next', () => {
  const gltf = mannequin();
  const body = makeSkeletalAvatar(TEST_BODY, gltf);
  const [idle, talk] = gltf.animations.map((clip) => body.mixer.clipAction(clip));
  body.drive({ t: 0, dt: 1 / 60, act: 'idle', mind: CALM, still: false });
  assert.equal(body.playing(), 'idle');
  assert.ok(idle.isRunning());
  body.drive({ t: 0.1, dt: 1 / 60, act: 'speaking', mind: CALM, still: false });
  assert.ok(talk.isRunning());
  Array.from({ length: 60 }).forEach((_, i) => body.drive({ t: 0.2 + i / 60, dt: 1 / 60, act: 'speaking', mind: CALM, still: false }));
  assert.ok(near(talk.getEffectiveWeight(), 1, 1e-3));
  assert.ok(idle.getEffectiveWeight() < 1e-3);
});

test('the glTF body turns toward her attention, and the gaze never builds up frame after frame', () => {
  const gltf = mannequin();
  const body = makeSkeletalAvatar(TEST_BODY, gltf);
  const head = gltf.scene.getObjectByName('Head') as THREE.Bone;
  const mind: Mind = { ...CALM, look: 1, body: 1 };
  body.drive({ t: 0, dt: 1 / 60, act: 'idle', mind, still: true });
  const first = head.quaternion.clone();
  body.drive({ t: 0, dt: 1 / 60, act: 'idle', mind, still: true });
  assert.ok(head.quaternion.angleTo(first) < 1e-6);
  assert.ok(near(new THREE.Euler().setFromQuaternion(head.quaternion).y, AVATAR.headYawDeg * DEG));
  assert.ok(near(body.object.children[0].rotation.y, AVATAR.bodyYawDeg * DEG));
});

test('the glTF body stands where the room puts her, at the room height, and fades', () => {
  const body = makeSkeletalAvatar(TEST_BODY, mannequin());
  body.place(new THREE.Vector3(0.2, -1, -4), 3.4, 0.5, 1);
  assert.deepEqual(body.object.position.toArray(), [0.2, -1, -4]);
  assert.ok(near(body.object.scale.y, 2));
  body.place(new THREE.Vector3(), 1, 0, 1);
  assert.equal(body.object.visible, false);
});

test('her photograph stands on its feet and bends with her mind', () => {
  const tex = new THREE.Texture();
  const photo = makePuppetAvatar(tex, '#d4af37');
  photo.place(new THREE.Vector3(0, -1, -3), 2, 1, 1);
  assert.ok(near(photo.object.position.y, 0));
  const pos = (photo.object as THREE.Mesh).geometry.getAttribute('position').array as Float32Array;
  photo.drive({ t: 0, dt: 0, act: 'idle', mind: CALM, still: true });
  const calm = Float32Array.from(pos);
  photo.drive({ t: 0, dt: 0, act: 'idle', mind: { look: 1, nodAt: -100, engage: 1, body: 1 }, still: false });
  assert.ok(pos.some((v, k) => Math.abs(v - calm[k]) > 1e-4));
  photo.place(new THREE.Vector3(), 1, 0.01, 1);
  assert.equal(photo.object.visible, false);
});
