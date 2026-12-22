import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sellersOf, streetOf } from './streetFacts.ts';

const item = (id: string, yayId?: string, image: string | null = 'https://x/y.jpg') => ({ id, title: id, detail: 'C$ 1', place: null, image, path: '', featured: false, at: '', ...(yayId ? { seller: { name: yayId, yayId } } : {}) });

test('one stall per seller, with all their things, and only what has a photo', () => {
  const stalls = sellersOf([item('a', 'rosa'), item('b', 'luis'), item('c', 'rosa'), item('d', 'ana', null), item('e')]);
  assert.deepEqual(stalls.map((stall) => [stall.key, stall.items.map((one) => one.id).join('')]), [['rosa', 'ac'], ['luis', 'b'], ['e', 'e']]);
});

test('the street is never empty, always even, and always has a free place', () => {
  assert.equal(streetOf([]).length, 12);
  const five = streetOf(sellersOf(['a', 'b', 'c', 'd', 'e'].map((id) => item(id))));
  assert.deepEqual(five.slice(0, 7).map((stall) => stall?.key ?? '-'), ['a', 'b', 'c', 'd', '-', 'e', '-']);
  const many = streetOf(sellersOf(Array.from({ length: 60 }, (_, i) => item(`n${i}`))));
  assert.equal(many.length, 24);
  assert.equal(many.at(-1), null);
  const odd = streetOf(sellersOf(Array.from({ length: 11 }, (_, i) => item(`n${i}`))));
  assert.equal(odd.length % 2, 0);
});
