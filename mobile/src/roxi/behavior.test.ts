/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: seconds and targets */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEHAVE, REST_BEHAVIOR, behave, mindOf, type Behavior, type Signals } from './behavior.ts';
import { deform, poseAt, TEX } from '../nexus/roxiPuppet.ts';

const base: Omit<Signals, 't'> = { dt: 1 / 60, target: 0, attending: false, examine: 0, news: false, voice: 'none', emotion: 'calm', still: false };

/** Run from `from` to `to` seconds with signals given per time. */
function run(b0: Behavior, from: number, to: number, sig: (t: number) => Partial<Signals>): { b: Behavior; trace: Behavior[] } {
  const frames = Math.round((to - from) * 60);
  const trace: Behavior[] = [];
  const b = Array.from({ length: frames }).reduce<Behavior>((b, _, k) => {
    const t = from + (k + 1) / 60;
    const next = behave(b, { ...base, t, ...sig(t) });
    trace.push(next);
    return next;
  }, b0);
  return { b, trace };
}

test('intention before movement: her gaze turns first, her body only after a beat', () => {
  const { trace } = run(REST_BEHAVIOR, 0, 1, () => ({ target: 1 }));
  const at = (s: number) => trace[Math.round(s * 60) - 1];
  assert.ok(at(0.15).look > 0.5, 'gaze already moving');
  assert.equal(at(0.15).body, 0, 'body still');
  assert.ok(at(BEHAVE.anticipateS + 0.3).body > 0.2, 'body follows');
  assert.ok(at(0.5).look > at(0.5).body, 'gaze stays ahead');
});

test('a district coming to her makes her anticipate, then she settles', () => {
  const { trace, b } = run(REST_BEHAVIOR, 0, 2, (t) => ({ target: t > 0.5 ? 0.8 : 0 }));
  assert.ok(trace.some((x) => x.act === 'anticipating'));
  assert.equal(b.act, 'idle');
});

test('a success makes her nod once, and acknowledging outranks a calmer act at once', () => {
  const { trace } = run(REST_BEHAVIOR, 0, 2, (t) => ({ news: t > 0.5 && t < 0.52, attending: true }));
  const nods = new Set(trace.map((x) => x.nodAt).filter((n) => n > 0));
  assert.equal(nods.size, 1);
  assert.ok(trace.some((x) => x.act === 'acknowledging'));
});

test('she examines the world in front of her: head lowered while it turns, released after', () => {
  const ex = run(REST_BEHAVIOR, 0, 3, () => ({ examine: 1 }));
  assert.equal(ex.b.act, 'examining');
  assert.ok(ex.b.hold > 0.8);
  const after = run(ex.b, 3, 6, () => ({ examine: 0 }));
  assert.ok(after.b.hold < 0.05);
});

test('no flicker: a calmer act waits for the dwell before it replaces a livelier one', () => {
  const flick = run(REST_BEHAVIOR, 0, 1, (t) => ({ attending: Math.floor(t * 30) % 2 === 0 }));
  const changes = flick.trace.filter((x, i) => i > 0 && x.act !== flick.trace[i - 1].act).length;
  assert.ok(changes <= 3, `changed ${changes} times`);
});

test('voice comes first: listening, thinking (looking aside) and speaking', () => {
  assert.equal(run(REST_BEHAVIOR, 0, 0.5, () => ({ voice: 'listening' })).b.act, 'listening');
  const thinking = run(REST_BEHAVIOR, 0, 2, () => ({ voice: 'thinking', target: 1 })).b;
  assert.equal(thinking.act, 'thinking');
  assert.ok(Math.abs(thinking.look - BEHAVE.thinkingLook) < 0.05);
  assert.equal(run(REST_BEHAVIOR, 0, 0.5, () => ({ voice: 'speaking', news: true })).b.act, 'speaking');
});

test('emotions are restrained: focused halves her idle sway; warmth stays small', () => {
  const focused = run(REST_BEHAVIOR, 0, 5, () => ({ emotion: 'focused' })).b;
  assert.ok(Math.abs(focused.sway - 0.5) < 0.05);
  const warm = run(REST_BEHAVIOR, 0, 5, () => ({ emotion: 'warm' })).b;
  assert.ok(warm.warmth > 0.1 && warm.warmth <= 0.12);
});

test('whatever she does, her photograph bends only a little (no point moves 50 px of 2048)', () => {
  const extreme = { ...run(REST_BEHAVIOR, 0, 4, () => ({ target: 1, examine: 1, emotion: 'warm' as const })).b, engage: 1 };
  [0, 1.1, 2.2, 3.3].forEach((t) => {
    const pts = deform(poseAt(t, { ...mindOf(extreme), nodAt: t - 0.45 }, false));
    pts.forEach((q, k) => assert.ok(Math.hypot(q.x - TEX[k].x, q.y - TEX[k].y) < 50, `point ${k}`));
  });
});

test('with reduced motion she does not anticipate or sway', () => {
  const { trace } = run(REST_BEHAVIOR, 0, 1, () => ({ target: 1, still: true }));
  assert.ok(trace.every((x) => x.act !== 'anticipating'));
  assert.equal(trace.at(-1)?.sway, 0);
});
