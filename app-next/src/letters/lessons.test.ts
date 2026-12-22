import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL_IDS, knownAfter, LESSONS, partsOf, reviewOf, signsOf, stepsOf, VOWELS_ID, whole } from './lessons.ts';
import { strokesOf } from './paths.ts';
import { PICTURES } from './pictures.ts';
import { shapeOf } from './shapes.ts';

test('what a word needs is told apart', () => {
  assert.deepEqual([...signsOf('queso')], ['que', 'e', 's', 'o']);
  assert.deepEqual([...signsOf('co-ci-na')], ['c', 'o', 'ce', 'i', 'n', 'a']);
  assert.deepEqual([...signsOf('guía')], ['gue', 'i', 'a']);
  assert.deepEqual([...signsOf('agua')], ['a', 'g', 'u']);
  assert.deepEqual([...signsOf('carro')], ['c', 'a', 'rr', 'o']);
  assert.ok(signsOf('trabajo').has('r+') && signsOf('plato').has('l+') && !signsOf('alto').has('l+'));
});

test('no lesson asks for a letter that was not learned yet', () => {
  LESSONS.forEach(({ id, word, words, family, line }) => {
    const known = knownAfter(id);
    [word, ...words, ...family, line].forEach((text) => signsOf(text).forEach((sign) => assert.ok(known.has(sign), `${id}: "${text}" needs "${sign}"`)));
  });
});

test('every lesson uses what is new in it, and in the end all is known', () => {
  LESSONS.forEach(({ id, word, words, signs }) => {
    assert.ok(signsOf(word).has(signs[0]!), `${id}: its word does not have "${signs[0]}"`);
    signs.forEach((sign) => assert.ok([word, ...words].some((text) => signsOf(text).has(sign)), `${id}: nothing has "${sign}"`));
    assert.ok([...words, ''].length === 5, id);
  });
  const known = knownAfter(LESSONS.at(-1)!.id);
  [...'abcdefghijklmnñopqrstuvwxyz'].filter((letter) => letter !== 'q').forEach((letter) => assert.ok(known.has(letter), letter));
  assert.equal(new Set(ALL_IDS).size, ALL_IDS.length);
});

test('syllables put together give the word, and all of it can be cut in stone', () => {
  LESSONS.forEach(({ word, words, letters, family }) => [word, ...words, ...letters, ...family].forEach((text) => {
    [...whole(text)].forEach((letter) => assert.ok(shapeOf(letter), `${text}: ${letter}`));
    assert.ok(partsOf(text).every((part) => signsOf(part).size > 0), text);
  }));
});

test('what is asked can be answered', () => {
  ALL_IDS.forEach((id) => [0, 1, 2].forEach((time) => {
    const steps = stepsOf(id, time);
    assert.ok(steps.length > 8, id);
    steps.forEach((step) => {
      if (step.kind === 'which') { assert.equal(step.of.length, 3, `${id} ${step.ask}`); assert.equal(new Set(step.of).size, 3); assert.ok(step.of.includes(step.ask)); }
      if (step.kind === 'build') partsOf(step.word).forEach((part) => assert.ok(step.tiles.includes(part), `${step.word} ${step.tiles}`));
      if (step.kind === 'mean') { assert.equal(new Set(step.of).size, 3); assert.ok(step.of.includes(LESSONS.find(({ word }) => word === step.word)!.picture)); }
    });
  }));
  assert.notDeepEqual(stepsOf(LESSONS[5]!.id, 0), stepsOf(LESSONS[5]!.id, 1));
  assert.ok(stepsOf(VOWELS_ID).filter(({ kind }) => kind === 'trace').length === 10);
  assert.deepEqual(stepsOf('nothing'), []);
});

test('what was learned is asked again, and only that', () => {
  assert.deepEqual(reviewOf(['dedo', VOWELS_ID], 0), []);
  const done = ['dedo', 'ola', 'lima', 'mesa'];
  const known = LESSONS.filter(({ id }) => done.includes(id)).flatMap(({ word, words }) => [word, ...words]);
  const steps = reviewOf(done, 2);
  assert.ok(steps.length >= 10);
  steps.forEach((step) => { if (step.kind === 'which' || step.kind === 'read') assert.ok(known.includes(step.kind === 'which' ? step.ask : step.word)); });
  assert.notDeepEqual(steps, reviewOf(done, 3));
});

test('every picture is made of strokes that stay on its page', () => {
  Object.entries(PICTURES).forEach(([name, path]) => {
    const strokes = strokesOf(path);
    assert.ok(strokes.length > 0, name);
    strokes.flat().forEach(([x, y]) => assert.ok(x > 0 && x < 48 && y > 0 && y < 48, `${name} ${x} ${y}`));
  });
});

test('a drawn line is followed as it is drawn', () => {
  assert.deepEqual(strokesOf('M1 2h3v-1l-2 1z'), [[[1, 2], [4, 2], [4, 1], [2, 2], [1, 2]]]);
  // Two numbers after a move are a line.
  assert.deepEqual(strokesOf('m1 1 2 0-1 3'), [[[1, 1], [3, 1], [2, 4]]]);
  const round = strokesOf('M20 10a10 10 0 1 0-20 0 10 10 0 0 0 20 0')[0]!;
  round.forEach(([x, y]) => assert.ok(Math.abs(Math.hypot(x - 10, y - 10) - 10) < 1e-6));
  assert.deepEqual(round.at(-1), [20, 10]);
});
