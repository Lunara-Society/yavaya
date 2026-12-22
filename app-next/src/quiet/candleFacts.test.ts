import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LASTS, burning, keep, lastOut, leftOf, timeLeft } from './candleFacts.ts';

const NOW = 1_800_000_000_000;
const fresh = { id: 'a', who: 'Rosa', at: NOW };
const half = { id: 'b', who: 'Luis', at: NOW - LASTS / 2 };
const out = { id: 'c', who: 'Ana', at: NOW - LASTS - 1000 };
const old = { id: 'd', who: 'Juan', at: NOW - LASTS * 4 };

test('a candle lasts a whole day by the clock', () => {
  assert.equal(leftOf(fresh, NOW), 1);
  assert.equal(leftOf(half, NOW), 0.5);
  assert.equal(leftOf(out, NOW), 0);
  assert.deepEqual(timeLeft(half, NOW), { hours: 12, minutes: 0 });
  assert.deepEqual(timeLeft(out, NOW), { hours: 0, minutes: 0 });
});
test('the ones that went out are remembered for a while and then let go', () => {
  const all = [fresh, half, out, old];
  assert.deepEqual(burning(all, NOW).map((c) => c.id), ['a', 'b']);
  assert.equal(lastOut(all, NOW)?.id, 'c');
  assert.deepEqual(keep(all, NOW).map((c) => c.id), ['a', 'b', 'c']);
});
