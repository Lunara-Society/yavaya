import assert from 'node:assert/strict';
import { test } from 'node:test';
import { localDay, shouldGreet } from './greeting.ts';

// Date strings without a zone are read in the phone's own time zone, as the app's clock is.
test('the day is the phone’s own calendar day, zero-padded', () => {
  assert.equal(localDay(new Date('2026-01-05T23:59')), '2026-01-05');
  assert.equal(localDay(new Date('2026-12-17T00:01')), '2026-12-17');
});

test('she greets the first time ever', () => {
  assert.equal(shouldGreet(null, '2026-12-17'), true);
});

test('she greets once a day: not again the same day, again the next day', () => {
  assert.equal(shouldGreet('2026-12-17', '2026-12-17'), false);
  assert.equal(shouldGreet('2026-12-17', '2026-12-18'), true);
});
