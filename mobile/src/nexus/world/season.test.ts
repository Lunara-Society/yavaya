/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: calendar dates and hours */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { seasonAt } from './season.ts';
import { buildDiorama } from './dioramas.ts';
import { greetingFor } from '../greeting.ts';

const count = (g: THREE.Object3D): number => {
  let n = 0;
  g.traverse((o) => { if (o instanceof THREE.Mesh) n += o.geometry.getAttribute('position').count; });
  return n;
};

test('December decorates; January does not; November does not', () => {
  assert.equal(seasonAt(new Date(2026, 11, 5, 12)).december, true);
  assert.equal(seasonAt(new Date(2027, 0, 2, 12)).december, false);
  assert.equal(seasonAt(new Date(2026, 10, 30, 12)).december, false);
});

test('fireworks only from 23:55 on New Year’s Eve to 00:30 on New Year’s Day', () => {
  assert.equal(seasonAt(new Date(2026, 11, 31, 23, 54)).fireworks, false);
  assert.equal(seasonAt(new Date(2026, 11, 31, 23, 55)).fireworks, true);
  assert.equal(seasonAt(new Date(2027, 0, 1, 0, 29)).fireworks, true);
  assert.equal(seasonAt(new Date(2027, 0, 1, 0, 30)).fireworks, false);
  assert.equal(seasonAt(new Date(2026, 11, 25, 0, 10)).fireworks, false);
});

test('in December the gathering places carry their decorations; other worlds are unchanged', () => {
  const dec = { december: true, fireworks: false };
  const off = { december: false, fireworks: false };
  ['mercadito', 'community', 'barrio', 'sanctuary'].forEach((id) => assert.ok(count(buildDiorama(id, dec).group) > count(buildDiorama(id, off).group), id));
  assert.equal(count(buildDiorama('campo', dec).group), count(buildDiorama('campo', off).group));
});

test('the greeting follows the clock', () => {
  assert.equal(greetingFor(8), 'Buenos días');
  assert.equal(greetingFor(12), 'Buenas tardes');
  assert.equal(greetingFor(18.9), 'Buenas tardes');
  assert.equal(greetingFor(19), 'Buenas noches');
  assert.equal(greetingFor(2), 'Buenas noches');
  assert.equal(greetingFor(5), 'Buenos días');
});
