import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_SELL, describe, isEmpty, missingIn, withTitle } from './sellDraft.ts';

test('the name chooses the category until the member does', () => {
  assert.equal(withTitle(EMPTY_SELL, 'Mesa de madera').category, 'home');
  assert.equal(withTitle({ ...EMPTY_SELL, category: 'sports', guessed: false }, 'Mesa de ping pong').category, 'sports');
  assert.equal(withTitle(EMPTY_SELL, 'Celular Samsung como nuevo').condition, 'like_new');
});

test('an unwritten description says only what the member said', () => {
  const draft = withTitle(EMPTY_SELL, 'Mesa de madera');
  assert.equal(describe(draft, 'Usado'), 'Mesa de madera. Estado: usado');
  assert.equal(describe({ ...draft, description: 'Seis sillas, poco uso.' }, 'Usado'), 'Seis sillas, poco uso.');
  assert.ok(describe({ ...EMPTY_SELL, title: 'Moto' }, 'No aplica').length >= 10);
});

test('what is missing is said in the order the form asks', () => {
  const full = { ...withTitle(EMPTY_SELL, 'Mesa de madera'), price: '4500' };
  assert.deepEqual([missingIn(full, 0, true), missingIn({ ...full, title: 'a' }, 1, true), missingIn({ ...full, price: '0' }, 1, true), missingIn(full, 1, false), missingIn({ ...full, category: '' }, 1, true), missingIn(full, 1, true)], ['photo', 'name', 'price', 'place', 'category', null]);
  assert.equal(isEmpty(EMPTY_SELL), true);
});
