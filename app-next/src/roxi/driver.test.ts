import assert from 'node:assert/strict';
import { test } from 'node:test';
import { driver, screenForPath } from './driver.ts';

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e';

test('the Mercadito, with or without a search, opens the shop', () => {
  assert.deepEqual(screenForPath('/mercadito'), { kind: 'shop', query: '' });
  assert.deepEqual(screenForPath('/mercadito?q=heladera'), { kind: 'shop', query: 'heladera' });
});

test('a listing path opens that listing; the selling page opens the sell screen with Roxi’s draft', () => {
  assert.deepEqual(screenForPath(`/mercadito/${ID.toUpperCase()}`), { kind: 'listing', id: ID });
  assert.deepEqual(screenForPath('/mercadito/publish', { title: 'Bici' }), { kind: 'sell', fields: { title: 'Bici' } });
  assert.deepEqual(screenForPath('/mercadito/mine'), { kind: 'mine' });
  assert.deepEqual(screenForPath('/fiado'), { kind: 'fiado' });
});

test('pages the app has no screen for stay on the website', () => {
  assert.equal(screenForPath('/trabajo'), null);
  assert.equal(screenForPath('/mercadito/abc'), null);
  assert.equal(screenForPath(`/mercadito/${ID}/edit`), null);
});

test('go shows the screen and tells the member; close goes back to the stage', () => {
  const seen: string[] = [];
  const stop = driver.subscribe(() => seen.push(driver.get().screen?.kind ?? 'stage'));
  assert.equal(driver.go('/mercadito?q=bici'), true);
  assert.equal(driver.go('/comunidad'), false);
  driver.close();
  stop();
  assert.deepEqual(seen, ['shop', 'stage']);
});
