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

import { readFileSync } from 'node:fs';
import { focusDistrict, marketId, showcases, type Focus } from './showcase.ts';
import { families } from './gesture.ts';

test('every palm asset has its own district film, with Mercadito as the only shop', () => {
  const pairs = {
      "Mercadito": "mercado",
      "Santuario": "santuario",
      "Movilidad": "movilidad",
      "Servicios": "servicios",
      "Trabajo": "trabajo",
      "YavayaGo": "yavayago",
      "Comunidad": "comunidad",
      "Animales": "animales",
      "Espacio Violeta": "violeta",
      "Hogar": "hogar",
      "Salud y Bienestar": "salud",
      "Aprender": "aprender",
      "Negocios": "negocios",
      "Campo": "campo",
      "Barrio": "barrio",
      "Diáspora": "diaspora"
  };
  assert.equal(marketId, 0);
  assert.equal(showcases[marketId].key, 'mercado');
  assert.equal(showcases.length, families.length);
  assert.deepEqual(Object.fromEntries(showcases.map(e => [e.title, e.key])), pairs);
  const source = readFileSync('src/market/showcase.ts', 'utf8');
  for (const {key, title} of showcases) {
    const entry = source.split("'" + title + "': {")[1].split('},')[0];
    assert.ok(entry.includes('/nexus/' + key + '.png'));
    assert.ok(entry.includes(key === 'mercado' ? '/mercadito-v2.mp4' : '/films/' + key + '.mp4'));
  }
});

test('only a matching arrival opens a film, even on a fast switch or back press', () => {
  const start: Focus = { id: null, phase: 'hand' };
  for (const [id] of showcases.entries()) {
    const pick = {type: 'pick', id} as const;
    const done = {type: 'arrived', id} as const;
    const hold = focusDistrict(start, pick);
    const zoom = focusDistrict(hold, pick);
    assert.deepEqual(hold, {id, phase:'hand'});
    assert.deepEqual(zoom, {id, phase:'zoom'});
    const showing = focusDistrict(zoom, done);
    assert.deepEqual(showing, {id, phase:'film'});
    assert.deepEqual(focusDistrict(showing, {type:'cancel'}), hold);
    assert.deepEqual(focusDistrict(focusDistrict(zoom, {type:'cancel'}), done), hold);
    for (const [other] of showcases.entries()) {
      if (other === id) continue;
      const changed = focusDistrict(zoom, {type:'pick',id:other});
      assert.deepEqual(focusDistrict(changed, done), {id:other, phase:'hand'});
      const next = focusDistrict(changed, {type:'pick',id:other});
      assert.deepEqual(focusDistrict(next, done), {id:other,phase:'zoom'});
    }
  }
  assert.deepEqual(focusDistrict(start, {type:'pick',id:99}),start);
});
