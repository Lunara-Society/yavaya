import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MEANS } from '../words/vitals.ts';
import { averageOf, edgesOf, halfOf, inWeek, kept, KINDS, lookOf, meaningOf, partOf, PLANS, readingsOf, SCALES, toneOf, weekDone, weekOf, written, type Has, type Measure, type Person, type Reading, type Who } from './vitalsFacts.ts';

const someone = (who: Who = 'adult', ...has: Has[]): Person => ({ id: 'a', name: 'Ana', who, has });
const at = (hour: number, day = 10, minute = 0): number => new Date(2027, 0, day, hour, minute).getTime();
const taken = (measure: Measure, when = at(8)): Reading => ({ ...measure, id: String(when), person: 'a', at: when });
const pressure = (upper: number, lower: number): Measure => ({ kind: 'pressure', upper, lower });
const keyOf = (measure: Measure, person = someone(), before?: Reading) => meaningOf(taken(measure), person, before).key;

test('the pressure of somebody who is 13 or more, at each limit', () => {
  assert.equal(keyOf(pressure(89, 70)), 'pressure-low');
  assert.equal(keyOf(pressure(90, 60)), 'pressure-well');
  assert.equal(keyOf(pressure(119, 79)), 'pressure-well');
  assert.equal(keyOf(pressure(120, 79)), 'pressure-bit');
  assert.equal(keyOf(pressure(118, 80)), 'pressure-bit');
  assert.equal(keyOf(pressure(139, 89)), 'pressure-bit');
  assert.equal(keyOf(pressure(140, 80)), 'pressure-high');
  assert.equal(keyOf(pressure(130, 90)), 'pressure-high');
  assert.equal(keyOf(pressure(180, 120)), 'pressure-high');
  assert.equal(keyOf(pressure(181, 100)), 'pressure-danger');
  assert.equal(keyOf(pressure(170, 121)), 'pressure-danger');
  // A low lower number does not hide a high upper one.
  assert.equal(keyOf(pressure(165, 55)), 'pressure-high');
});

test('with diabetes or a bad heart, it is high from 130/80', () => {
  assert.equal(keyOf(pressure(129, 79), someone('adult', 'diabetes')), 'pressure-bit');
  assert.equal(keyOf(pressure(130, 78), someone('adult', 'heart')), 'pressure-high-risk');
  assert.equal(keyOf(pressure(125, 80), someone('adult', 'diabetes')), 'pressure-high-risk');
  assert.equal(keyOf(pressure(150, 95), someone('adult', 'diabetes')), 'pressure-high');
});

test('while expecting, from 140/90 it is high and from 160/110 an emergency', () => {
  assert.equal(keyOf(pressure(139, 89), someone('pregnant')), 'pressure-well-pregnant');
  assert.equal(keyOf(pressure(140, 80), someone('pregnant')), 'pressure-high-pregnant');
  assert.equal(keyOf(pressure(120, 90), someone('pregnant')), 'pressure-high-pregnant');
  assert.equal(keyOf(pressure(160, 90), someone('pregnant')), 'pressure-danger-pregnant');
  assert.equal(keyOf(pressure(140, 110), someone('pregnant')), 'pressure-danger-pregnant');
  assert.equal(keyOf(pressure(85, 55), someone('pregnant')), 'pressure-low');
});

test("a child's pressure is written down and never judged", () => {
  (['child', 'baby', 'newborn'] as const).forEach((who) => [pressure(80, 50), pressure(150, 95), pressure(200, 130)].forEach((one) => assert.equal(keyOf(one, someone(who)), 'pressure-plain')));
});

