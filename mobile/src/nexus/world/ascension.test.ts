/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: frame times, counts and seconds */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOVERNOR, TIERS, govern, makeGovernor, p90, startTier, type Governor } from './governor.ts';
import { NEWS_LIGHT_S, newsLight } from './living.ts';

/** Feed `n` frames of `ms` each. */
const feed = (g0: Governor, n: number, ms: number): { g: Governor; changes: number } =>
  Array.from({ length: n }).reduce<{ g: Governor; changes: number }>((acc) => {
    const r = govern(acc.g, ms);
    return { g: r.g, changes: acc.changes + (r.changed ? 1 : 0) };
  }, { g: g0, changes: 0 });

test('tiers trade resolution only; no tier draws particles (AX-D074)', () => {
  assert.ok(TIERS.high.dpr > TIERS.mid.dpr && TIERS.mid.dpr > TIERS.low.dpr);
  Object.values(TIERS).forEach((t) => assert.deepEqual(Object.keys(t), ['dpr']));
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

test('real news lights a world once: up and back down, dark before and after (AX-D074)', () => {
  assert.equal(newsLight(-0.1), 0);
  assert.equal(newsLight(0), 0);
  assert.ok(Math.abs(newsLight(NEWS_LIGHT_S / 2) - 1) < 1e-9);
  assert.ok(newsLight(NEWS_LIGHT_S / 4) > 0 && newsLight(NEWS_LIGHT_S / 4) < 1);
  assert.equal(newsLight(NEWS_LIGHT_S), 0);
});
