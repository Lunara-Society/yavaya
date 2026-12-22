import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, addMonths, ageOf, AGES, ageStop, bornFrom, daysFrom, keyOf, linkFor, planOf, tellOn, waited, type Given, type Health, type Shot } from './petFacts.ts';

const TODAY = '2026-12-22';
const pet = (part: Partial<Health> = {}): Health => ({ species: 'dog', born: TODAY, given: [], before: false, often: 1, ...part });
const step = (health: Health, what: Shot, today = TODAY) => planOf(health, today).find((one) => one.what === what)!;
const weeks = (born: string, day: string) => daysFrom(born, day) / 7;

/** Vaccinated always on the last good day: the ages, in weeks, at which it goes to the vet. */
function visits(first: number, count: number): number[] {
  const born = '2026-01-05';
  return Array.from({ length: count - 1 }).reduce<{ given: Given[]; ages: number[] }>(({ given, ages }) => {
    const today = given.at(-1)!.on;
    const next = step(pet({ born, given }), 'core', today);
    return { given: [...given, { what: 'core', on: next.from > next.by ? next.from : next.why === 'half' ? next.from : next.by }], ages: [...ages, weeks(born, next.why === 'half' ? next.from : next.by)] };
  }, { given: [{ what: 'core', on: addDays(born, first * 7) }], ages: [first] }).ages;
}

test('the first series is the one the world\'s vets publish: every 4 weeks until 16, and once more at 26', () => {
  assert.deepEqual(visits(6, 5), [6, 10, 14, 18, 26]);
  assert.deepEqual(visits(7, 5), [7, 11, 15, 19, 26]);
  assert.deepEqual(visits(8, 4), [8, 12, 16, 26]);
  assert.deepEqual(visits(9, 4), [9, 13, 17, 26]);
});

test('a puppy of five weeks is told to wait, and one of nine that it is late', () => {
  const small = step(pet({ born: addDays(TODAY, -35) }), 'core');
  assert.deepEqual([small.why, small.state, daysFrom(TODAY, small.from)], ['first', 'soon', 7]);
  assert.equal(step(pet({ born: addDays(TODAY, -63) }), 'core').state, 'late');
});

test('after the last of the first year it goes once a year', () => {
  const born = '2025-01-06';
  const given: Given[] = [8, 12, 16, 26].map((week) => ({ what: 'core', on: addDays(born, week * 7) }));
  const next = step(pet({ born, given }), 'core', '2025-08-01');
  assert.deepEqual([next.why, next.from], ['year', addMonths(addDays(born, 26 * 7), 12)]);
});

test('a grown dog that never had any starts today, has a second one soon, and then one a year', () => {
  const born = '2023-05-01';
  assert.deepEqual([step(pet({ born }), 'core').why, step(pet({ born }), 'core').state], ['grown', 'now']);
  const second = step(pet({ born, given: [{ what: 'core', on: TODAY }] }), 'core');
  assert.deepEqual([second.why, daysFrom(TODAY, second.from), daysFrom(TODAY, second.by)], ['second', 21, 28]);
  assert.equal(step(pet({ born, given: [{ what: 'core', on: TODAY }, { what: 'core', on: addDays(TODAY, 28) }] }), 'core', addDays(TODAY, 30)).why, 'year');
});

test('a grown one that had vaccines is asked when, and then has one a year', () => {
  const born = '2020-05-01';
  assert.equal(step(pet({ born, before: true }), 'core').why, 'when');
  const next = step(pet({ born, before: true, given: [{ what: 'core', on: '2026-03-10' }] }), 'core');
  assert.deepEqual([next.why, next.from, next.state], ['year', '2027-03-10', 'later']);
});

test('a series left half done long ago is begun again', () => {
  assert.equal(step(pet({ born: '2025-01-06', given: [{ what: 'core', on: addDays('2025-01-06', 56) }] }), 'core').why, 'grown');
});

test('rabies: from three months, every year, and one given too early does not count', () => {
  const born = addDays(TODAY, -70);
  assert.deepEqual([step(pet({ born }), 'rabies').why, daysFrom(TODAY, step(pet({ born }), 'rabies').from)], ['first', 14]);
  assert.equal(step(pet({ born, given: [{ what: 'rabies', on: TODAY }] }), 'rabies').why, 'again');
  assert.equal(step(pet({ born: '2024-01-01', given: [{ what: 'rabies', on: '2026-08-10' }] }), 'rabies').from, '2027-08-10');
});