test('a very high one is told differently the second time, within the hour', () => {
  const before = taken(pressure(190, 110), at(7, 10, 55));
  assert.equal(keyOf(pressure(186, 108), someone(), before), 'pressure-danger-again');
  assert.equal(keyOf(pressure(150, 95), someone(), before), 'pressure-high');
  assert.equal(keyOf(pressure(186, 108), someone(), taken(pressure(190, 110), at(5))), 'pressure-danger');
  assert.equal(keyOf(pressure(186, 108), someone(), taken(pressure(150, 90), at(7, 10, 55))), 'pressure-danger');
});

const sugar = (upper: number, when?: Measure['when']): Measure => ({ kind: 'sugar', upper, ...(when ? { when } : {}) });
test('sugar, with diabetes and without', () => {
  const [with_, without] = [someone('adult', 'diabetes'), someone()];
  assert.equal(keyOf(sugar(54), with_), 'sugar-least');
  assert.equal(keyOf(sugar(55), with_), 'sugar-low');
  assert.equal(keyOf(sugar(69), without), 'sugar-low');
  assert.equal(keyOf(sugar(70, 'before'), without), 'sugar-well');
  assert.equal(keyOf(sugar(99, 'before'), without), 'sugar-well');
  assert.equal(keyOf(sugar(100, 'before'), without), 'sugar-bit-new');
  assert.equal(keyOf(sugar(126, 'before'), without), 'sugar-high-new');
  assert.equal(keyOf(sugar(179, 'after'), without), 'sugar-well');
  assert.equal(keyOf(sugar(200, 'other'), without), 'sugar-high-new');
  assert.equal(keyOf(sugar(130, 'before'), with_), 'sugar-well');
  assert.equal(keyOf(sugar(131, 'before'), with_), 'sugar-bit');
  assert.equal(keyOf(sugar(179, 'after'), with_), 'sugar-well');
  assert.equal(keyOf(sugar(180, 'after'), with_), 'sugar-bit');
  assert.equal(keyOf(sugar(240, 'after'), with_), 'sugar-high');
  assert.equal(keyOf(sugar(300), with_), 'sugar-danger');
  assert.equal(keyOf(sugar(600), without), 'sugar-danger');
  assert.equal(keyOf(sugar(310), with_, taken(sugar(320), at(7, 10, 50))), 'sugar-danger-again');
});

test('sugar while expecting, and in a baby', () => {
  assert.equal(keyOf(sugar(95, 'before'), someone('pregnant')), 'sugar-well');
  assert.equal(keyOf(sugar(96, 'before'), someone('pregnant')), 'sugar-bit-pregnant');
  assert.equal(keyOf(sugar(120, 'after'), someone('pregnant', 'diabetes')), 'sugar-well');
  assert.equal(keyOf(sugar(121, 'after'), someone('pregnant', 'diabetes')), 'sugar-bit-pregnant');
  assert.equal(keyOf(sugar(200, 'after'), someone('pregnant')), 'sugar-high-pregnant');
  assert.equal(keyOf(sugar(60), someone('baby')), 'sugar-low-baby');
  assert.equal(keyOf(sugar(40), someone('newborn')), 'sugar-low-baby');
  assert.equal(keyOf(sugar(90), someone('newborn')), 'sugar-plain');
  assert.equal(keyOf(sugar(60), someone('child')), 'sugar-low');
});

