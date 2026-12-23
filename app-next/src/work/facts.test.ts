import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MANZANA, landRows, weightRows, yieldRows } from './measuresFacts.ts';
import { COSTING, amountOf, balance, money, priceOne, round, signOf } from './moneyFacts.ts';
import { START, shopping } from './worksFacts.ts';

test('a room of four by five, counted by hand', () => {
  const list = shopping(START);
  // 2 × 9 m × 2.6 m, less a door of 1.89 m² and two windows of 1.2 m².
  assert.equal(list.wall, 42.5);
  assert.equal(list.blocks, Math.ceil((46.8 - 1.89 - 2.4) * 12.5 * 1.05));
  assert.equal(list.bags, Math.ceil(((42.51 * 7.5 + 1.6 * 350) * 1.05) / 42.5));
  assert.equal(list.gravel, 1.5);
  assert.equal(list.paint, 6);
});

test('without a floor or paint, none is bought', () => {
  const list = shopping({ ...START, floor: 0, coats: 0 });
  assert.deepEqual([list.gravel, list.paint], [0, 0]);
});

test('land and weight', () => {
  assert.equal(Math.round(MANZANA), 6987);
  assert.equal(landRows(1)[0]!.value.toFixed(2), '0.70');
  assert.equal(weightRows(1)[1]!.value.toFixed(1), '45.4');
  assert.equal(Math.round(yieldRows(40)[0]!.value), 2597);
});

test('a price is what it costs and what stays', () => {
  const priced = priceOne({ ...COSTING, materials: 300, hours: 4, hourly: 50, other: 20, units: 10, gain: 40 });
  assert.deepEqual([priced.cost, priced.gain, priced.price], [52, 20.8, 72.8]);
  assert.deepEqual([4.2, 47.3, 72.8, 212, 1238, 4310].map(round), [5, 50, 75, 220, 1250, 4400]);
});

test('amounts as people write them', () => {
  assert.deepEqual(['1,500', '1.500,50', 'C$ 300', '12.5', '', '1.250.000'].map(amountOf), [1500, 1500.5, 300, 12.5, 0, 1250000]);
  assert.equal(money(4500, 'NIO').startsWith('C$ 4'), true);
});

test('the harvest: what each quintal cost', () => {
  const crop = { id: 'c', name: 'Maíz', manzanas: 2, entries: [{ id: '1', kind: 'spent' as const, what: 'Semilla', amount: 6000, quintals: 0, day: '' }, { id: '2', kind: 'sold' as const, what: 'Venta', amount: 20000, quintals: 40, day: '' }] };
  const now = balance(crop);
  assert.deepEqual([now.left, now.costPerQuintal, now.quintalsPerManzana, now.toCover], [14000, 150, 20, 0]);
});

test('money is written in front of a number as whoever sells writes it', () => {
  assert.deepEqual(['NIO', 'HNL', 'GTQ', 'CRC', 'PAB', 'USD'].map(signOf), ['C$', 'L', 'Q', '₡', 'B/.', 'US$']);
  // A money nobody here uses keeps its own code, and none at all leaves the number alone.
  assert.equal(signOf('CHF'), 'CHF');
  assert.equal(signOf(''), '');
});
