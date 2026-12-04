/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: seconds of simulated time and anchor points in metres */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHOTO_ROXI, STAGES, advance, begin, choreo, cueOf, interrupt, totalOf, type Actor, type Phase } from './choreo.ts';

const FULL: Actor = { look: true, turn: true, reach: true };
const ANCHORS = { palm: [-0.3, 0.9, 0.2] as [number, number, number], otherHand: [0.3, 0.9, 0.2] as [number, number, number], eyes: [0, 1.6, 0] as [number, number, number], front: [0, 1, 1.6] as [number, number, number] };

const play = (actor: Actor, until: number, stopAt = Infinity) => {
  const c = choreo();
  begin(c, 3, 0);
  const seen: Phase[] = [c.phase];
  Array.from({ length: Math.round(until * 60) }).forEach((_, k) => {
    const t = (k + 1) / 60;
    if (t >= stopAt && interrupt(c, t)) seen.push('returning');
    seen.push(...advance(c, t, actor));
  });
  return { c, seen };
};

test('the sequence plays every stage in the directive order and ends in the district', () => {
  const { c, seen } = play(FULL, totalOf(FULL) + 0.1);
  assert.deepEqual(seen.filter((p) => p !== 'done'), [...STAGES]);
  assert.equal(c.phase, 'done');
});

test('a body that cannot move yet keeps the portal part and shortens hers to beats', () => {
  assert.ok(totalOf(PHOTO_ROXI) < totalOf(FULL));
  assert.ok(totalOf(PHOTO_ROXI) > 1, 'the portal still travels, steadies, is presented and reconstructs');
  const { c } = play(PHOTO_ROXI, totalOf(PHOTO_ROXI) + 0.1);
  assert.equal(c.phase, 'done');
});

test('every stage can be interrupted, and the portal then goes home and the scene rests', () => {
  STAGES.forEach((_, k) => {
    const at = 0.05 + k * 0.15;
    const { c, seen } = play(FULL, at + 1, at);
    assert.ok(seen.includes('returning') || seen.includes('done'), `stage ${k}`);
    if (seen.includes('returning')) assert.equal(c.phase, 'idle');
  });
});

test('activation marks the moment of contact once, for the ripple', () => {
  const { c } = play(FULL, totalOf(FULL) + 0.1);
  assert.ok(c.contactAt > 0);
});

test('the portal is asked to rise above her palm, and the room makes space while it is there', () => {
  const c = choreo();
  begin(c, 0, 0);
  advance(c, 0.7, FULL);
  const cue = cueOf(c, ANCHORS, 0.7, FULL);
  assert.equal(c.phase, 'approach');
  assert.equal(cue.portal.kind, 'approach');
  assert.ok(cue.clearRadius > 0);
  assert.equal(cue.roxi.reach, 'palm');
});

test('interrupting an idle or finished scene does nothing', () => {
  const c = choreo();
  assert.equal(interrupt(c, 1), false);
});
