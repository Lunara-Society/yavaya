/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: frame times, counts and seconds */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOVERNOR, TIERS, govern, makeGovernor, p90, startTier, type Governor } from './governor.ts';
import { ATMOS, burstDirections, burstProgress, moteField, seeded, shaftStrength } from './atmosphere.ts';

/** Feed `n` frames of `ms` each. */
const feed = (g0: Governor, n: number, ms: number): { g: Governor; changes: number } =>
  Array.from({ length: n }).reduce<{ g: Governor; changes: number }>((acc) => {
    const r = govern(acc.g, ms);
    return { g: r.g, changes: acc.changes + (r.changed ? 1 : 0) };
  }, { g: g0, changes: 0 });

test('tiers trade resolution and effects: high draws the most, low the least', () => {
  assert.ok(TIERS.high.dpr > TIERS.mid.dpr && TIERS.mid.dpr > TIERS.low.dpr);
  assert.ok(TIERS.high.motes > TIERS.mid.motes && TIERS.mid.motes > TIERS.low.motes);
  assert.equal(TIERS.low.shaft, false);
  assert.ok(TIERS.high.motes <= ATMOS.maxMotes);
});

test('it judges by the slow end of a window, not the average', () => {
  const frames = [...Array.from({ length: 80 }, () => 10), ...Array.from({ length: 10 }, () => 40)];
  assert.equal(p90(frames), 40);
});

test('slow frames step the tier down quickly; one slow window alone does not', () => {
  const one = feed(makeGovernor('high'), GOVERNOR.window, 30);
  assert.equal(one.g.tier, 'high');
  const two = feed(one.g, GOVERNOR.window, 30);
  assert.equal(two.g.tier, 'mid');
});

test('easy frames step up only slowly and only after cooling down', () => {
  const down = feed(makeGovernor('high'), GOVERNOR.window * GOVERNOR.downAfter, 30).g;
  assert.equal(down.tier, 'mid');
  const soon = feed(down, GOVERNOR.window * (GOVERNOR.upAfter - 1), 8).g;
  assert.equal(soon.tier, 'mid', 'not yet');
  const later = feed(soon, GOVERNOR.window * 30, 8).g;
  assert.equal(later.tier, 'high');
});

test('thermal guard: after two step-downs the ceiling stays down for the session', () => {
  const g1 = feed(makeGovernor('high'), GOVERNOR.window * GOVERNOR.downAfter, 30).g;
  const g2 = feed(g1, GOVERNOR.window * GOVERNOR.downAfter, 30).g;
  assert.equal(g2.tier, 'low');
  assert.equal(g2.ceiling, 'low');
  const rested = feed(g2, GOVERNOR.window * 200, 6).g;
  assert.equal(rested.tier, 'low');
});

test('pauses (app in background, a hitch) are not counted as slow rendering', () => {
  const r = feed(makeGovernor('high'), GOVERNOR.window * 4, 900);
  assert.equal(r.g.tier, 'high');
  assert.equal(r.changes, 0);
});

test('steady good frames never change the tier', () => {
  assert.equal(feed(makeGovernor('mid'), GOVERNOR.window * 5, 18).changes, 0);
});

test('a proven phone starts high, a new one mid', () => {
  assert.equal(startTier(true), 'high');
  assert.equal(startTier(false), 'mid');
});

test('the mote field is the same every visit and stays inside its volume', () => {
  const a = moteField(500);
  const b = moteField(500);
  assert.deepEqual(a.positions, b.positions);
  const box = ATMOS.box;
  Array.from({ length: 500 }).forEach((_, i) => {
    assert.ok(Math.abs(a.positions[i * 3]) <= box.x);
    assert.ok(Math.abs(a.positions[i * 3 + 1]) <= box.y);
    const z = a.positions[i * 3 + 2];
    assert.ok(z <= box.zNear && z >= box.zFar);
  });
  assert.notEqual(seeded(1)(), seeded(2)());
});

test('burst light rises: every direction points up, and the burst runs once', () => {
  const d = burstDirections(200);
  Array.from({ length: 200 }).forEach((_, i) => assert.ok(d[i * 3 + 1] > 0));
  assert.equal(burstProgress(-0.1), 0);
  assert.ok(burstProgress(ATMOS.burstS / 2) > 0.4);
  assert.equal(burstProgress(ATMOS.burstS + 0.1), 0);
});

test('the shaft eases in on the world in focus only', () => {
  assert.equal(shaftStrength(5, false), 0);
  assert.equal(shaftStrength(0, true), 0);
  assert.equal(shaftStrength(ATMOS.shaftEaseS, true), 1);
});
