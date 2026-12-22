import assert from 'node:assert/strict';
import test from 'node:test';
import { PARTS } from '../engine/motoShape.ts';
import { burntOf, doneAgo, doneUnknown, everyOf, kmOn, MAKERS, moodsOf, planOf, SPECS, tellDays, TIMED, unitOf, WALK, type Act, type Done, type Fill, type Ride, type Timed } from './motoFacts.ts';

const TODAY = '2026-12-22';
const ride = (more: Partial<Ride> = {}): Ride => ({ model: 'xr', reading: { km: 12000, on: TODAY }, counts: true, week: 350, done: [], own: {}, wrong: [], without: [], ...more });
const did = (part: Timed, act: Act, km: number, on = '2026-12-01'): Done => ({ part, act, km, on });
const due = (it: Ride, part: Timed, on = TODAY) => planOf(it, on).find((one) => one.part === part)!;
/** Everything done just now, so that one thing can be looked at alone. */
const all = (it: Ride, km = 12000): Done[] => TIMED.flatMap((part) => (['look', 'renew'] as const).filter((act) => everyOf(it, part, act)).map((act) => did(part, act, km, TODAY)));

test('every part of the 3D motorcycle that wears out has its maker’s numbers, and lights are for every ride', () => {
  assert.deepEqual([...TIMED, 'lights'].sort(), [...PARTS].sort());
  const empty = Object.entries(MAKERS).flatMap(([model, rules]) => Object.entries(rules).filter(([, rule]) => !Object.values(rule).some(({ km, months }) => km || months)).map(([part]) => `${model} ${part}`));
  assert.deepEqual(empty, []);
});

test('a motorcycle without a manual gets the shortest wait of all, never a longer one', () => {
  const longer = TIMED.flatMap((part) => (['look', 'renew'] as const).flatMap((act) => {
    const strict = MAKERS.other[part][act];
    return (['xr', 'ybr', 'fz', 'boxer'] as const).filter((model) => {
      const theirs = MAKERS[model][part][act];
      return Boolean(theirs?.km && (!strict?.km || strict.km > theirs.km)) || Boolean(theirs?.months && (!strict?.months || strict.months > theirs.months));
    }).map((model) => `${model} ${part} ${act}`);
  }));
  assert.deepEqual(longer, []);
});

test('the kilometres go on between two looks at the counter', () => {
  const it = ride({ reading: { km: 12000, on: '2026-12-08' } });
  assert.equal(kmOn(it, '2026-12-08'), 12000);
  assert.equal(kmOn(it, TODAY), 12700);
  assert.equal(kmOn(it, '2026-12-01'), 12000);
});

test('Honda’s chain, every thousand: fine, soon, now and late', () => {
  const at = (last: number) => due(ride({ done: [did('chain', 'look', last, TODAY)] }), 'chain');
  assert.deepEqual([at(11500).mood, at(11150).mood, at(10990).mood, at(10800).mood], ['fine', 'soon', 'now', 'late']);
  assert.equal(at(11500).km, 500);
  assert.equal(at(10800).km, -200);
  // Fifty a day: ten days for the five hundred that are left.
  assert.equal(at(11500).day, '2027-01-01');
});

test('oil is changed once a year, also in one that hardly moves', () => {
  const still = ride({ week: 20, done: [did('oil', 'renew', 11900, '2025-12-20')] });
  const { mood, by, day } = due(still, 'oil');
  assert.deepEqual([mood, by, day], ['now', 'time', '2026-12-20']);
});

test('a new one: the first service, and nothing it cannot need yet', () => {
  const it = ride({ model: 'fz', reading: { km: 600, on: TODAY } });
  const oil = due(it, 'oil');
  assert.deepEqual([oil.mood, oil.km], ['fine', 400]);
  assert.equal(due(it, 'fluid').mood, 'fine');
  // The chain does not wait for the first service.
  assert.deepEqual([due(it, 'chain').mood, due(it, 'chain').km], ['unknown', null]);
  assert.equal(due(ride({ model: 'fz', reading: { km: 950, on: TODAY } }), 'oil').mood, 'soon');
});

test('one bought used: nobody knows, and it says so', () => {
  const moods = moodsOf(planOf(ride(), TODAY));
  assert.deepEqual(Object.values(moods).every((mood) => mood === 'unknown'), false);
  assert.equal(moods.oil, 'unknown');
  // At 12,000 its air filter has not reached its first change, at 16,000.
  assert.equal(moods.air, 'fine');
  // Without a counter that counts, not even that is known.
  assert.equal(due(ride({ counts: false, reading: { km: 0, on: TODAY } }), 'air').mood, 'unknown');
});

test('nobody remembers when: it is due today, and counted from there', () => {
  const it = ride();
  const guess = doneUnknown(it, 'oil', 'renew', TODAY);
  assert.equal(due({ ...it, done: [guess] }, 'oil').mood, 'now');
  assert.equal(due({ ...it, done: [guess, did('oil', 'renew', 12000, TODAY)] }, 'oil').mood, 'fine');
  assert.equal(due({ ...it, done: [doneUnknown(it, 'fluid', 'renew', TODAY)] }, 'fluid').mood, 'now');
});

