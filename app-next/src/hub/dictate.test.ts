import assert from 'node:assert/strict';
import { test } from 'node:test';
import { goOn } from './dictate.ts';

test('what is said goes on after what was written', () => {
  assert.equal(goOn('', 'vendo mi bici roja'), 'Vendo mi bici roja');
  assert.equal(goOn('Vendo mi bici roja,', 'casi nueva'), 'Vendo mi bici roja, casi nueva');
  assert.equal(goOn('Vendo mi bici roja. ', 'está en Masaya'), 'Vendo mi bici roja. Está en Masaya');
  assert.equal(goOn('¿Todavía la tiene?', 'ñame también'), '¿Todavía la tiene? Ñame también');
});
test('saying nothing changes nothing', () => {
  assert.equal(goOn('Vendo mi bici ', '  '), 'Vendo mi bici ');
});
