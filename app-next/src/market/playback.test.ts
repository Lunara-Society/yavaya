import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeFilm, shouldPlay, sanctuaryHeight } from './playback.ts';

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
import { focusDistrict, marketId, santuarioId, showcases, type Focus } from './showcase.ts';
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

test('Santuario fits the complete portrait and reserves space for district actions', () => {
  const district=showcases[santuarioId];
  assert.equal(district.key,'santuario');
  assert.equal(district.aspect,9/16);
  for(const width of [280,320,412,768]) for(const height of [400,620,844,1080,1440]) for(const scale of [1,1.5]){
    const frame=sanctuaryHeight(width,height,scale);
    assert(frame>0 && frame*district.aspect<=width-40 && frame<=height*.54);
  }
});

test('Santuario has a fast-start portrait clip, embedded audio and a photo for replay', () => {
  const clip=readFileSync('assets/districts/films/santuario.mp4');
  const cover=readFileSync('assets/districts/santuario-cover.jpg');
  const avc=clip.indexOf('avc1',clip.indexOf('stsd'));
  assert(clip.indexOf('moov')>0 && clip.indexOf('moov')<clip.indexOf('mdat'));
  assert(avc>0 && clip.includes('mp4a') && clip.includes('soun'));
  assert(clip.readUInt16BE(avc+28)<clip.readUInt16BE(avc+30));
  assert.equal(cover.readUInt16BE(0),0xffd8);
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

import { order, strip, slots, revealDistrict, wrapStart } from './rail.ts';

test('default strip and film IDs are independent of row positions', () => {
  assert.equal(slots, 3);
  assert.deepEqual(strip.slice(slots, slots * 2).map(id => showcases[id].key),
    ['mercado', 'salud', 'yavayago']);
  assert.equal(order.length, 16);
  assert.deepEqual([...order].sort((a, b) => a - b), showcases.map((_, i) => i));
  for (const id of order) {
    const hand = focusDistrict({id:null,phase:'hand'}, {type:'pick',id});
    const zoom = focusDistrict(hand, {type:'pick',id});
    assert.deepEqual(focusDistrict(zoom, {type:'arrived',id}), {id,phase:'film'});
  }
});

test('scrolling in either direction shows every item and wraps without a visible change', () => {
  for (const direction of [1,-1]) {
    let start: number = slots;
    const seen = new Set<number>();
    for (let i = 0; i < order.length; i++) {
      const raw = start + direction;
      start = wrapStart(raw);
      assert.deepEqual(strip.slice(raw,raw+slots), strip.slice(start,start+slots));
      seen.add(strip[start]);
    }
    assert.equal(seen.size, 16);
    assert.equal(start, slots);
  }
});

test('picking in the grid reveals an offscreen district and preserves an onscreen choice', () => {
  for (let start = 0; start <= strip.length - slots; start++) {
    for (const id of order) {
      const next = revealDistrict(start,id);
      assert.ok(strip.slice(next,next+slots).includes(id));
      if (strip.slice(start,start+slots).includes(id)) assert.equal(next,start);
    }
    assert.equal(revealDistrict(start,null),start);
  }
});

import { screenPlayback, stageSound } from './playback.ts';

const defaults = {
  active:true, paused:false, ended:false, error:false, sound:true, muted:false,
  speaking:false, screenReader:false, readerChose:false,
};

test('a fresh reel plays with sound and the presenter yields, including between clips', () => {
  assert.deepEqual(screenPlayback(defaults),{motion:true,soundOn:true,audible:true});
  assert.equal(stageSound(true,false,false,true),true); // Initial cue
  assert.equal(stageSound(true,false,true,true),false); // Mirador
  assert.equal(stageSound(true,false,true,false),true); // District zoom
  assert.equal(stageSound(true,true,false,false),false); // Voice
  assert.equal(stageSound(false,false,false,false),false);
});

test('wait at the opening frame for the greeting and keep explicit mutes', () => {
  const greeting = {...defaults,speaking:true};
  assert.deepEqual(screenPlayback(greeting),{motion:false,soundOn:false,audible:false});
  assert.equal(screenPlayback({...greeting,speaking:false}).audible,true);
  for (const choice of [{muted:true},{sound:false},{screenReader:true}]) {
    assert.deepEqual(screenPlayback({...defaults,...choice}),{motion:true,soundOn:false,audible:false});
    assert.equal(screenPlayback({...greeting,...choice}).motion,true);
  }
  assert.equal(screenPlayback({...defaults,screenReader:null}).motion,false);
  assert.equal(screenPlayback({...defaults,screenReader:true,readerChose:true}).audible,true);
});

test('no audio from a paused, ended, failed or backgrounded player and no lost mute on return', () => {
  for (const blocked of [{paused:true},{active:false},{ended:true},{error:true}]) {
    assert.equal(screenPlayback({...defaults,...blocked}).audible,false);
    assert.equal(screenPlayback({...defaults,...blocked}).motion,false);
  }
  assert.equal(screenPlayback({...defaults,muted:true,active:true}).audible,false);
  assert.equal(shouldPlay('playing',true,false),true);
  assert.equal(shouldPlay('playing',true,true),false);
});

test('YavayaGo has a bundled motorcycle cue and an audio track in the district film',()=>{
  for (const path of ['nexus/ignition.m4a','films/yavayago.mp4']) {
    const media=readFileSync('assets/districts/'+path);
    assert(media.includes('mp4a') && media.includes('soun'));
    assert(media.indexOf('moov') < media.indexOf('mdat'));
  }
});
