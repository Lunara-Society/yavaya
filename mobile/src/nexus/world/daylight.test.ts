/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: hours of the day */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, dayLight, hourNow, skyAt, skyHourNow, sunTimes } from './daylight.ts';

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

test('AX-D078: the window sky follows the clock: blue at noon, warm at dusk, dark at night, no jumps', () => {
  const noon = skyAt(12);
  assert.ok(noon.top[2] > noon.top[0] * 2, 'a blue sky at midday');
  const dusk = skyAt(18.2);
  assert.ok(dusk.low[0] > dusk.low[2] * 2 && dusk.glowAmt > 0.9, 'an orange horizon at dusk');
  const night = skyAt(2);
  assert.ok(night.top.every((c) => c < 0.08) && night.land < 0.1, 'a dark sky and volcano silhouettes at night');
  assert.deepEqual(skyAt(24 + 12), noon);
  // A minute never changes the sky by more than a little: no jump at the anchors.
  Array.from({ length: 24 * 60 }).forEach((_, m) => {
    const a = skyAt(m / 60);
    const b = skyAt((m + 1) / 60);
    const step = Math.max(...a.top.map((c, i) => Math.abs(c - b.top[i])), ...a.low.map((c, i) => Math.abs(c - b.low[i])));
    assert.ok(step < 0.03, `jump of ${step} at minute ${m}`);
  });
});

test('the window follows the true sunrise and sunset over Antigua', () => {
  // 11 Dec: sunrise about 6:15, sunset about 17:35 (Guatemala time, UTC-6).
  const dec = sunTimes(new Date(Date.UTC(2026, 11, 11, 18, 0)));
  assert.ok(dec.rise > 6.0 && dec.rise < 6.45, `December sunrise ${dec.rise}`);
  assert.ok(dec.set > 17.35 && dec.set < 17.75, `December sunset ${dec.set}`);
  // 21 Jun: sunrise about 5:35, sunset about 18:30.
  const jun = sunTimes(new Date(Date.UTC(2026, 5, 21, 18, 0)));
  assert.ok(jun.rise > 5.3 && jun.rise < 5.8, `June sunrise ${jun.rise}`);
  assert.ok(jun.set > 18.2 && jun.set < 18.7, `June sunset ${jun.set}`);
  // At the real sunrise the window shows the table's sunrise; noon stays near noon; the hour only moves forward.
  const riseUtc = Date.UTC(2026, 11, 11, 0, 0) + (dec.rise + 6) * 3600e3;
  assert.ok(Math.abs(skyHourNow(new Date(riseUtc)) - 6.3) < 0.02);
  assert.ok(Math.abs(skyHourNow(new Date(Date.UTC(2026, 11, 11, 18, 0))) - 12.2) < 0.5);
  const hours = Array.from({ length: 48 }, (_, k) => skyHourNow(new Date(Date.UTC(2026, 11, 11, 6, 0) + k * 1800e3)));
  const steps = hours.slice(1).map((h, k) => (((h - hours[k]) % 24) + 24) % 24);
  assert.ok(steps.every((d) => d > 0 && d < 1.5), 'the sky clock never runs backwards or jumps');
});