const heat = (upper: number, place?: Measure['place']): Measure => ({ kind: 'heat', upper, ...(place ? { place } : {}) });
test('a fever, by where it is measured and by who has it', () => {
  assert.equal(keyOf(heat(34.9)), 'heat-cold');
  assert.equal(keyOf(heat(37.1)), 'heat-well');
  assert.equal(keyOf(heat(37.2)), 'heat-bit');
  assert.equal(keyOf(heat(37.4, 'mouth')), 'heat-well');
  assert.equal(keyOf(heat(37.5, 'mouth')), 'heat-bit');
  assert.equal(keyOf(heat(37.9, 'ear')), 'heat-well');
  assert.equal(keyOf(heat(39.4)), 'heat-high');
  assert.equal(keyOf(heat(40.5)), 'heat-danger');
  assert.equal(keyOf(heat(38.9), someone('child')), 'heat-bit-child');
  assert.equal(keyOf(heat(39), someone('child')), 'heat-high-child');
  assert.equal(keyOf(heat(40.5), someone('child')), 'heat-danger-child');
  assert.equal(keyOf(heat(38.5), someone('baby')), 'heat-bit-baby');
  assert.equal(keyOf(heat(39), someone('baby')), 'heat-danger-baby');
  assert.equal(keyOf(heat(37.3), someone('newborn')), 'heat-danger-newborn');
  assert.equal(keyOf(heat(38, 'rectal'), someone('newborn')), 'heat-danger-newborn');
  assert.equal(keyOf(heat(36.8), someone('newborn')), 'heat-well');
  assert.equal(keyOf(heat(34), someone('newborn')), 'heat-cold');
  assert.equal(keyOf(heat(37.6), someone('pregnant')), 'heat-bit-pregnant');
  assert.equal(keyOf(heat(38), someone('pregnant')), 'heat-danger-pregnant');
  assert.equal(keyOf(heat(38, 'ear'), someone('pregnant')), 'heat-danger-pregnant');
});

const oxygen = (upper: number): Measure => ({ kind: 'oxygen', upper });
test('oxygen, once and twice', () => {
  assert.equal(keyOf(oxygen(95)), 'oxygen-well');
  assert.equal(keyOf(oxygen(94)), 'oxygen-bit');
  assert.equal(keyOf(oxygen(92)), 'oxygen-high');
  assert.equal(keyOf(oxygen(89)), 'oxygen-high');
  assert.equal(keyOf(oxygen(88)), 'oxygen-danger');
  assert.equal(keyOf(oxygen(91), someone(), taken(oxygen(90), at(7, 10, 58))), 'oxygen-high-again');
  assert.equal(keyOf(oxygen(85), someone(), taken(oxygen(86), at(7, 10, 58))), 'oxygen-danger-again');
});

test('whatever is measured has words, and everything that worries has something to do', () => {
  const whos: Who[] = ['adult', 'pregnant', 'child', 'baby', 'newborn'];
  const people = whos.flatMap((who) => [someone(who), someone(who, 'diabetes'), someone(who, 'heart'), someone(who, 'diabetes', 'heart')]);
  const range = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => Number((from + i * step).toFixed(1)));
  const all: Measure[] = [
    ...range(50, 280, 5).flatMap((upper) => range(20, 200, 10).map((lower) => pressure(upper, lower))),
    ...range(20, 600, 1).flatMap((n) => [sugar(n), sugar(n, 'before'), sugar(n, 'after')]),
    ...range(30, 43, 0.1).flatMap((n) => [heat(n), heat(n, 'mouth'), heat(n, 'ear'), heat(n, 'rectal'), heat(n, 'forehead')]),
    ...range(50, 100, 1).map(oxygen),
  ];
  const seen = new Set<string>();
  people.forEach((person) => all.forEach((one) => [undefined, taken(one, at(7, 10, 50))].forEach((before) => {
    const { key, tone } = meaningOf(taken(one), person, before);
    seen.add(key);
    assert.ok(Object.hasOwn(MEANS, key), `${key}: ${written(one)} ${person.who}`);
    if (tone === 3) assert.ok(PLANS[key]?.call || PLANS[key]?.again || PLANS[key]?.signs, `${key} has nothing to do`);
  })));
  // And no words that nobody will ever read.
  assert.deepEqual(Object.keys(MEANS).filter((key) => !seen.has(key)), []);
});

