import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inPeriod, limitsOf, pictureOf, summaryOf } from './chartFacts.ts';
import { type Kind, type Measure, type Person, type Reading } from './vitalsFacts.ts';

const ana: Person = { id: 'a', name: 'Ana', who: 'adult', has: [] };
const NOW = new Date(2027, 0, 20, 21, 0).getTime();
let count = 0;
const taken = (measure: Partial<Measure>, day: number, hour: number, minute = 0): Reading => ({ kind: 'pressure', upper: 130, lower: 80, ...measure, id: String((count += 1)), person: 'a', at: new Date(2027, 0, day, hour, minute).getTime() });

test('a week has a bar for each morning and each night, and two of the same morning are one', () => {
  const readings = [taken({ upper: 130, lower: 84 }, 20, 7), taken({ upper: 126, lower: 80 }, 20, 7, 2), taken({ upper: 140, lower: 90 }, 20, 20), taken({}, 14, 8), taken({}, 13, 8)];
  const { items, ticks } = pictureOf(readings, 'pressure', ana, 'week', NOW);
  assert.equal(items.length, 3);
  assert.deepEqual(items.map(({ count: many }) => many), [1, 2, 1]);
  assert.deepEqual(items[1]!.measure, { kind: 'pressure', upper: 128, lower: 82, of: 2 });
  assert.ok(items[0]!.x < 1 / 7 && items[1]!.x > 6 / 7 && items[2]!.x > items[1]!.x);
  assert.equal(ticks.length, 7);
  assert.equal(ticks.at(-1)!.text, new Date(NOW).toLocaleDateString('es', { weekday: 'short' }).replace('.', ''));
});

test('a month has a bar for each day, and what is longer one for each week', () => {
  const readings = [taken({}, 20, 7), taken({}, 20, 20), taken({}, 5, 7), taken({}, 1, 7), { ...taken({}, 1, 7), at: new Date(2026, 9, 1, 8).getTime() }];
  assert.equal(pictureOf(readings, 'pressure', ana, 'month', NOW).items.length, 3);
  const all = pictureOf(readings, 'pressure', ana, 'all', NOW).items;
  assert.ok(all.length >= 3 && all.every(({ x }) => x >= 0 && x <= 1));
  assert.equal(inPeriod(readings, 'all', NOW).length, 5);
  assert.equal(inPeriod(readings, 'week', NOW).length, 2);
});

test('nothing is drawn outside, whatever was measured', () => {
  (['pressure', 'sugar', 'heat', 'oxygen'] as const satisfies readonly Kind[]).forEach((kind) => {
    const { least, most } = { pressure: { least: 50, most: 280 }, sugar: { least: 20, most: 600 }, heat: { least: 34, most: 43 }, oxygen: { least: 50, most: 100 } }[kind];
    const readings = [least, most].map((upper) => taken({ kind, upper, lower: kind === 'pressure' ? 45 : undefined }, 19, 9));
    const { low, high, items, limits } = pictureOf(readings, kind, ana, 'week', NOW);
    items.forEach(({ measure }) => assert.ok((measure.lower ?? measure.upper) >= low && measure.upper <= high, `${kind}: ${low}–${high}`));
    limits.forEach(({ at }) => assert.ok(at > low && at < high, `${kind}: ${at}`));
  });
});

test('the lines are those of the person', () => {
  assert.deepEqual(limitsOf('pressure', ana).map(({ at }) => at), [140, 90]);
  assert.deepEqual(limitsOf('pressure', { ...ana, has: ['diabetes'] }).map(({ at }) => at), [130, 80]);
  assert.deepEqual(limitsOf('pressure', { ...ana, who: 'pregnant' }).map(({ at }) => at), [140, 90]);
  assert.deepEqual(limitsOf('pressure', { ...ana, who: 'child' }), []);
  assert.deepEqual(limitsOf('sugar', ana).map(({ at }) => at), [180, 70]);
  assert.deepEqual(limitsOf('sugar', { ...ana, who: 'pregnant' }).map(({ at }) => at), [121, 70]);
  assert.deepEqual(limitsOf('heat', ana).map(({ at }) => at), [37.2]);
  assert.deepEqual(limitsOf('heat', { ...ana, who: 'newborn' }).map(({ at }) => at), [37.2]);
  assert.deepEqual(limitsOf('oxygen', ana).map(({ at }) => at), [93]);
});

test('it is summed up by what counts for each', () => {
  const pressure = [taken({ upper: 140, lower: 90 }, 20, 7), taken({ upper: 120, lower: 80 }, 19, 20), taken({ upper: 130, lower: 82 }, 19, 14)];
  assert.deepEqual(summaryOf(pressure, 'pressure').map(({ value }) => value), ['130/84', '140/90', '120/80']);
  assert.deepEqual(summaryOf([taken({ kind: 'heat', upper: 38.2, lower: undefined }, 20, 7), taken({ kind: 'heat', upper: 39.1, lower: undefined }, 20, 9)], 'heat').map(({ value }) => value), ['39.1']);
  assert.deepEqual(summaryOf([taken({ kind: 'sugar', upper: 100, lower: undefined, when: 'before' }, 20, 7), taken({ kind: 'sugar', upper: 160, lower: undefined, when: 'after' }, 20, 9)], 'sugar').map(({ value }) => value), ['100', '160']);
  assert.deepEqual(summaryOf([], 'oxygen'), []);
});
