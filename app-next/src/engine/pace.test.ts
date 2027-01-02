import assert from 'node:assert/strict';
import { test } from 'node:test';
import { due, FASTEST_MS, freshPace, learn, sceneInterval, SHARPNESS, tooMuch } from './pace.ts';

/**
 * A pretend phone. Its screen ticks every `tick` ms and shows one finished picture a little after each tick, unless the
 * app is too busy to (`busy`). Our own code needs `own` ms for a frame, and its graphics `cost(n)` ms for frame n, one after
 * the other. It owns three pictures: with one on the screen and one waiting for its turn, the next cannot be begun; a phone
 * that is `deaf` never holds anybody back, and takes as many as it is given.
 */
type Phone = { tick?: number; own?: number; cost: (n: number) => number; ms: number; busy?: (at: number) => boolean; level?: number; deaf?: boolean };
const SHOWN_AFTER = 7;

function run({ tick = 1000 / 60, own = 1, cost, ms, busy = () => false, level = 0, deaf = false }: Phone) {
  const allowed = SHARPNESS[level]!;
  const begun: number[] = [];
  const waits: { at: number; waited: number }[] = [];
  const done: number[] = [];
  const shown: number[] = [];
  let behind = 0;
  let pace = freshPace();
  let gaveUpAt: number | null = null;
  let first = 0;
  let count = 0;
  let last = -Infinity;
  let free = 0;
  const showing = (ready: number, after: number) => {
    let n = Math.max(0, Math.ceil((Math.max(ready, after + 0.01) - SHOWN_AFTER) / tick));
    while (busy(n * tick) || n * tick + SHOWN_AFTER <= after) n += 1;
    return n * tick + SHOWN_AFTER;
  };
  for (let n = 0; n * tick < ms && gaveUpAt === null; n += 1) {
    const now = n * tick;
    // While the last tick was still waiting, this one never came.
    if (now < free || !due(pace, now - last)) continue;
    if (count === 0) first = now;
    count += 1;
    last = now;
    const i = begun.push(now) - 1;
    const said = now + own;
    done.push(Math.max(said, done[i - 1] ?? 0, deaf ? 0 : shown[i - 2] ?? 0) + cost(i + 1));
    shown.push(showing(done[i]!, shown[i - 1] ?? 0));
    free = said;
    behind = Math.max(behind, done.filter((at) => at > said).length);
    if (count < pace.batch) continue;
    const waited = done[i]! - said;
    free += waited;
    waits.push({ at: now, waited });
    pace = learn(pace, { frames: count, spread: said - first, own, waited }, allowed.limit);
    count = 0;
    if (tooMuch(pace, allowed)) gaveUpAt = free;
  }
  return { begun, waits, pace, gaveUpAt, behind, waitedFrom: (from: number) => waits.filter(({ at }) => at >= from).reduce((sum, { waited }) => sum + waited, 0), framesFrom: (from: number) => begun.filter((at) => at >= from).length };
}

test('a good phone draws every frame of its screen and hardly waits', () => {
  const told = run({ cost: () => 6, ms: 3000 });
  assert.ok(told.begun.length >= 178, String(told.begun.length));
  assert.ok(told.waitedFrom(500) < 2500 * 0.06, String(told.waitedFrom(500)));
  assert.equal(told.gaveUpAt, null);
});

test('a 90 Hz screen gets all its frames; a 120 Hz one every second, to save the battery', () => {
  assert.ok(Math.abs(run({ tick: 1000 / 90, cost: () => 4, ms: 2000 }).begun.length - 180) <= 2);
  assert.ok(Math.abs(run({ tick: 1000 / 120, cost: () => 4, ms: 2000 }).begun.length - 120) <= 2);
});

test('when the app was too busy to show a few pictures it goes on at full speed, and hardly waits', () => {
  const told = run({ cost: () => 6, ms: 4000, busy: (at) => (at > 500 && at < 560) || (at > 1500 && at < 1600) });
  assert.ok(told.framesFrom(1600) >= 135, String(told.framesFrom(1600)));
  assert.ok(told.waitedFrom(1700) < 2300 * 0.12, String(told.waitedFrom(1700)));
  assert.equal(told.gaveUpAt, null);
});

