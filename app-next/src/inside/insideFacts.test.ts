import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gas } from '../engine/insideGas.ts';
import type { Machine } from '../engine/insideScene.ts';
import { tap } from '../engine/insideTap.ts';
import { toilet } from '../engine/insideToilet.ts';
import { GUIDES, PARTS, THINGS, TROUBLES, type GuideId, type Thing } from '../words/inside.ts';
import { aloud, back, beginning, daysLeft, FAULT, follow, helpWords, labelsFor, litresADay, rateOf, roughly, standAt, startOf, stepAt, troublesOf, weigh } from './insideFacts.ts';

const MACHINES: Record<Thing, Machine> = { toilet, tap, gas };
const ids = Object.keys(GUIDES) as GuideId[];

test('every piece of a machine has words, and every word has a piece', () => {
  THINGS.forEach((thing) => {
    assert.deepEqual(Object.keys(PARTS[thing]).sort(), [...MACHINES[thing].parts].sort());
    assert.deepEqual(Object.keys(MACHINES[thing].seats).sort(), [...MACHINES[thing].parts].sort());
  });
});

test('a guide only asks a machine for what it can do', () => {
  ids.forEach((id) => {
    const { parts, rest } = MACHINES[GUIDES[id].thing];
    const can = new Set(['open', 'apart', ...Object.keys(rest)]);
    const stands = [...(GUIDES[id].shows ? [FAULT] : []), ...GUIDES[id].steps.keys()].map((step) => standAt({ guide: id, step }));
    stands.forEach(({ pose, part, glow }) => {
      assert.ok(Object.keys(pose).every((key) => can.has(key)), `${id}: ${Object.keys(pose).join()}`);
      assert.ok([part, ...Object.keys(glow)].every((name) => name === null || parts.includes(name)), `${id}: ${part}`);
    });
  });
});

test('every guide comes to an end, whatever is answered', () => {
  const ends = (id: GuideId, step: number, seen: readonly GuideId[]): boolean => {
    const at = stepAt({ guide: id, step })!;
    const tos = at.answers?.map(({ to }) => to) ?? ['next' as const];
    return tos.every((to) => {
      if (to === 'done' || to === 'help') return true;
      if (to === 'next') return GUIDES[id].steps[step + 1] ? ends(id, step + 1, seen) : true;
      return !seen.includes(to) && GUIDES[to].thing === GUIDES[id].thing && ends(to, 0, [...seen, to]);
    });
  };
  ids.forEach((id) => assert.ok(ends(id, 0, [id]), id));
});

test('what somebody sees happen leads somewhere that exists', () => {
  THINGS.flatMap((thing) => TROUBLES[thing].map(({ to }) => ({ thing, to }))).forEach(({ thing, to }) => assert.equal(startOf(to).thing, thing));
});

test('a leak of gas is never repaired at home', () => {
  const said = GUIDES.leak.steps.map(aloud).join(' ');
  assert.match(GUIDES.leak.why, /No la arreglés vos/);
  assert.doesNotMatch(said, /apretá|cambiá|quitá/i);
});

test('water is shut before anything is taken off', () => {
  const [flapper, washer] = [standAt({ guide: 'flapper', step: 3 }), standAt({ guide: 'washer', step: 5 })];
  assert.equal(flapper.pose.gone, 1);
  assert.equal(flapper.pose.supply, 0);
  assert.equal(washer.pose.stem, 1);
  assert.equal(washer.pose.supply, 0);
  // And when it is over, all is back in its place with the water open.
  const last = standAt({ guide: 'washer', step: GUIDES.washer.steps.length - 1 }).pose;
  assert.deepEqual([last.stem, last.nut, last.grip, last.cap, last.washer, last.supply], [0, 0, 0, 0, 0, 1]);
});

