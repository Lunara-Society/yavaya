import assert from 'node:assert/strict';
import { test } from 'node:test';
import { districtPath, districtPaths } from './pages.ts';
import { showcases } from './showcase.ts';
import { screenForPath } from '../roxi/driver.ts';

test('every district shown in the app has a full page', () => {
  for (const { key, title } of showcases) assert.ok(districtPath(key), `${title} (${key}) has no page`);
  assert.equal(new Set(Object.values(districtPaths)).size, Object.keys(districtPaths).length, 'two districts share a page');
});

test('Mercadito opens the shop, and every other district its own room, inside the app', () => {
  assert.deepEqual(screenForPath(districtPath('mercado')!), { kind: 'shop', query: '' });
  for (const { key } of showcases.filter((s) => s.key !== 'mercado')) {
    assert.deepEqual(screenForPath(districtPath(key)!), { kind: 'hub', district: key }, key);
  }
});

test('an unknown district has no page', () => {
  assert.equal(districtPath('nowhere'), null);
});
