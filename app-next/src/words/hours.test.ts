import assert from 'node:assert/strict';
import test from 'node:test';
import { atHour, itIs, theHour } from './hours.ts';

test('one o\'clock is one and all the others are many', () => {
  assert.equal(atHour('1:15 p. m.'), 'a la 1:15 p. m.');
  assert.equal(atHour('2:00 a. m.'), 'a las 2:00 a. m.');
  assert.equal(theHour('11:15 a. m.'), 'las 11:15 a. m.');
  assert.equal(itIs('1:00 a. m.'), 'es la 1:00 a. m.');
  assert.equal(itIs('12:30 p. m.'), 'son las 12:30 p. m.');
});
