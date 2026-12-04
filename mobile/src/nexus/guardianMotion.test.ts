/* eslint-disable ts-patterns/no-magic-numbers -- test times in milliseconds */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COOLDOWN_MS, MOTION, admit, durationOf, emitGuardian, onGuardian, type GuardianEvent } from './guardianMotion.ts';

const EVENTS = Object.keys(MOTION) as GuardianEvent[];

test('every behaviour ends exactly at rest: wings level, no lift, no glow', () => {
  EVENTS.forEach((e) => {
    const m = MOTION[e];
    assert.equal(m.wing.at(-1)?.[0], 0, `${e} wing`);
    assert.equal(m.lift.at(-1)?.[0], 0, `${e} lift`);
    assert.equal(m.glow.at(-1)?.[0], 0, `${e} glow`);
  });
});

test('every behaviour is short: nothing plays for more than two seconds', () => {
  EVENTS.forEach((e) => {
    const m = MOTION[e];
    assert.ok(Math.max(durationOf(m.wing), durationOf(m.lift), durationOf(m.glow)) <= 2000, e);
  });
});

test('the same behaviour does not repeat inside its cooldown; another one may', () => {
  const last = {};
  assert.equal(admit('confirm', last, 1000), true);
  assert.equal(admit('confirm', last, 1000 + COOLDOWN_MS.confirm - 1), false);
  assert.equal(admit('transmit', last, 1100), true);
  assert.equal(admit('confirm', last, 1000 + COOLDOWN_MS.confirm), true);
});

test('a burst of twenty successes plays the beat once', () => {
  const last = {};
  const played = Array.from({ length: 20 }, (_, i) => admit('confirm', last, i * 50)).filter(Boolean).length;
  assert.equal(played, 1);
});

test('events reach listeners until they unsubscribe', () => {
  const got: GuardianEvent[] = [];
  const off = onGuardian((e) => got.push(e));
  emitGuardian('confirm');
  off();
  emitGuardian('transmit');
  assert.deepEqual(got, ['confirm']);
});