test('cleaned and changed are two things, and a new one is also clean', () => {
  const it = ride({ model: 'ybr', done: [did('plug', 'renew', 6000), did('plug', 'look', 9000)] });
  // Cleaned 3,000 ago and changed 6,000 ago: today it is changed.
  assert.deepEqual([due(it, 'plug').act, due(it, 'plug').mood], ['renew', 'now']);
  assert.equal(due({ ...it, done: [...it.done, did('plug', 'renew', 12000, TODAY)] }, 'plug').mood, 'fine');
  // Only ever cleaned: its age is counted from the first time.
  assert.deepEqual(due(ride({ model: 'ybr', done: [did('air', 'look', 5500), did('air', 'look', 11500)] }), 'air').act, 'renew');
});

test('what was written some days ago is put at the kilometres of that day', () => {
  assert.deepEqual(doneAgo(ride(), 'chain', 'look', 10, TODAY), { part: 'chain', act: 'look', on: '2026-12-12', km: 11500 });
});

test('the rider’s own kilometres win over the maker’s', () => {
  const it = ride({ own: { chain: { look: 300 } }, done: [did('chain', 'look', 11690, TODAY)] });
  assert.equal(due(it, 'chain').mood, 'now');
});

test('what was seen to be wrong goes first, lights too', () => {
  const it = ride({ wrong: ['lights'] });
  const plan = planOf({ ...it, done: [...all(it), did('chain', 'look', 9000)] }, TODAY);
  assert.deepEqual([plan[0]!.part, plan[0]!.mood], ['lights', 'late']);
  assert.equal(planOf({ ...it, wrong: ['brakes'] }, TODAY).filter(({ part }) => part === 'brakes').length, 1);
});

test('a motorcycle that stops with a cable has no fluid to change', () => {
  assert.ok(!planOf(ride({ without: ['fluid'] }), TODAY).some(({ part }) => part === 'fluid'));
});

test('the phone says it once, groups what comes together and says again what comes round', () => {
  const it = ride();
  const days = tellDays({ ...it, done: all(it) }, TODAY);
  assert.ok(days.length > 0 && days.every(({ day }) => day > TODAY));
  const gaps = days.slice(1).map(({ day }, i) => (new Date(day).getTime() - new Date(days[i]!.day).getTime()) / 86_400_000);
  assert.ok(gaps.every((gap) => gap > 3), String(gaps));
  // A thousand kilometres are twenty days: the chain comes round, whether or not somebody writes it down.
  assert.deepEqual(days.filter(({ parts }) => parts.includes('chain')).map(({ day }) => day), ['2027-01-11', '2027-01-31', '2027-02-20', '2027-03-12', '2027-04-01'].filter((day) => day <= '2027-04-01'));
  // What is already due is on the screen; not done four days later, the phone says it.
  assert.deepEqual(tellDays({ ...it, done: [did('chain', 'look', 9000)] }, TODAY)[0], { day: '2026-12-26', parts: ['chain'] });
  // What nobody knows has no day.
  assert.ok(!tellDays(it, TODAY).some(({ parts }) => parts.includes('oil')));
});

test('what each kilometre costs, from what was paid at the pump', () => {
  const fill = (km: number, paid: number, volume = 0): Fill => ({ id: String(km), on: TODAY, km, paid, volume });
  assert.equal(burntOf([fill(12000, 200)], 'litre'), null);
  assert.equal(burntOf([fill(12000, 200), fill(12010, 200)], 'litre'), null);
  // 200 córdobas ran it 140 km; what was put in the last time has not been ridden yet.
  const { perKm, perUnit, sure } = burntOf([fill(12000, 200, 4), fill(12140, 250, 5)], 'litre')!;
  assert.deepEqual([perKm.toFixed(2), perUnit, sure], ['1.43', 35, false]);
  assert.equal(burntOf([fill(12000, 200), fill(12140, 250, 5)], 'litre')!.perUnit, null);
  assert.equal(burntOf([fill(12000, 30, 1), fill(12500, 30, 1)], 'gallon')!.odd, true);
  assert.equal(burntOf([fill(12000, 30, 1), fill(12130, 30, 1)], 'gallon')!.odd, false);
  assert.deepEqual([unitOf('ni'), unitOf('gt'), unitOf(null)], ['litre', 'gallon', 'gallon']);
});

test('what is printed for each maker makes sense, and one walks round it once', () => {
  const strange = Object.entries(SPECS).filter(([, { air, slack, oil }]) => [...air.alone, ...air.two].some((pounds) => pounds < 20 || pounds > 40) || air.two[1] < air.alone[1] || slack[0] >= slack[1] || oil.litres < 0.7 || oil.litres > 1.5).map(([model]) => model);
  assert.deepEqual(strange, []);
  assert.equal(new Set(WALK).size, WALK.length);
});
