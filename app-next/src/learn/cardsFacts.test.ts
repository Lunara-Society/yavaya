import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysAfter, knownOf, pile, remember, type Memory } from './cardsFacts.ts';
import { ENGLISH } from './english.ts';

const TODAY = '2026-12-22';
const cards = ['a', 'b', 'c', 'd'].map((id) => ({ id, front: id, back: id }));

test('a known card waits longer each time and a missed one starts over', () => {
  const first = remember(undefined, true, TODAY);
  assert.deepEqual(first, { step: 1, due: '2026-12-23' });
  const second = remember(first, true, first.due);
  assert.deepEqual(second, { step: 2, due: '2026-12-26' });
  assert.deepEqual(remember(second, false, second.due), { step: 0, due: '2026-12-27' });
  assert.equal(remember({ step: 40, due: TODAY }, true, TODAY).due, daysAfter(TODAY, 90));
});

test('the pile has the overdue first, then a few new ones, and never the ones that wait', () => {
  const memories: Record<string, Memory> = { a: { step: 1, due: '2026-12-22' }, b: { step: 2, due: '2026-12-01' }, c: { step: 3, due: '2027-01-10' } };
  assert.deepEqual(pile(cards, memories, TODAY).map((card) => card.id), ['b', 'a', 'd']);
  assert.deepEqual(pile(cards, memories, TODAY, 0).map((card) => card.id), ['b', 'a']);
  assert.equal(knownOf(cards, { ...memories, d: { step: 4, due: TODAY } }), 1);
});

test('days cross months and years', () => {
  assert.equal(daysAfter('2026-12-30', 3), '2027-01-02');
  assert.equal(daysAfter('2028-02-28', 1), '2028-02-29');
});

test('every English card has two sides and its own name', () => {
  const all = ENGLISH.flatMap((deck) => deck.cards);
  assert.equal(new Set(all.map((card) => card.id)).size, all.length);
  assert.ok(all.every((card) => card.front.trim() && card.back.trim()));
});
