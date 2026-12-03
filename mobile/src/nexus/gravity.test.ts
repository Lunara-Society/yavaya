/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: a 390 x 844 phone and its safe areas */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BODY, M, MAT, PHYS, frontOf, makeWorld, phaseFor, pickAt, poseOf, separate, slotOf, snapPhase, spring, stageOf, step } from './gravity.ts';
import { PORTALS } from './portals.ts';

const N = PORTALS.length;
const st = stageOf(390, 844, 100, 110);
const FRAME = 1 / 60;
const run = (seconds: number, w = makeWorld(N, st)) => {
  const focused = Array.from({ length: seconds * 60 }, () => step(w, N, st, FRAME, false)).reduce((last, r) => (r >= 0 ? r : last), -1);
  return { w, focused };
};

test('sixteen portals: fifteen districts and Espacio Violeta, unique ids', () => {
  assert.equal(N, 16);
  assert.equal(new Set(PORTALS.map((p) => p.id)).size, N);
});

test('a snapped phase puts exactly one portal in front of Roxi', () => {
  [0, 0.13, 0.5, 0.97, 3.4, -1.2].forEach((raw) => {
    const ph = snapPhase(N, raw);
    const f = frontOf(N, ph);
    assert.ok(Math.abs(slotOf(f, N, ph) - 0.5) < 1e-9);
    assert.ok(Math.abs(ph - raw) <= 0.5 / N + 1e-9);
  });
});

test('phaseFor brings any portal to the front by the shortest way', () => {
  PORTALS.forEach((_, i) => {
    const ph = phaseFor(i, N, 0.3);
    assert.equal(frontOf(N, ph), i);
    assert.ok(Math.abs(ph - 0.3) <= 0.5 + 1e-9);
  });
});

test('the spring is critically damped: no overshoot', () => {
  const [x] = Array.from({ length: 240 }).reduce<[number, number]>(([x0, v0]) => {
    const next = spring(x0, v0, 100, PHYS.omega, FRAME);
    assert.ok(next[0] <= 100.0001, `overshoot to ${next[0]}`);
    return next;
  }, [0, 0]);
  assert.ok(Math.abs(x - 100) < 0.5);
});

test('every mode keeps every portal on the screen', () => {
  const pose = [0, 0, 0, 0, 0, 0];
  [0, 1, 2].forEach((mode) => PORTALS.forEach((_, i) => {
    poseOf(mode, i, N, 0.5, 3, 0, 1, st, pose);
    assert.ok(pose[0] > 0 && pose[0] < st.w, `mode ${mode} portal ${i} x ${pose[0]}`);
    assert.ok(pose[1] > 0 && pose[1] < st.h, `mode ${mode} portal ${i} y ${pose[1]}`);
  }));
});

test('Directo is a fixed grid: four columns, nobody overlaps', () => {
  const pose = [0, 0, 0, 0, 0, 0];
  const xs = PORTALS.map((_, i) => { poseOf(2, i, N, 0, -1, 0, 0, st, pose); return [pose[0], pose[1]]; });
  xs.forEach(([x1, y1], a) => xs.forEach(([x2, y2], b) => {
    if (a < b) assert.ok(Math.hypot(x1 - x2, y1 - y2) >= st.cellW * 0.8);
  }));
});

test('separation never brings two plates closer', () => {
  const poses = [100, 300, 0, 1, 1, 0, 110, 305, 0, 1, 1, 0];
  const before = Math.hypot(poses[6] - poses[0], poses[7] - poses[1]);
  separate(poses, 2, st.unit, -1);
  assert.ok(Math.hypot(poses[6] - poses[0], poses[7] - poses[1]) > before);
});

test('the world wakes: plates materialize and one portal comes into focus', () => {
  const { w, focused } = run(3);
  assert.ok(focused >= 0 && focused < N);
  assert.equal(w.focus, focused);
  assert.ok(w.mats[focused * MAT + M.active] > 0.9);
  assert.ok(w.mats[focused * MAT + M.pointy] > 0.9);
  PORTALS.forEach((_, i) => assert.ok(w.mats[i * MAT + M.materialize] > 0.99, `portal ${i} not built`));
});

test('a swipe coasts, slows and settles on a portal in front', () => {
  const { w } = run(2);
  w.phaseVel = 1.2;
  w.lastTouch = w.t;
  const { w: after, focused } = run(4, w);
  assert.ok(focused >= 0);
  assert.ok(Math.abs(slotOf(after.focus, N, after.phase) - 0.5) < 0.01);
  assert.ok(Math.abs(after.phaseVel) < 0.02);
  const b = after.focus * BODY;
  assert.ok(Math.abs(after.bodies[b] - st.focusX) < 8, 'the focused plate floats in front of her');
});

test('a finger finds the plate under it, the front one where two overlap, and nothing in empty space', () => {
  const { w } = run(3);
  const f = w.focus;
  const fb = f * BODY;
  assert.equal(pickAt(w, N, w.bodies[fb], w.bodies[fb + 1], st.unit), f);
  assert.equal(pickAt(w, N, 2, 2, st.unit), -1);
  PORTALS.forEach((_, i) => {
    const b = i * BODY;
    if (w.bodies[b + 4] > 0.5 && i !== f) {
      const got = pickAt(w, N, w.bodies[b], w.bodies[b + 1], st.unit);
      assert.ok(got === i || w.bodies[got * BODY + 2] >= w.bodies[b + 2], `portal ${i} hidden behind ${got}`);
    }
  });
});
