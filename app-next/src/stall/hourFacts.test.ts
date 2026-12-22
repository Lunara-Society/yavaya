import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hourAt } from './hourFacts.ts';

// 26 December 2026 is a Saturday.
test('the hour is Saturday from six to seven', () => {
  assert.equal(hourAt(new Date(2026, 11, 26, 17, 59)).live, false);
  assert.deepEqual([hourAt(new Date(2026, 11, 26, 18, 15)).live, hourAt(new Date(2026, 11, 26, 18, 15)).minutesLeft], [true, 45]);
  assert.equal(hourAt(new Date(2026, 11, 26, 19, 0)).live, false);
});

test('how long until the next one, in days and hours', () => {
  const tuesday = hourAt(new Date(2026, 11, 22, 16, 0));
  assert.deepEqual([tuesday.days, tuesday.hours], [4, 2]);
  const after = hourAt(new Date(2026, 11, 26, 19, 30));
  assert.deepEqual([after.days, after.hours, after.minutes], [6, 22, 30]);
});
