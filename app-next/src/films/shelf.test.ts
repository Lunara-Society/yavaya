import assert from 'node:assert/strict';
import test from 'node:test';
import { toBring, toDrop, whole } from './shelf.ts';

const films = { salud: { file: 'salud-aa.mp4', bytes: 30 }, hogar: { file: 'hogar-bb.mp4', bytes: 40 }, campo: { file: 'campo-cc.mp4', bytes: 50 } };
const nothingInside = () => false;

test('only the films the phone does not have whole are brought', () => {
  const kept = [{ name: 'salud-aa.mp4', bytes: 30 }, { name: 'hogar-bb.mp4', bytes: 12 }];
  assert.deepEqual(toBring(films, nothingInside, kept).map(({ file }) => file), ['hogar-bb.mp4', 'campo-cc.mp4']);
  assert.equal(whole(films.hogar, kept), false);
});

test('an app that carries its films inside brings none, and gives back the room they took', () => {
  const kept = [{ name: 'salud-aa.mp4', bytes: 30 }];
  assert.deepEqual(toBring(films, () => true, []), []);
  assert.deepEqual(toDrop(films, () => true, kept), ['salud-aa.mp4']);
});

test('a film that was replaced leaves with the pieces of a download that never ended', () => {
  const kept = [{ name: 'salud-old.mp4', bytes: 28 }, { name: 'salud-aa.mp4', bytes: 30 }, { name: 'hogar-bb.mp4.part', bytes: 3 }];
  assert.deepEqual(toDrop(films, nothingInside, kept), ['salud-old.mp4', 'hogar-bb.mp4.part']);
});
