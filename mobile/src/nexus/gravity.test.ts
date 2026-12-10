/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: a 390 x 844 phone and its safe areas */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { B, BODY, M, MAT, PHYS, ZONE, comeBack, frontNow, frontOf, keepClear, makeWorld, phaseFor, pickAt, poseOf, separate, slotOf, snapPhase, spring, stageOf, step, zonesOf } from './gravity.ts';
import { PORTALS } from './portals.ts';

const N = PORTALS.length;
const st = stageOf(390, 844, 100, 110);
const FRAME = 1 / 60;
const run = (seconds: number, w = makeWorld(N, st)) => {
  const focused = Array.from({ length: seconds * 60 }, () => step(w, N, st, FRAME, false)).reduce((last, r) => (r >= 0 ? r : last), -1);
  return { w, focused };
};

test("sixteen portals: the owner's fifteen civilizations and YavayaGo (AX-D077), unique ids", () => {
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

test('after a swipe the old portal never floats back to her hand before the new one arrives', () => {
  const { w } = run(3);
  const old = w.focus;
  assert.ok(old >= 0);
  w.dragging = 1;
  Array.from({ length: 9 }).forEach(() => {
    w.phase += 0.012;
    step(w, N, st, FRAME, false);
  });
  w.dragging = 0;
  w.phaseVel = 0.9;
  const near = (i: number) => Math.hypot(w.bodies[i * BODY] - st.focusX, w.bodies[i * BODY + 1] - st.focusY);
  // Once the focus has moved on, the old portal only travels away from her hand: it never turns back toward it.
  let farthest = 0;
  let worstReturn = 0;
  Array.from({ length: 180 }).forEach(() => {
    step(w, N, st, FRAME, false);
    if (w.focus === old) return;
    const d = near(old);
    farthest = Math.max(farthest, d);
    worstReturn = Math.max(worstReturn, farthest - d);
  });
  assert.notEqual(w.focus, old, 'the swipe lands on another portal');
  assert.ok(near(w.focus) < 8, 'the new portal is at her hand');
  assert.ok(near(old) > 60, `the old portal rests away from her hand (${near(old).toFixed(0)} px)`);
  assert.ok(worstReturn < 12, `the old portal turned back toward her hand by ${worstReturn.toFixed(0)} px`);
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

test('chapter 11: no portal in front of Roxi covers her face or hands, however the ring turns', () => {
  const { w } = run(2);
  const zones = st.clear;
  Array.from({ length: 24 }).forEach((_, k) => {
    w.phase = k / 24;
    w.phaseVel = 0.4;
    const { w: after } = run(1, w);
    PORTALS.forEach((_p, i) => {
      const o = i * 6;
      if (i === after.focus || after.poses[o + 2] < 0) return;
      Array.from({ length: zones.length / ZONE }).forEach((__, z) => {
        const q = z * ZONE;
        const inside = Math.abs(after.poses[o] - zones[q]) < zones[q + 2] && Math.abs(after.poses[o + 1] - zones[q + 1]) < zones[q + 3];
        assert.ok(!inside, `portal ${i} over zone ${z} at turn ${k}`);
      });
    });
  });
});

test('keepClear moves a plate out sideways, toward the side it is on', () => {
  const zones = zonesOf(200, 700, 500);
  const poses = [zones[0] - 2, zones[1], 0.5, 1, 1, 0];
  keepClear(poses, 1, st.unit, -1, zones);
  assert.ok(poses[0] < zones[0] - zones[2]);
});

test('emphasis: a receding place stands smaller than a front one, and the one in focus is always full size', () => {
  const w = makeWorld(N, st);
  w.entry = 1;
  w.scale = PORTALS.map((_, i) => (i % 2 ? 0.8 : 1));
  Array.from({ length: 240 }).forEach(() => step(w, N, st, 1 / 60, false));
  const focus = w.focus;
  const sizeOf = (i: number) => w.bodies[i * BODY + B.s];
  const plain = makeWorld(N, st);
  plain.entry = 1;
  Array.from({ length: 240 }).forEach(() => step(plain, N, st, 1 / 60, false));
  PORTALS.forEach((_, i) => {
    if (i === focus) return;
    const ratio = sizeOf(i) / plain.bodies[i * BODY + B.s];
    assert.ok(Math.abs(ratio - w.scale[i]) < 0.05, `portal ${i}: ${ratio.toFixed(3)}`);
  });
  assert.ok(Math.abs(sizeOf(focus) - plain.bodies[focus * BODY + B.s]) < 1e-6 || focus < 0);
});

test('AX-D070: while a swipe settles, the world rising to her hand already counts as the one in front', () => {
  const { w } = run(3);
  w.dragging = 1;
  step(w, N, st, FRAME, false);
  assert.equal(frontNow(w, N), -1, 'nothing is in front while a finger turns the loop');
  w.dragging = 0;
  w.phaseVel = 0.6;
  step(w, N, st, FRAME, false);
  assert.equal(frontNow(w, N), -1, 'nothing is in front while the loop coasts');
  const seen: number[] = [];
  Array.from({ length: 240 }).forEach(() => {
    step(w, N, st, FRAME, false);
    if (w.focus < 0) seen.push(frontNow(w, N));
  });
  const settling = seen.filter((f) => f >= 0);
  assert.ok(settling.length > 0, 'there is a moment when the loop settles but nothing is focused yet');
  assert.ok(w.focus >= 0, 'the loop has settled');
  settling.forEach((f) => assert.equal(f, w.focus, 'the world tapped while settling is the one that arrives'));
  assert.equal(frontNow(w, N), w.focus);
});

test('AX-D071: the kept home comes back whole after a world was opened', () => {
  const { w } = run(3);
  // A twin home that never opened a world: where the plates should stand.
  const { w: twin } = run(3);
  const i = w.focus;
  w.opening = i;
  w.openAt = w.t;
  Array.from({ length: 60 }).forEach(() => {
    step(w, N, st, FRAME, false);
    step(twin, N, st, FRAME, false);
  });
  assert.ok(w.mats[i * MAT + M.open] > 0.9, 'the world was opening');
  comeBack(w, N, st);
  assert.equal(w.opening, -1);
  assert.equal(w.focus, i, 'the same world is still the one in front');
  Array.from({ length: N }).forEach((_, k) => assert.equal(w.mats[k * MAT + M.open], 0));
  const apart = () => Math.max(...Array.from({ length: N }).map((_, k) => Math.hypot(w.bodies[k * BODY + B.x] - twin.bodies[k * BODY + B.x], w.bodies[k * BODY + B.y] - twin.bodies[k * BODY + B.y])));
  // At once, each plate is back in its place on the loop, give or take the nudge that keeps
  // neighbours apart (more worlds and the flat floor oval of AX-D078 nudge more); half a second later the two homes match.
  assert.ok(apart() < 22, `every plate stands near where it stood (${apart().toFixed(1)} px)`);
  Array.from({ length: 30 }).forEach(() => {
    step(w, N, st, FRAME, false);
    step(twin, N, st, FRAME, false);
  });
  assert.ok(apart() < 2.5, `the home settles exactly as if no world had opened (${apart().toFixed(2)} px)`);
  assert.equal(w.opening, -1);
});
