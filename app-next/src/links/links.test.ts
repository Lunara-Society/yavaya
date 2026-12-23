import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pathOf } from './links.ts';

test('only Yavaya’s own links open a screen', () => {
  assert.equal(pathOf('https://yavaya.lat/mercadito?q=bici'), '/mercadito?q=bici');
  assert.equal(pathOf('https://yavaya.lat/mercadito/listo#t=Bici'), '/mercadito/listo#t=Bici');
  assert.equal(pathOf('https://www.yavaya.lat/trato/aZ09'), '/trato/aZ09');
  assert.equal(pathOf('http://yavaya.lat/mercadito'), null);
  assert.equal(pathOf('https://yavaya.lat.example.com/mercadito'), null);
  assert.equal(pathOf('yavaya://auth?code=1'), null);
  assert.equal(pathOf('hola'), null);
});
