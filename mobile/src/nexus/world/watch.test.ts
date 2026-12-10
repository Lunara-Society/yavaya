/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: frame times and frame rates */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WATCH, advanceWatch, makeWatch, probed, type Verdict, type Watch } from './watch.ts';

/** Run frames at a steady rate; `pixels` answers each look. Returns every verdict and the looks taken. */
function run(seconds: number, fps: number, entryAt: (t: number) => number, pixels: (look: number) => boolean, skipSpeed = false) {
  const dt = 1 / fps;
  const frames = Math.round(seconds * fps);
  return Array.from({ length: frames }).reduce<{ w: Watch; verdicts: Verdict[]; looks: number }>((acc) => {
    const a = advanceWatch(acc.w, dt, entryAt(acc.w.seconds + dt));
    const verdicts = a.verdict === 'none' ? acc.verdicts : [...acc.verdicts, a.verdict];
    if (!a.probe) return { w: a.w, verdicts, looks: acc.looks };
    const p = probed(a.w, pixels(acc.looks));
    return { w: p.w, verdicts: p.verdict === 'none' ? verdicts : [...verdicts, p.verdict], looks: acc.looks + 1 };
  }, { w: makeWatch(skipSpeed), verdicts: [], looks: 0 });
}

const entryOver = (s: number) => (t: number) => Math.min(1, t / s);

test('no look at the pixels while Roxi and the cases are still building (the old random fallback)', () => {
  const r = run(1.2, 60, entryOver(1.6), () => false);
  assert.equal(r.looks, 0);
  assert.deepEqual(r.verdicts, []);
});

test('the first look comes once the entry has finished', () => {
  const r = run(2, 60, entryOver(1.6), () => true);
  assert.equal(r.looks, 1);
  assert.deepEqual(r.verdicts, ['drawn']);
});

test('if the entry never reports finished, the room is still checked after a few seconds', () => {
  const r = run(WATCH.latestFirstProbeS + 0.2, 60, () => 0.2, () => true, true);
  assert.equal(r.looks, 1);
});

test('one or two empty looks are not enough to give up; a later look that finds pixels wins', () => {
  const r = run(4, 60, entryOver(1.6), (look) => look >= 2);
  assert.equal(r.looks, 3);
  assert.ok(r.verdicts.includes('drawn'));
  assert.ok(!r.verdicts.includes('blank'));
});

test('a room that stays empty look after look hands back to 2D', () => {
  const r = run(5, 60, entryOver(1.6), () => false);
  assert.equal(r.looks, WATCH.blankStrikes);
  assert.deepEqual(r.verdicts, ['blank']);
});

test('a slow warm-up does not count: the first two seconds are not measured', () => {
  // 8 fps for the warm-up, then a healthy 30.
  const dt = (t: number) => (t < WATCH.warmS ? 1 / 8 : 1 / 30);
  const end = WATCH.warmS + WATCH.windowS + 0.5;
  const state = { w: makeWatch(false), verdicts: [] as Verdict[] };
  Array.from({ length: 400 }).forEach(() => {
    if (state.w.seconds > end) return;
    const a = advanceWatch(state.w, dt(state.w.seconds), 1);
    state.w = a.probe ? probed(a.w, true).w : a.w;
    if (a.verdict !== 'none') state.verdicts.push(a.verdict);
  });
  assert.ok(!state.verdicts.includes('slow'));
  assert.ok(state.verdicts.includes('proven'));
});

test('a phone that really cannot keep up (10 fps after warm-up) hands back to 2D', () => {
  const r = run(WATCH.warmS + WATCH.windowS + 1, 10, () => 1, () => true);
  assert.ok(r.verdicts.includes('slow'));
  assert.ok(!r.verdicts.includes('proven'));
});

test('a phone at 20 fps keeps the room and is remembered as proven', () => {
  const r = run(WATCH.warmS + WATCH.windowS + 1, 20, () => 1, () => true);
  assert.deepEqual(r.verdicts, ['drawn', 'proven']);
});

test('on a proven phone speed is never judged again', () => {
  const r = run(10, 8, () => 1, () => true, true);
  assert.ok(!r.verdicts.includes('slow'));
  assert.deepEqual(r.verdicts, ['drawn', 'proven']);
});

test('AX-D070: coming back to the home (entry already finished), the room is not judged in its first moments', () => {
  const finished = () => 1;
  const early = run(WATCH.earliestFirstProbeS - 0.1, 60, finished, () => false);
  assert.equal(early.looks, 0);
  assert.deepEqual(early.verdicts, []);
  const r = run(WATCH.earliestFirstProbeS + 0.1, 60, finished, () => true);
  assert.equal(r.looks, 1);
  assert.deepEqual(r.verdicts, ['drawn']);
});

test('AX-D070: a room that only starts drawing a second late on its return is kept', () => {
  const r = run(4, 60, () => 1, (look) => look >= 1);
  assert.ok(!r.verdicts.includes('blank'));
  assert.ok(r.verdicts.includes('drawn'));
});
