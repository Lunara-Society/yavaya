import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LETTERS, shapeOf, write, type Dot } from './shapes.ts';
import { BEGIN, follow, isDone, pointAt, pouredAt, roadOf, type Spot } from './trace.ts';

const ALPHABET = [...'abcdefghijklmnñopqrstuvwxyzáéíóúüABCDEFGHIJKLMNÑOPQRSTUVWXYZÁÉÍÓÚ'];
const alone = (letter: string) => roadOf(write(letter, 1));
/** A hand that follows every stroke, a little shaky. */
const trace = (letter: string, shake: number) => {
  const road = alone(letter);
  const hand = road.strokes.flatMap(({ length }, stroke) => Array.from({ length: 41 }, (_, i): Dot => { const [x, y] = pointAt(road, { stroke, at: (i / 40) * length }); return [x + Math.sin(i * 1.7) * shake, y + Math.cos(i * 2.3) * shake]; }));
  return { road, end: hand.reduce<Spot>((spot, finger) => follow(road, spot, finger), BEGIN) };
};

test('every letter of Spanish can be written, small and large, with its accents', () => {
  ALPHABET.forEach((letter) => assert.ok(shapeOf(letter), letter));
  assert.equal(LETTERS.length, ALPHABET.length);
  assert.equal(shapeOf(' '), null);
  assert.equal(shapeOf('constructor'), null);
});

test('every letter stays on its slab', () => {
  ALPHABET.forEach((letter) => write(letter, 1).strokes.flat().forEach(([x, y]) => assert.ok(x > 0.03 && x < 0.97 && y > 0.03 && y < 0.97, `${letter} ${x} ${y}`)));
  write('Guadalupe', 0.42).strokes.flat().forEach(([x, y]) => assert.ok(x > 0 && x < 1 && y > 0 && y < 0.42));
});

test('a hand that follows it fills it, also when it shakes', () => {
  ALPHABET.forEach((letter) => { const { road, end } = trace(letter, 0.03); assert.ok(isDone(road, end), letter); });
});

test('the gold waits for a finger that strays, and does not jump to the end', () => {
  const road = alone('a');
  assert.deepEqual(follow(road, BEGIN, [0.02, 0.02]), BEGIN);
  // The end of the round part is next to its beginning: touching there does not finish it.
  const [x, y] = pointAt(road, { stroke: 0, at: road.strokes[0]!.length });
  assert.ok(pouredAt(road, follow(road, BEGIN, [x, y])) < road.length * 0.2);
  // Backwards, nothing is taken away.
  const half: Spot = { stroke: 0, at: road.strokes[0]!.length / 2 };
  assert.deepEqual(follow(road, half, pointAt(road, { stroke: 0, at: half.at * 0.7 })).at >= half.at, true);
});

test('a dot is only touched', () => {
  const road = alone('i');
  const down = follow(road, { stroke: 1, at: 0 }, pointAt(road, { stroke: 1, at: 0 }));
  assert.ok(isDone(road, down));
});