test('a phone that needs 25 ms finds its own rhythm', () => {
  const told = run({ cost: () => 25, ms: 6000 });
  assert.ok(told.framesFrom(1000) >= 145, String(told.framesFrom(1000)));
  assert.ok(told.waitedFrom(1000) < 5000 * 0.2, String(told.waitedFrom(1000)));
  assert.equal(told.gaveUpAt, null);
});

test('one that is only a little slower than its screen is not left with half of the frames', () => {
  const told = run({ cost: () => 18, ms: 6000 });
  assert.ok(told.framesFrom(1000) >= 5 * 36, String(told.framesFrom(1000)));
});

test('making the scene, and one frame that went wrong, are not taken for a slow phone', () => {
  const told = run({ cost: (n) => (n === 1 ? 700 : n === 80 ? 2400 : 8), ms: 8000 });
  assert.equal(told.gaveUpAt, null);
  assert.ok(told.framesFrom(7000) >= 58, String(told.framesFrom(7000)));
});

test('when the phone gets hot it slows down, and when it cools it comes back', () => {
  const told = run({ cost: (n) => (n > 100 && n < 220 ? 30 : 8), ms: 14000 });
  assert.equal(told.gaveUpAt, null);
  assert.ok(told.framesFrom(13000) >= 58, String(told.framesFrom(13000)));
});

test('sustained load triggers a resolution drop first and then spaces out frames', () => {
  const slow = run({ cost: () => 60, ms: 9000 });
  assert.ok(slow.gaveUpAt !== null && slow.gaveUpAt < 2500, String(slow.gaveUpAt));
  const worst = run({ cost: () => 300, ms: 20000 });
  assert.ok(worst.gaveUpAt !== null && worst.gaveUpAt < 4500, String(worst.gaveUpAt));
  // At the lower sharpness 300 ms frames require the extra delay.
  assert.equal(run({ cost: () => 60, ms: 9000, level: 1 }).gaveUpAt, null);
  assert.ok(run({ cost: () => 300, ms: 20000, level: 1 }).gaveUpAt !== null);
});

test('a phone that takes whatever it is given never has more than a few frames waiting', () => {
  // This one stopped answering in the market street: it was given sixty pictures a second and drew two.
  [40, 120, 500].forEach((cost) => {
    const told = run({ cost: () => cost, ms: 12000, level: 1, deaf: true });
    assert.ok(told.behind <= 3, `${cost}: ${told.behind}`);
  });
});

test('no single wait is long once the scene is made', () => {
  [20, 25, 33, 60, 110].forEach((cost) => {
    const told = run({ cost: () => cost, ms: 9000, level: 1 });
    const longest = Math.max(...told.waits.slice(3).map(({ waited }) => waited));
    assert.ok(longest <= 120, `${cost}: ${longest}`);
  });
});

test('code of our own that is slow counts as well', () => {
  const told = run({ own: 22, cost: () => 5, ms: 6000 });
  assert.ok(told.pace.cost >= 21, String(told.pace.cost));
});

test('it is never asked for more than the quickest pace', () => {
  assert.equal(due(freshPace(), FASTEST_MS - 1), false);
  assert.equal(due(freshPace(), FASTEST_MS), true);
});

test('one heavy scene keeps drawing at bounded load, recovers, and never disables another room',()=>{
  const last=SHARPNESS.length-1;
  let pace=freshPace();
  for(let i=0;i<22;i++) pace=learn(pace,{frames:1,spread:2,own:2,waited:480},SHARPNESS[last]!.limit);
  const spacing=sceneInterval(pace,last);
  assert.ok(Number.isFinite(spacing) && spacing>=960 && spacing<1500);
  assert.equal(sceneInterval(pace,0),0);
  assert.equal(sceneInterval(freshPace(),last),0);
  assert.equal(pace.batch,1);
  for(let i=0;i<10;i++) pace=learn(pace,{frames:1,spread:2,own:2,waited:11},SHARPNESS[last]!.limit);
  assert.equal(sceneInterval(pace,last),0);
  assert.ok(due(pace,17));
});
