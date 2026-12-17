import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buttonCalls, HIDDEN, next, type Presence, type PresenceEvent } from './presence.ts';

const run = (events: PresenceEvent['type'][], from: Presence = HIDDEN): Presence =>
  events.reduce((state, type) => next(state, { type } as PresenceEvent), from);

test('greeting: she appears, idles, and leaves when the greeting ends', () => {
  assert.equal(run(['call']).phase, 'appearing');
  assert.equal(run(['call', 'appeared']).phase, 'idle');
  assert.equal(run(['call', 'appeared', 'dismiss']).phase, 'leaving');
  assert.deepEqual(run(['call', 'appeared', 'dismiss', 'left']), HIDDEN);
});

test('asked to leave while appearing, she finishes appearing first, then leaves', () => {
  const s = run(['call', 'dismiss']);
  assert.equal(s.phase, 'appearing');
  assert.equal(run(['call', 'dismiss', 'appeared']).phase, 'leaving');
});

test('called again while appearing cancels a pending leave', () => {
  assert.equal(run(['call', 'dismiss', 'call', 'appeared']).phase, 'idle');
});

test('called back while leaving, she finishes leaving, then appears again', () => {
  const leaving = run(['call', 'appeared', 'dismiss']);
  assert.equal(run(['call'], leaving).phase, 'leaving');
  assert.equal(run(['call', 'left'], leaving).phase, 'appearing');
  assert.deepEqual(run(['call', 'dismiss', 'left'], leaving), HIDDEN);
});

test('clip ends that arrive in the wrong phase change nothing', () => {
  assert.deepEqual(run(['appeared']), HIDDEN);
  assert.deepEqual(run(['left']), HIDDEN);
  assert.equal(run(['call', 'left']).phase, 'appearing');
  assert.equal(run(['call', 'appeared', 'appeared']).phase, 'idle');
});

test('dismiss while hidden does nothing', () => {
  assert.deepEqual(run(['dismiss']), HIDDEN);
});

test('the button calls her when she is away or leaving, and ends her visit when she is here', () => {
  assert.equal(buttonCalls(HIDDEN), true);
  assert.equal(buttonCalls(run(['call'])), false);
  assert.equal(buttonCalls(run(['call', 'appeared'])), false);
  assert.equal(buttonCalls(run(['call', 'appeared', 'dismiss'])), true);
  assert.equal(buttonCalls(run(['call', 'appeared', 'dismiss', 'call'])), false);
});

test('Mercadito shortcut hands off at any greeting phase and ignores stale clip events', () => {
  for (const s of [run(['call']), run(['call', 'appeared']), run(['call','appeared','dismiss'])]) {
    const market = run(['market','appeared','left'], s);
    assert.deepEqual(market, HIDDEN);
    assert.equal(buttonCalls(market), true);
    assert.equal(run(['call'], market).phase, 'appearing');
  }
});
