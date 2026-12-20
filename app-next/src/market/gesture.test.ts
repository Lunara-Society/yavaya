import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  after, anchor, arrivalMs, catchFrame, createDirector, families, fps, retarget, seekTime, takes, withinTake,
  type Pose, type Selection,
} from './gesture.ts';

const track: number[][] = JSON.parse(readFileSync('src/market/palm.json', 'utf8'));

test('each district varies its reaches and exchanges independently', () => {
  const direct = createDirector();
  for (const pose of ['receive','exchange'] as const) {
    const first = families.map((_, id) => direct(pose, id));
    assert.equal(first.length, 16);
    assert.equal(new Set(first.slice(0, 3)).size, 3);
    for (let id = 15; id >= 0; --id) {
      assert.notEqual(direct(pose, id), first[id]);
      assert.equal(direct(pose, id), first[id]);
    }
  }
  assert.equal(new Set(Array.from({ length: 3 }, () => direct('hold', 1))).size, 3);
  assert.notEqual(direct('ready', null), direct('ready', null));
});

test('all 16 districts receive, exchange and release without replaying the intro', () => {
  for (let target = 0; target < 16; target++) {
    assert.equal(retarget('ready', target), 'receive');
    assert.equal(after('receive', target), 'hold');
    assert.equal(retarget('hold', target), 'exchange');
    assert.equal(after('exchange', target), 'hold');
    assert.equal(retarget('hold', null), 'lower');
    assert.equal(after('lower', null), 'ready');
    assert.equal(after('lower', target), 'receive');
  }
});

test('rapid taps redirect light while the elbow or head is already moving', () => {
  assert.equal(retarget('receive', 4), 'receive');
  assert.equal(retarget('receive', null), 'receive');
  assert.equal(after('receive', null), 'lower');
  assert.equal(retarget('exchange', 11), 'exchange');
  assert.equal(after('exchange', null), 'lower');
  assert.equal(retarget('hold', 2, takes.hold[1].start + 80), 'hold');
  assert.equal(after('hold', 0), 'hold');
  assert.equal(after('ready', null), 'ready');
});

test('changing direction during descent picks up the same hand position at every frame', () => {
  const lower = takes.lower[0];
  assert.equal(retarget('lower', 2), 'catchUp');
  for (let f = lower.start; f < lower.end; f++) {
    assert.deepEqual(track[catchFrame(f)], track[f]);
  }
  assert.equal(catchFrame(lower.end + 5), takes.catchUp[0].start);
  assert.equal(after('catchUp', null), 'lower');
  assert.equal(after('catchUp', 0), 'hold');
});

test('all performance takes join cleanly and reject stale frames after a seek', () => {
  assert.equal(track.length, 3766);
  const raised = track[takes.hold[0].start], down = track[0];
  let start = 0;
  for (const key of Object.keys(takes) as Pose[]) {
    for (const section of takes[key]) {
      assert.equal(section.start, start);
      assert.equal(withinTake(section, start - 1), false);
      assert.equal(withinTake(section, section.end + 10), false);
      assert.deepEqual(track[start], ['ready', 'receive', 'catchUp', 'listen', 'ack'].includes(key) ? down : raised);
      const finish = ['ready', 'lower', 'listen', 'ack'].includes(key) ? down : raised;
      for (let f = section.end - 1; f < section.end + 10; f++) {
        assert(withinTake(section, f));
        assert.deepEqual(track[f], finish);
      }
      start = section.end + 10;
    }
  }
  assert.equal(start, track.length);
});

test('the contact frame fits the portrait and the light arrives on time', () => {
  for (const take of [...takes.receive, ...takes.exchange]) {
    const duration = arrivalMs(take, take.start);
    assert(duration >= 500 && duration <= 1000);
    assert.equal(Math.round(duration / 1000 * fps), take.contact - take.start);
    assert.equal(arrivalMs(take, take.end - 4), 305);
    for (let f = take.contact; f < take.end; ++f) {
      const p = anchor(track, f);
      assert(p.x + .329 / 2 < 1.001 && p.x > .70);
      assert(p.y > .19 && p.y < .32);
    }
  }
});

test('all tap combinations end in the last selected state', () => {
  const choices: Selection[] = [null, ...families.map((_, i) => i)];
  for (const a of choices) for (const b of choices) for (const c of choices) {
    let pose: Pose = 'ready';
    for (const id of [a,b,c]) pose = retarget(pose, id);
    pose = after(after(pose, c), c);
    assert.equal(pose, c === null ? 'ready' : 'hold');
  }
});

test('millisecond precision cannot push a seek into the previous take', () => {
  for (let f=0; f<track.length; ++f) {
    const at = Math.floor(1000 * seekTime(f)) / 1000;
    assert(at >= f / fps);
    assert.equal(Math.round(at * fps), f);
  }
});
