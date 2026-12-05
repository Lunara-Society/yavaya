/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: hours of the day */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, dayLight, hourNow } from './daylight.ts';

test('night: windows and lamps glow brighter and the room is lower than at midday', () => {
  const night = dayLight(23);
  const noon = dayLight(12);
  assert.ok(night.glow > noon.glow);
  assert.ok(night.room < noon.room);
  assert.ok(night.keyMul < noon.keyMul);
});

test('morning and evening are warmer than night: more red than blue in the key light', () => {
  [8, 19.5].forEach((h) => {
    const l = dayLight(h);
    assert.ok(l.key[0] - l.key[2] > dayLight(2).key[0] - dayLight(2).key[2], String(h));
  });
});

test('the light changes smoothly: no jump between neighbouring minutes, and the day wraps', () => {
  const steps = Array.from({ length: 24 * 60 }, (_, m) => dayLight(m / 60));
  steps.forEach((l, i) => {
    const next = steps[(i + 1) % steps.length];
    assert.ok(Math.abs(l.glow - next.glow) < 0.02, `minute ${i}`);
    assert.ok(Math.abs(l.room - next.room) < 0.01, `minute ${i}`);
  });
  assert.deepEqual(dayLight(24), dayLight(0));
  assert.deepEqual(dayLight(-1), dayLight(23));
  assert.equal(DAY[0].h, 0);
  assert.equal(DAY[DAY.length - 1].h, 24);
});

test('the clock is read as local hours with minutes', () => {
  assert.equal(hourNow(new Date(2026, 11, 5, 19, 30)), 19.5);
});
