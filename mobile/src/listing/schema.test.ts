/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: prices in minor units */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GENERATED_DISCLOSURE, absolute, comparable, fromFeed, fromRoxi, kindOf, planFor, presentationOf, type Listing } from './schema.ts';

const BASE = 'https://yavaya.lat';
const feedItem = { id: 'a1', title: 'Moto 150cc', detail: 'Q 9,500', place: 'Antigua', image: 'https://yavaya.lat/media/m1', path: '/mercadito/a1', featured: false, at: '2026-12-01T10:00:00Z' };

test('every district of the app has a kind, and an unknown one is "other"', () => {
  ['mercadito', 'yavayago', 'services', 'work', 'community', 'sanctuary', 'animals', 'hogar', 'movilidad', 'salud', 'aprender', 'negocios', 'campo', 'barrio', 'diaspora'].forEach((d) => {
    assert.notEqual(kindOf(d), 'other', d);
  });
  assert.equal(kindOf('future-district'), 'other');
});

test('a feed item keeps its own words: the price line is text, never parsed into an amount', () => {
  const l = fromFeed('mercadito', feedItem);
  assert.equal(l.kind, 'product');
  assert.deepEqual(l.price, { text: 'Q 9,500', minor: null, currency: null });
  assert.equal(l.location, 'Antigua');
  assert.equal(l.media.length, 1);
  assert.equal(l.model3d, null);
  assert.equal(l.permissions.act, 'member');
});

test('a feed item without a price or photo has none: nothing is filled in', () => {
  const l = fromFeed('animals', { ...feedItem, detail: 'Rescate Ana', image: null, path: '/animals/x' });
  assert.equal(l.price, null);
  assert.deepEqual(l.media, []);
  assert.equal(presentationOf(l).mode, 'card');
});

test('a Roxi result with the server\'s amount gets a comparable price and an absolute photo', () => {
  const l = fromRoxi({ title: 'Moto', detail: 'Q 9,500 · Antigua', url: '/mercadito/a1', scope: 'mercadito', image: '/media/m1', price: { minor: 950000, currency: 'GTQ' }, place: 'Antigua' }, BASE);
  assert.equal(l.price?.minor, 950000);
  assert.equal(l.price?.currency, 'GTQ');
  assert.equal(l.media[0].uri, 'https://yavaya.lat/media/m1');
  assert.equal(presentationOf(l).mode, 'depth');
});

test('an older server without the extra fields still gives a valid listing', () => {
  const l = fromRoxi({ title: 'Plomero', detail: 'Servicios · Mixco', url: '/services/requests/9' }, BASE);
  assert.equal(l.district, 'services');
  assert.equal(l.kind, 'service');
  assert.equal(l.price, null);
  assert.equal(l.permissions.view, 'members');
});

test('a generated 3D model is always shown with the words that say it is not the item', () => {
  const base = fromFeed('mercadito', feedItem);
  const generated: Listing = { ...base, model3d: { uri: 'x.glb', provenance: 'generated' } };
  const own: Listing = { ...base, model3d: { uri: 'y.glb', provenance: 'listing' } };
  const g = presentationOf(generated);
  const o = presentationOf(own);
  assert.ok(g.mode === 'model' && g.disclosure === GENERATED_DISCLOSURE);
  assert.ok(o.mode === 'model' && o.disclosure === null);
});

test('prices are compared only when the server sent amounts in one currency', () => {
  const card = (minor: number, currency: string, url: string) => fromRoxi({ title: url, detail: '', url, price: { minor, currency } }, BASE);
  const same = [card(950000, 'GTQ', '/mercadito/a'), card(700000, 'GTQ', '/mercadito/b'), card(820000, 'GTQ', '/mercadito/c')];
  assert.deepEqual(comparable(same)?.ranked.map((l) => l.key), ['/mercadito/b', '/mercadito/c', '/mercadito/a']);
  assert.equal(comparable([card(1, 'GTQ', '/m/a'), card(2, 'MXN', '/m/b')]), null);
  assert.equal(comparable([fromFeed('mercadito', feedItem), fromFeed('mercadito', { ...feedItem, path: '/mercadito/z' })]), null, 'text prices are never ranked');
  assert.equal(planFor(same).act, 'compare');
});

test('Roxi\'s plan: nothing, one brought forward, several lined up', () => {
  assert.equal(planFor([]).act, 'empty');
  assert.equal(planFor([fromFeed('mercadito', feedItem)]).act, 'present');
  assert.equal(planFor([fromFeed('work', { ...feedItem, path: '/work/posts/1' }), fromFeed('animals', { ...feedItem, path: '/animals/2' })]).act, 'line-up');
});

test('absolute() keeps full addresses and joins paths once', () => {
  assert.equal(absolute(BASE, 'https://cdn.x/a.jpg'), 'https://cdn.x/a.jpg');
  assert.equal(absolute(`${BASE}/`, '/media/a'), 'https://yavaya.lat/media/a');
  assert.equal(absolute(BASE, null), null);
});