test('worms: every two weeks while small, then every month, and later as often as was chosen', () => {
  const small = pet({ born: addDays(TODAY, -28), given: [{ what: 'worms', on: TODAY }] });
  assert.deepEqual([step(small, 'worms').why, step(small, 'worms').from], ['fortnight', addDays(TODAY, 14)]);
  // The last fortnight of a puppy ends at 8 weeks; a kitten's at 10.
  const seven = { born: addDays(TODAY, -49), given: [{ what: 'worms', on: TODAY }] as Given[] };
  assert.equal(step(pet(seven), 'worms').why, 'month');
  assert.equal(step(pet({ ...seven, species: 'cat' }), 'worms').why, 'fortnight');
  const grown = { born: '2022-01-01', given: [{ what: 'worms', on: '2026-11-30' }] as Given[] };
  assert.deepEqual([step(pet(grown), 'worms').from, step(pet(grown), 'worms').state], ['2026-12-30', 'soon']);
  assert.deepEqual([step(pet({ ...grown, often: 3 }), 'worms').why, step(pet({ ...grown, often: 3 }), 'worms').from], ['quarter', '2027-02-28']);
  assert.equal(step(pet({ born: '2022-01-01' }), 'worms').state, 'now');
});

test('the most pressing comes first', () => {
  const plan = planOf(pet({ born: '2022-01-01', before: true, given: [{ what: 'core', on: '2026-06-01' }, { what: 'rabies', on: '2025-08-10' }, { what: 'worms', on: '2026-12-10' }] }), TODAY);
  assert.deepEqual(plan.map(({ what, state }) => `${what} ${state}`), ['rabies late', 'worms later', 'core later']);
});

test('the phone says so some days before a vaccine, and never for what is already due', () => {
  const next = step(pet({ born: '2022-01-01', before: true, given: [{ what: 'rabies', on: '2026-03-10' }] }), 'rabies');
  assert.equal(tellOn(next, TODAY), '2027-03-07');
  assert.equal(tellOn(step(pet({ born: '2022-01-01' }), 'worms'), TODAY), null);
  // Due the day after tomorrow: three days before has passed, so tomorrow.
  assert.equal(tellOn({ what: 'core', why: 'year', from: addDays(TODAY, 2), by: addDays(TODAY, 2), state: 'soon' }, TODAY), addDays(TODAY, 1));
});

test('days, months and ages', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2026-12-22', -14), '2025-10-22');
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(keyOf(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.deepEqual(ageOf(bornFrom(7, 'week', TODAY), TODAY), { n: 7, unit: 'week' });
  assert.deepEqual(ageOf(bornFrom(5, 'month', TODAY), TODAY), { n: 5, unit: 'month' });
  assert.deepEqual(ageOf(bornFrom(6, 'year', TODAY), TODAY), { n: 6, unit: 'year' });
});

test('the collar opens a message to the family, or a call when the country is not known', () => {
  assert.equal(linkFor('8888 7777', 'ni'), 'https://wa.me/50588887777');
  assert.equal(linkFor('+505 8888-7777', 'gt'), 'https://wa.me/50588887777');
  assert.equal(linkFor('505 8888 7777', null), 'https://wa.me/50588887777');
  assert.equal(linkFor('8888 7777', null), 'tel:88887777');
  assert.equal(linkFor('+1 305 555 0101', 'ni'), 'https://wa.me/13055550101');
});

test('an age finds its place on the ruler, and the wait says how much of it is over', () => {
  const stop = (n: number, unit: 'week' | 'month' | 'year') => AGES[ageStop(bornFrom(n, unit, TODAY), TODAY)];
  assert.deepEqual(stop(6, 'week'), { n: 6, unit: 'week' });
  assert.deepEqual(stop(9, 'month'), { n: 9, unit: 'month' });
  assert.deepEqual(stop(14, 'year'), { n: 14, unit: 'year' });
  assert.deepEqual(stop(40, 'year'), { n: 20, unit: 'year' });
  const dog = pet({ born: '2022-01-01', given: [{ what: 'worms', on: addDays(TODAY, -15) }] });
  assert.ok(Math.abs(waited(dog, step(dog, 'worms'), TODAY) - 0.5) < 0.03);
  assert.equal(waited(dog, step(dog, 'rabies'), TODAY), 1);
});
