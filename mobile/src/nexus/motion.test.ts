/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: positions in metres and seconds of simulated time */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIBRARY, body3, drive, targetOf, type Behaviour, type Body3, type V3 } from './motion.ts';

const DT = 1 / 60;
const run = (b: Body3, beh: Behaviour, seconds: number, t0 = 0) => {
  Array.from({ length: Math.round(seconds / DT) }).forEach((_, k) => drive(b, beh, t0 + k * DT, DT));
  return b;
};
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const SAMPLES: Record<(typeof LIBRARY)[number], Behaviour> = {
  materialize: { kind: 'materialize' },
  float: { kind: 'float' },
  approach: { kind: 'approach', to: [0, 1, 1], stop: 0.1 },
  retreat: { kind: 'retreat', from: [0, 0, 1] },
  rotate: { kind: 'rotate', rate: 1 },
  tilt: { kind: 'tilt', pitch: 0.3 },
  orbit: { kind: 'orbit', center: [0, 1, 0], radius: 1, rate: 0.5 },
  enlarge: { kind: 'enlarge' },
  shrink: { kind: 'shrink' },
  follow: { kind: 'follow', target: [0.5, 0.5, 0] },
  align: { kind: 'align', origin: [-1, 1, 0], index: 3, spacing: 0.3 },
  separate: { kind: 'separate', others: [[0.05, 1, 0]], radius: 0.4 },
  combine: { kind: 'combine', center: [0, 1, 0], index: 2, count: 4 },
  transfer: { kind: 'transfer', from: [-0.4, 0.9, 0.3], to: [0.4, 0.9, 0.3], progress: 0.5 },
  expand: { kind: 'expand', front: [0, 1, 2] },
  return: { kind: 'return' },
  dissolve: { kind: 'dissolve' },
};

test('the library has every movement the directive names, each with a rule', () => {
  assert.equal(LIBRARY.length, 17);
  LIBRARY.forEach((k) => {
    const t = targetOf(body3([0, 1, 0]), SAMPLES[k], 1);
    assert.ok(t.p.every(Number.isFinite) && Number.isFinite(t.s) && t.a >= 0 && t.a <= 1, k);
  });
});

test('every movement settles where it aims, without blowing up', () => {
  LIBRARY.filter((k) => !['float', 'rotate', 'orbit'].includes(k)).forEach((k) => {
    const b = run(body3([0, 1, 0], 1, 1), SAMPLES[k], 4);
    const want = targetOf(b, SAMPLES[k], 4);
    assert.ok(dist(b.p, want.p) < 0.01, `${k} position`);
    assert.ok(Math.abs(b.s - want.s) < 0.02 || k === 'dissolve', `${k} scale`);
  });
});

test('materialize brings a body from nothing to full; dissolve takes it away', () => {
  const b = run(body3([0, 1, 0], 0.4, 0), { kind: 'materialize' }, 3);
  assert.ok(b.a > 0.99 && Math.abs(b.s - 1) < 0.01);
  run(b, { kind: 'dissolve' }, 3);
  assert.ok(b.a < 0.01);
});

test('approach stops short of the target by the distance asked', () => {
  const b = run(body3([0, 1, 0], 1, 1), { kind: 'approach', to: [0, 1, 2], stop: 0.5 }, 4);
  assert.ok(Math.abs(dist(b.p, [0, 1, 2]) - 0.5) < 0.01);
});

test('an interrupted movement keeps its speed: no jump, no stop', () => {
  const b = run(body3([0, 1, 0], 1, 1), { kind: 'approach', to: [2, 1, 0] }, 0.25);
  const before: V3 = [...b.v];
  const pos: V3 = [...b.p];
  drive(b, { kind: 'return' }, 0.25, DT);
  assert.ok(dist(b.p, pos) < Math.hypot(...before) * DT * 1.5, 'position is continuous');
  assert.ok(b.v[0] > 0, 'still moving the way it was going for a moment');
  assert.ok(b.v[0] < before[0], 'but slowing toward home');
});

test('critically damped: approach never overshoots', () => {
  const b = body3([0, 1, 0], 1, 1);
  const xs = Array.from({ length: 300 }).map((_, k) => {
    drive(b, { kind: 'approach', to: [1, 1, 0] }, k * DT, DT);
    return b.p[0];
  });
  assert.ok(Math.max(...xs) <= 1.0001);
});

test('a slow frame is split, so a stutter does not fling the body', () => {
  const b = body3([0, 1, 0], 1, 1);
  drive(b, { kind: 'approach', to: [1, 1, 0] }, 0, 0.5);
  assert.ok(b.p[0] > 0 && b.p[0] <= 1);
});

test('transfer between hands arcs above both hands at the midpoint', () => {
  const t = targetOf(body3([0, 0.9, 0.3]), SAMPLES.transfer, 0);
  assert.ok(t.p[1] > 0.9 && Math.abs(t.p[0]) < 1e-9);
});

test('separate pushes a body away from a crowd and leaves a lone one alone', () => {
  assert.ok(targetOf(body3([0, 1, 0]), SAMPLES.separate, 0).p[0] < 0);
  assert.deepEqual(targetOf(body3([3, 1, 0]), SAMPLES.separate, 0).p, [3, 1, 0]);
});