test('the dial shows what is said: the same stretch, for everybody', () => {
  const near = (kind: Measure['kind'], person: Person, n: number, told: Partial<Measure> = {}) => {
    const { outer } = lookOf(kind, person, told);
    return outer.find(({ to }) => partOf(kind, n) < to)?.tone ?? outer.at(-1)!.tone;
  };
  KINDS.forEach((kind) => (['adult', 'pregnant', 'child', 'baby', 'newborn'] as const).forEach((who) => {
    const person = someone(who);
    const { min, max, decimals } = SCALES[kind];
    const step = decimals ? 0.1 : 1;
    Array.from({ length: Math.round((max - min) / step) }, (_, i) => Number((min + i * step).toFixed(1))).forEach((n) => assert.equal(near(kind, person, n), toneOf({ kind, upper: n }, person), `${kind} ${who} ${n}`));
    assert.ok(edgesOf(kind, person).outer.length <= 6, 'the dial has room for six stretches');
    const stops = lookOf(kind, person).outer.map(({ to }) => to);
    assert.deepEqual(stops, [...stops].sort((a, b) => a - b));
  }));
});

test('several become one: their average, and how many they were', () => {
  assert.deepEqual(averageOf([pressure(130, 84), pressure(127, 81)]), { kind: 'pressure', upper: 129, lower: 83, of: 2 });
  assert.equal(averageOf([{ ...pressure(130, 84), of: 2 }, pressure(120, 80)])?.of, 3);
  assert.equal(averageOf([heat(38.2), heat(38.5)])?.upper, 38.4);
  assert.equal(averageOf([{ ...pressure(130, 84), pulse: 70 }, { ...pressure(130, 84), pulse: 80 }])?.pulse, 75);
  assert.equal(averageOf([]), null);
});

test('it is written as the instrument writes it', () => {
  assert.equal(written(pressure(128, 82)), '128/82');
  assert.equal(written(heat(38)), '38.0');
  assert.equal(written(oxygen(97)), '97');
  assert.equal(written({ ...sugar(600), beyond: 'HI' }), 'HI');
  assert.equal(keyOf({ ...sugar(600), beyond: 'HI' }), 'sugar-danger');
  assert.equal(keyOf({ ...sugar(20), beyond: 'LO' }), 'sugar-least');
});

test('the book keeps the newest first, and each one with its own', () => {
  const book = [taken(pressure(120, 80), at(8)), { ...taken(pressure(140, 90), at(9)), person: 'b' }, taken(sugar(110), at(10))].reduce(kept, { people: [], readings: [] });
  assert.deepEqual(book.readings.map(({ upper }) => upper), [110, 140, 120]);
  assert.deepEqual(readingsOf(book, 'a', 'pressure').map(({ upper }) => upper), [120]);
});

test('morning, night, and neither', () => {
  assert.equal(halfOf(at(6)), 'morning');
  assert.equal(halfOf(at(11)), 'morning');
  assert.equal(halfOf(at(14)), null);
  assert.equal(halfOf(at(20)), 'night');
  assert.equal(halfOf(at(1)), 'night');
});

test('a week for the doctor fills as it is measured, and after midnight it is still last night', () => {
  const week = { person: 'a', from: '2027-01-10' };
  const readings = [taken(pressure(130, 80), at(7, 10)), taken(pressure(131, 82), at(0, 11, 30)), taken(pressure(128, 80), at(14, 11)), taken(sugar(100), at(7, 11)), { ...taken(pressure(150, 90), at(7, 12)), person: 'b' }, taken(pressure(126, 78), at(8, 17))];
  const days = weekOf(week, readings, new Date(2027, 0, 11, 9));
  assert.equal(days.length, 7);
  assert.deepEqual(days[0]!.slots.map(({ done }) => done), [true, true]);
  assert.deepEqual(days[1]!.slots.map(({ done }) => done), [false, false]);
  assert.deepEqual(days.map(({ past }) => past), [true, false, false, false, false, false, false]);
  assert.ok(days[1]!.today);
  assert.equal(weekDone(days), 2);
  assert.deepEqual(inWeek(week, readings).map(({ upper }) => upper), [130, 131, 128]);
});
