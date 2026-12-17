import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeFilm, shouldPlay } from './playback.ts';

test('autoplay, pause, resume, return to bag, explicit replay', () => {
  const start = changeFilm('poster', 'autoplay');
  assert.equal(start, 'playing');
  const paused = changeFilm(start, 'toggle');
  assert.equal(paused, 'paused');
  assert.equal(changeFilm(paused, 'autoplay'), 'paused');
  assert.equal(changeFilm(paused, 'toggle'), 'playing');
  const end = changeFilm('playing', 'ended');
  assert.equal(end, 'finished');
  assert.equal(changeFilm(end, 'autoplay'), 'finished');
  assert.equal(changeFilm(end, 'toggle'), 'playing');
});
test('stop, inactive app, marketplace browser and failure all silence the player', () => {
  assert.equal(shouldPlay('playing', true, false), true);
  assert.equal(shouldPlay('playing', false, false), false);
  assert.equal(shouldPlay('playing', true, true), false);
  assert.equal(shouldPlay(changeFilm('playing', 'stop'), true, false), false);
  assert.equal(changeFilm('error', 'ended'), 'error');
  assert.equal(changeFilm('error', 'toggle'), 'error');
  assert.equal(changeFilm('playing', 'pause'), 'paused');
});
test('reduced motion can leave the poster still until a deliberate tap', () => {
  assert.equal(shouldPlay('poster', true, false), false);
  assert.equal(changeFilm('poster', 'toggle'), 'playing');
});
