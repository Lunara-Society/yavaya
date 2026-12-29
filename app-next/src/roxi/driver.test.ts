import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROOMS } from '../hub/rooms.ts';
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

test('every district opens its own room, and a board post opens in the app', () => {
  assert.deepEqual(screenForPath('/salud'), { kind: 'hub', district: 'salud' });
  assert.deepEqual(screenForPath('/work/'), { kind: 'hub', district: 'trabajo' });
  assert.deepEqual(screenForPath('/sanctuary?x=1'), { kind: 'hub', district: 'santuario' });
  assert.deepEqual(screenForPath(`/hogar/${ID}`), { kind: 'tool', district: 'hogar', tool: 'post', with: ID });
  assert.equal(screenForPath(`/work/${ID}`), null);
  assert.equal(screenForPath('/hogar/new'), null);
  assert.equal(screenForPath('/toString'), null);
});

test('an alert, a seller’s page and a scanned deal open their tool', () => {
  assert.deepEqual(screenForPath('/salud/compania'), { kind: 'tool', district: 'salud', tool: 'company' });
  assert.deepEqual(screenForPath('/salud/buenos-dias'), { kind: 'tool', district: 'salud', tool: 'sunrise' });
  assert.deepEqual(screenForPath('/salud/buenos-dias/K7MT4QXB'), { kind: 'tool', district: 'salud', tool: 'sunrise', with: 'K7MT4QXB' });
  assert.equal(screenForPath('/salud/buenos-dias/K7MT4QXB/otro'), null);
  assert.deepEqual(screenForPath('/members/9367-4947'), { kind: 'tool', district: 'mercado', tool: 'stall', with: '9367-4947' });
  assert.deepEqual(screenForPath('/trato/aZ09_-x'), { kind: 'tool', district: 'mercado', tool: 'deal', with: 'aZ09_-x' });
  // The family's private link is for a browser: the app has nothing more to say there.
  assert.equal(screenForPath('/salud/compania/aZ09_-x'), null);
  assert.equal(screenForPath('/members/9367-4947/tarjeta'), null);
});

test('every tool has an address inside the app, and nothing else does', () => {
  assert.deepEqual(screenForPath('/app/hogar/works?with=4x5'), { kind: 'tool', district: 'hogar', tool: 'works', with: '4x5' });
  assert.deepEqual(screenForPath('/app/campo/moon'), { kind: 'tool', district: 'campo', tool: 'moon' });
  assert.deepEqual(screenForPath('/app/mercado/ask?with=se%20fue%20la%20luz'), { kind: 'tool', district: 'mercado', tool: 'ask', with: 'se fue la luz' });
  assert.deepEqual(screenForPath('/app/negocios/fiado'), { kind: 'fiado' });
  assert.deepEqual(screenForPath('/app/violeta'), { kind: 'hub', district: 'violeta' });
  assert.equal(screenForPath('/app/hogar/moon'), null);
  assert.equal(screenForPath('/app/nada/works'), null);
  assert.equal(screenForPath('/app/hogar/works/otro'), null);
  assert.equal(screenForPath('/app/films/x.mp4'), null);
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

test('back goes to where they came from, and never round in circles', () => {
  const at = () => { const { screen } = driver.get(); return screen ? [screen.kind, 'tool' in screen ? screen.tool : '', 'query' in screen ? screen.query : ''].filter(Boolean).join(':') : 'stage'; };
  driver.close();
  driver.show({ kind: 'shop', query: '' });
  driver.show({ kind: 'shop', query: 'bici' });
  driver.show({ kind: 'hub', district: 'mercado' });
  driver.show({ kind: 'tool', district: 'mercado', tool: 'stall' });
  driver.show({ kind: 'listing', id: ID });
  driver.back();
  assert.equal(at(), 'tool:stall');
  driver.show({ kind: 'hub', district: 'mercado' });
  driver.back();
  assert.equal(at(), 'shop:bici');
  driver.back();
  assert.equal(at(), 'stage');
});

test('a tool opened from outside folds into its room, and from there to the stage', () => {
  driver.close();
  driver.go('/salud/medicinas');
  driver.show({ kind: 'hub', district: 'salud' }, true);
  driver.back();
  assert.equal(driver.get().screen, null);
});

test('Aprender has just its room, even from an old class or post link', () => {
  const empty = { kind: 'hub', district: 'aprender' };
  assert.deepEqual(ROOMS.aprender, { path: '/aprender', stage: 'empty', tools: [] });
  for (const path of ['/aprender', '/app/aprender', '/aprender/'+ID, '/app/aprender/letters?with=casa',
      '/app/aprender/cards', '/app/aprender/english', '/app/aprender/read', '/app/aprender/board']) {
    assert.deepEqual(screenForPath(path), empty, path);
  }
  driver.close();
  driver.go('/app/aprender');
  driver.show({kind:'tool', district:'aprender', tool:'cards'});
  assert.deepEqual(driver.get().screen, empty);
  driver.back();
  assert.equal(driver.get().screen, null);
  assert.deepEqual(screenForPath('/app/trabajo/english'), {kind:'tool',district:'trabajo',tool:'english'});
  assert.deepEqual(screenForPath('/app/salud/read'), {kind:'tool',district:'salud',tool:'read'});
});
