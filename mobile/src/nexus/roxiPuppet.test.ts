/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: pixels of the photograph and seconds */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BODY_MAP, CALM_MIND, INDICES, PHOTO, REST, TEX, deform, poseAt } from './roxiPuppet.ts';

test('the mesh covers the whole photograph and every triangle uses real points', () => {
  assert.equal(TEX[0].x, 0);
  assert.equal(TEX[0].y, 0);
  assert.equal(TEX[TEX.length - 1].x, PHOTO.w);
  assert.ok(Math.abs(TEX[TEX.length - 1].y - PHOTO.h) < 1e-6);
  assert.equal(INDICES.length % 3, 0);
  assert.ok(INDICES.every((i) => i >= 0 && i < TEX.length));
});

test('at rest the photograph is untouched: every point stays where it is', () => {
  deform(REST).forEach((p, k) => {
    assert.ok(Math.abs(p.x - TEX[k].x) < 1e-9 && Math.abs(p.y - TEX[k].y) < 1e-9);
  });
});

test('whatever the pose, the feet stay planted', () => {
  const p = deform({ breath: 1, sway: 1, lean: 1, tilt: 1, turn: 1, nod: 1 });
  TEX.forEach((t, k) => {
    if (t.y >= BODY_MAP.feet - 1) assert.ok(Math.abs(p[k].x - t.x) < 0.5 && Math.abs(p[k].y - t.y) < 0.5, `point ${k}`);
  });
});

test('turning her head moves the head, not the legs', () => {
  const p = deform({ ...REST, tilt: 1, turn: 1 });
  const moved = (k: number) => Math.hypot(p[k].x - TEX[k].x, p[k].y - TEX[k].y);
  const headPoints = TEX.map((t, k) => (t.y < BODY_MAP.headFull ? moved(k) : 0));
  const legPoints = TEX.map((t, k) => (t.y > BODY_MAP.knee ? moved(k) : 0));
  assert.ok(Math.max(...headPoints) > 5, 'the head moves');
  assert.ok(Math.max(...legPoints) < 1e-9, 'the legs do not');
});

test('movements stay small: in her fullest attention no point travels more than 50 px of a 2048 px photograph', () => {
  const extremes = [0, 1.2, 2.4, 3.6, 4.8].map((t) => poseAt(t, { look: 1, nodAt: t - 0.45, engage: 1 }, false));
  extremes.forEach((pose) => deform(pose).forEach((q, k) => assert.ok(Math.hypot(q.x - TEX[k].x, q.y - TEX[k].y) < 50, `point ${k}`)));
});

test('she nods once after an acknowledgement, then stops', () => {
  const mind = { ...CALM_MIND, nodAt: 10 };
  assert.equal(poseAt(9.9, mind, false).nod, 0);
  assert.ok(poseAt(10.45, mind, false).nod > 0.9);
  assert.equal(poseAt(11.5, mind, false).nod, 0);
});

test('her attention follows the district: looking right turns and tilts her head right', () => {
  const p = poseAt(3, { look: 1, nodAt: -100, engage: 1 }, false);
  assert.ok(p.turn > 0.9 && p.tilt > 0.4 && p.lean > 0.5);
});

test('with reduced motion she only breathes, and gently', () => {
  const p = poseAt(1.1, { look: 1, nodAt: 1, engage: 1 }, true);
  assert.deepEqual({ ...p, breath: 0 }, { ...REST, breath: 0 });
  assert.ok(p.breath <= 0.5);
});
