import assert from 'node:assert/strict';
import { test } from 'node:test';
import { callAt, clock, initials, stateOf } from './rescueFacts.ts';

const NOW = 1_800_000_000_000;
test('a call that was asked for rings on time, for a while, and then is over', () => {
  const at = callAt(NOW, 3);
  assert.equal(stateOf({ who: 'Mamá', at: null }, NOW), 'none');
  assert.equal(stateOf({ who: 'Mamá', at }, NOW), 'waiting');
  assert.equal(stateOf({ who: 'Mamá', at }, at), 'ringing');
  assert.equal(stateOf({ who: 'Mamá', at }, at + 2 * 60_000), 'ringing');
  assert.equal(stateOf({ who: 'Mamá', at }, at + 10 * 60_000), 'gone');
});
test('the time and the initials are written as a phone writes them', () => {
  assert.equal(clock(7.9), '0:07');
  assert.equal(clock(760), '12:40');
  assert.equal(initials('Mi hermana'), 'MH');
  assert.equal(initials(' mamá '), 'M');
});