test('an answer leads on, and the way back is the same way', () => {
  const first = [beginning('runs')];
  assert.equal(first[0]!.step, 0);
  const second = follow(first, 'next');
  assert.ok(second.kind === 'guide' && second.path.at(-1)!.step === 1);
  const other = follow(second.path, 'flapper');
  assert.ok(other.kind === 'guide' && other.path.at(-1)!.guide === 'flapper' && other.path.at(-1)!.step === FAULT);
  assert.deepEqual(back(other.path), second);
  assert.deepEqual(back(first), { kind: 'home' });
  assert.equal(follow([{ guide: 'dye', step: 3 }], 'done').kind, 'done');
  assert.match(helpWords('toilet', other.path), /el inodoro\. Se oye correr el agua todo el tiempo\. Ya probé a cambiarle el sapito, y sigue igual\./);
  assert.doesNotMatch(helpWords('toilet', first), /Ya probé/);
});

test('it opens where it is told to, and at the toilet when it is told nothing it knows', () => {
  assert.deepEqual(startOf('dye.3').page, { kind: 'guide', path: [{ guide: 'dye', step: 3 }] });
  assert.deepEqual(startOf('dye.99').page, { kind: 'guide', path: [{ guide: 'dye', step: FAULT }] });
  assert.deepEqual(startOf('smell'), { thing: 'gas', page: { kind: 'smell' } });
  assert.deepEqual(startOf('tap'), { thing: 'tap', page: { kind: 'home' } });
  assert.deepEqual(startOf('constructor'), { thing: 'toilet', page: { kind: 'home' } });
  assert.deepEqual(startOf(undefined), { thing: 'toilet', page: { kind: 'home' } });
});

test('a piece knows what it can be guilty of', () => {
  assert.ok(troublesOf('tap', 'washer').some(({ to }) => to === 'washer'));
  assert.equal(troublesOf('toilet', 'bowl').length, 0);
});

test('drops become litres as the Geological Survey counts them', () => {
  const every = (ms: number, many: number) => Array.from({ length: many }, (_, i) => i * ms);
  assert.equal(rateOf(every(1000, 4)), null);
  assert.equal(rateOf(every(1000, 6)), 60);
  // One that was missed changes nothing.
  assert.equal(rateOf([0, 1000, 2000, 4000, 5000, 6000]), 60);
  // 60 a minute are 86,400 a day: 21.6 litres.
  assert.equal(litresADay(60), 21.6);
  assert.equal(roughly(21.6), '22');
  assert.equal(roughly(4.32), '4.3');
  assert.equal(roughly(648), '650');
});

test('a cylinder is weighed against its tare', () => {
  assert.deepEqual(weigh({ total: 0, tare: 20, size: 25, unit: 'lb' }), null);
  assert.equal(weigh({ total: 45.5, tare: 20.5, size: 25, unit: 'lb' })!.verdict, 'whole');
  assert.equal(weigh({ total: 44.7, tare: 20.5, size: 25, unit: 'lb' })!.verdict, 'almost');
  const short = weigh({ total: 41.5, tare: 20.5, size: 25, unit: 'lb' })!;
  assert.equal(short.verdict, 'short');
  assert.equal(short.missing, 4);
  // 11.34 kilos are 25 pounds.
  assert.equal(weigh({ total: 21.34, tare: 10, size: 25, unit: 'kg' })!.verdict, 'whole');
  assert.equal(weigh({ total: 10, tare: 20, size: 25, unit: 'lb' })!.verdict, 'odd');
  assert.equal(weigh({ total: 60, tare: 20, size: 25, unit: 'lb' })!.verdict, 'odd');
  assert.equal(daysLeft({ gas: 10, size: 25, days: 30 }), 20);
  assert.equal(daysLeft({ gas: 25, size: 25, days: 3 }), null);
});

test('names around it never cover one another and stay inside', () => {
  const spots = Array.from({ length: 9 }, (_, i) => ({ part: String(i), x: 0.4 + 0.02 * i, y: 0.5 + 0.01 * i }));
  const labels = labelsFor(spots, 390, 340);
  assert.equal(labels.length, 9);
  (['left', 'right'] as const).forEach((side) => {
    const rows = labels.filter((label) => label.side === side).map(({ at }) => at);
    assert.ok(rows.length >= 4);
    assert.ok(rows.every((at, i) => at >= 0 && at <= 340 && (i === 0 || at - rows[i - 1]! >= 30.9)), rows.join());
  });
});
