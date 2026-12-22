import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COUNTRIES } from '../salud/emergencyNumbers.ts';
import { APPLIANCES, COMMON, IDEAS, POWER, PRICES, type ApplianceId } from '../words/power.ts';
import { against, applianceOf, bestIdeas, cost, monthly, priceFrom, rowsOf, savedBy, totalOf, wattsOf, type House } from './powerFacts.ts';

const usual = (id: ApplianceId) => monthly(applianceOf(id), applianceOf(id).start);
const between = (value: number, low: number, high: number, what: string) => assert.ok(value >= low && value <= high, `${what}: ${value}`);

test('each takes in a month what the power companies here say it does', () => {
  between(usual('fridge'), 40, 60, 'fridge, ICE');
  between(monthly(applianceOf('air'), 10), 275, 400, 'air 12,000 BTU ten hours, ENSA');
  between(usual('shower'), 45, 60, 'shower 20 minutes');
  between(usual('router'), 4, 7, 'router');
  between(monthly(applianceOf('iron'), 10 / (52 / 12)), 11, 13, 'iron ten hours a month');
});
test('sums and order', () => {
  const house: House = { fridge: 1, led: 6, air: 8 };
  const rows = rowsOf(house, []);
  assert.deepEqual(rows.map(({ appliance }) => appliance.id), ['air', 'fridge', 'led']);
  assert.equal(Math.round(totalOf(rows)), Math.round(240 + 46.8 + 8.1));
  assert.equal(wattsOf(house), 65 + 54 + 1000);
  assert.equal(wattsOf({}), 0);
});
test('ideas take off what they say, and never more than there is', () => {
  const idea = (id: string) => IDEAS.find((one) => one.id === id)!;
  assert.equal(savedBy(idea('air-fan'), { air: 8 }), 90 - 5.4);
  assert.equal(savedBy(idea('air-fan'), { air: 2 }), 60 - 3.6);
  assert.equal(savedBy(idea('shower-5'), { shower: 5 }), 12.5);
  assert.ok(Math.abs(savedBy(idea('bulb-led'), { bulb: 4 }) - 36 * 0.85) < 1e-9);
  assert.equal(savedBy(idea('bulb-led'), {}), 0);
  const house: House = { air: 8, shower: 20, fridge: 1, tv: 5 };
  assert.deepEqual(bestIdeas(house).map(({ idea: { id } }) => id), ['air-fan', 'shower-5', 'fridge-15']);
  assert.ok(Math.abs(totalOf(rowsOf(house, [])) - totalOf(rowsOf(house, ['air-fan'])) - 84.6) < 1e-9);
});
test('a bill gives the price, and says whether something is missing', () => {
  assert.equal(priceFrom(620, 100), 6.2);
  assert.equal(priceFrom(0, 100), null);
  assert.deepEqual(against(205, 200), { kind: 'close', by: 0 });
  assert.deepEqual(against(300, 200), { kind: 'over', by: 100 });
  assert.deepEqual(against(120, 200), { kind: 'under', by: 80 });
});
test('money keeps its cents only when it is little', () => {
  assert.equal(cost(640.4, 'HNL'), 'L 640');
  assert.equal(cost(3.2, 'USD'), '$ 3.20');
  assert.equal(cost(0, 'NIO'), 'C$ 0');
});
test('the lists hold together', () => {
  assert.equal(new Set(APPLIANCES.map(({ id }) => id)).size, APPLIANCES.length);
  APPLIANCES.forEach(({ id, start, min, max, use }) => { assert.ok(start >= min && start <= max, id); assert.ok(POWER.uses[use](start).length > 0); });
  assert.ok(COMMON.every((id) => APPLIANCES.some((appliance) => appliance.id === id)));
  const codes = COUNTRIES.map(({ code }) => code);
  assert.ok(Object.keys(PRICES).every((code) => codes.includes(code)));
});
