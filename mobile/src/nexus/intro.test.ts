/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: seconds of the film */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INTRO_FULL, INTRO_NONE, INTRO_SHORT, INTRO_WAIT, SHEETS, introFrame, introKindFor } from './intro.ts';

test('AX-D079: the full film tells its story in order: Guardian, sky, room, Roxi, worlds, bars open, bar', () => {
  const f = (s: number) => introFrame(INTRO_FULL, s);
  assert.equal(f(0).guardian, 0, 'the Guardian starts at the centre, as the launch screen left it');
  assert.equal(f(0).sky, 0);
  assert.ok(f(1.6).sky > 0.4 && f(1.6).room === 0, 'the sky lights before the room');
  assert.ok(f(3.0).room > 0.6 && f(3.0).entry < 0.2, 'the room is lit before Roxi forms');
  assert.ok(f(4.2).entry > 0.5 && f(4.2).rise < 0.2, 'Roxi forms before the worlds rise');
  assert.ok(f(5.5).bars === 1 && f(5.5).chrome === 0, 'the bars stay closed and the header hidden while the worlds rise');
  assert.ok(f(7.3).bars === 0 && f(7.3).chrome === 1 && f(7.3).nav === 1);
  assert.equal(f(SHEETS[INTRO_FULL].total).held, false, 'at the end the home is no longer held');
});

test('AX-D079: every channel only grows (nothing flickers back), and the short film is short', () => {
  ([INTRO_FULL, INTRO_SHORT] as const).forEach((kind) => {
    const total = SHEETS[kind].total;
    const frames = Array.from({ length: 200 }, (_, i) => introFrame(kind, (i / 199) * total));
    (['guardian', 'sky', 'room', 'chrome', 'entry', 'rise', 'nav'] as const).forEach((ch) => {
      frames.slice(1).forEach((fr, i) => assert.ok(fr[ch] >= frames[i][ch] - 1e-9, `${ch} went back at frame ${i} of film ${kind}`));
    });
  });
  assert.ok(SHEETS[INTRO_SHORT].total <= 3, 'the short film is three seconds at most');
  assert.ok(SHEETS[INTRO_FULL].total <= 8, 'the full film is eight seconds at most');
  assert.equal(SHEETS[INTRO_SHORT].bars, null, 'no film bars on the short one');
});

test('AX-D079: a skip brings everything in and sends the Guardian and the bars away', () => {
  const f = introFrame(INTRO_FULL, 1, 1);
  (['sky', 'room', 'chrome', 'entry', 'rise', 'nav'] as const).forEach((ch) => assert.equal(f[ch], 1, ch));
  assert.equal(f.bars, 0);
  assert.equal(f.guardianAlpha, 0);
});

test('AX-D079: waiting, the screen is the launch screen: black with the Guardian; no film, the home as it is', () => {
  const w = introFrame(INTRO_WAIT, 5);
  assert.ok(w.held && w.sky === 0 && w.room === 0 && w.entry === 0 && w.guardianAlpha === 1 && w.guardian === 0);
  const none = introFrame(INTRO_NONE, 0);
  assert.ok(!none.held && none.entry === 1 && none.chrome === 1);
});

test('AX-D079: which film: the full one the first time, the short one after, none with reduced motion or switched off', () => {
  assert.equal(introKindFor({ enabled: true, reducedMotion: false, seenFull: false }), INTRO_FULL);
  assert.equal(introKindFor({ enabled: true, reducedMotion: false, seenFull: true }), INTRO_SHORT);
  assert.equal(introKindFor({ enabled: true, reducedMotion: true, seenFull: false }), INTRO_NONE);
  assert.equal(introKindFor({ enabled: false, reducedMotion: false, seenFull: false }), INTRO_NONE);
});
