import assert from 'node:assert/strict';
import { test } from 'node:test';
import { screenIsOff } from './screenChoice.ts';

test('the screen is off only when the member turned it off', () => {
  assert.equal(screenIsOff('off'), true);
  assert.equal(screenIsOff(null), false);
  assert.equal(screenIsOff('on'), false);
  assert.equal(screenIsOff(''), false);
});
