import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bearingOf, bridgeAt, homeOffset, minuteAt } from './bridgeFacts.ts';

const noonUtc = new Date(Date.UTC(2026, 11, 22, 18, 30));
const MANAGUA = homeOffset('ca.ni.mn.managua');

test('Panama is an hour ahead of the rest', () => {
  assert.deepEqual([MANAGUA, homeOffset('ca.pa.pa.panama-city')], [-360, -300]);
  assert.equal(minuteAt(noonUtc, MANAGUA), 12 * 60 + 30);
});

test('from Los Angeles in winter, two hours behind', () => {
  const bridge = bridgeAt(noonUtc, MANAGUA, -480);
  assert.equal(bridge.ahead, -120);
  assert.deepEqual(bridge.best, { from: 17.5 * 60, to: 19 * 60 }, 'half past five to seven here is half past seven to nine at home');
  assert.equal(bridge.state, 'good');
});

test('from Madrid, seven hours ahead: only the wider hours meet', () => {
  const bridge = bridgeAt(noonUtc, MANAGUA, 60);
  assert.deepEqual(bridge.best, { from: 14 * 60, to: 21 * 60 });
  assert.equal(bearingOf(60, MANAGUA) > 45, true);
});

test('at night at home it says so', () => {
  assert.equal(bridgeAt(new Date(Date.UTC(2026, 11, 22, 4, 0)), MANAGUA, 60).state, 'late');
  assert.equal(bridgeAt(new Date(Date.UTC(2026, 11, 22, 11, 0)), MANAGUA, 60).state, 'early');
});
