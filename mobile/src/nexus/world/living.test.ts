/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: depths, seconds and counts */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIVING, beaconHeight, detailOf, examineOf, hopScale } from './living.ts';

test('the world in focus runs at full life; worlds behind Roxi or faded stand still', () => {
  assert.equal(detailOf(-0.9, 1, true), 2);
  assert.equal(detailOf(0.5, 1, false), 1);
  assert.equal(detailOf(-0.8, 1, false), 0);
  assert.equal(detailOf(0.5, 0.1, false), 0);
});

test('Roxi examines a world only after it has stayed in focus, untouched, for a moment', () => {
  assert.equal(examineOf(10, 9, 0), 0);
  assert.equal(examineOf(10 + LIVING.examineAfterS + LIVING.examineEaseS + 0.01, 10, 0), 1);
  const half = examineOf(10 + LIVING.examineAfterS + LIVING.examineEaseS / 2, 10, 0);
  assert.ok(half > 0.4 && half < 0.6);
  // A touch restarts the wait.
  assert.equal(examineOf(20, 10, 19.5), 0);
});

test('no events, no light; more events, a taller light, never past the top', () => {
  assert.equal(beaconHeight(0), 0);
  assert.equal(beaconHeight(Number.NaN), 0);
  assert.equal(beaconHeight(1), LIVING.beaconBase);
  assert.ok(beaconHeight(8) > beaconHeight(2));
  assert.equal(beaconHeight(1e9), LIVING.beaconMax);
});

test('a tapped world hops once and comes back to its size', () => {
  assert.equal(hopScale(-1), 1);
  assert.ok(hopScale(LIVING.hopS * 0.4) > 1.08);
  assert.equal(hopScale(LIVING.hopS + 0.01), 1);
});
