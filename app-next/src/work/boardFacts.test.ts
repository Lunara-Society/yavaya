import assert from 'node:assert/strict';
import test from 'node:test';
import { boardQuery, clear, readable } from './boardFacts.ts';

test('combines contract, remote and escaped search terms across pages', () => {
  assert.equal(boardQuery(clear, 1), '');
  assert.equal(boardQuery({ q: ' León  & ventas ', employment: 'project', remote: true }, 2),
    '?q=Le%C3%B3n+%26+ventas&employment=project&remote=1&page=2');
  assert.equal(boardQuery(clear, 999), '?page=200');
});

const offer = { id: 'abc01234-1111-2222-3333-123456789abc', title: 'Ventas', detail: 'C$9000' };
test('supports the old feed and never uses a supplied URL as an offer ID', () => {
  assert.ok(readable(offer, 0));
  for (const bad of [null, {}, { ...offer, id: '../admin' }, { ...offer, employer: {} }, { ...offer, title: '' }]) {
    assert.equal(readable(bad, 0), false);
  }
});
test('checks deadline even with an old response', () => {
  const timed = { ...offer, deadline: new Date(100).toISOString() };
  assert.ok(readable(timed, 99));
  assert.equal(readable(timed, 100), false);
  assert.equal(readable({ ...offer, deadline: 'invalid' }, 100), false);
});

import { fromCv, jobUrl, searchUrl } from './boardFacts.ts';

test('copies only approved CV fields into a draft, leaving references and name behind',()=>{
  const cv = {name:'Ana',reference:'Private',phone:'123',want:'Chef',about:'Cocina',skills:['Pan'],other:'Arroz',jobs:[{what:'Chef',where:'Café',did:'Menú'}]};
  assert.deepEqual(fromCv(cv),{headline:'Chef',about:'Cocina\nChef · Café · Menú',skills:'Pan, Arroz',whatsapp:'123'});
});

test('saved links stay in Trabajo and never inherit tracking or store flags',()=>{
  assert.equal(searchUrl('https://example.com/'),'/work');
  assert.equal(jobUrl('../bad'),'/work');
  assert.equal(searchUrl('/work?q=ventas&tienda=no&field=sales'),'/work?q=ventas&field=sales');
  assert.equal(boardQuery({...clear, field:'sales',place:'local'},2),'?field=sales&place=local&page=2');
});

test('a saved search reopens in the app, preserving exact filters and replacing any old page',()=>{
  const saved='/work?q=Le%C3%B3n+%26+ventas&kind=project&place=NI-LE&remote=1&page=8';
  assert.equal(searchUrl(saved,2),'/work?q=Le%C3%B3n+%26+ventas&kind=project&remote=1&place=NI-LE&page=2');
  assert.equal(searchUrl('/work?place=all',500),'/work?place=all&page=200');
  assert.equal(searchUrl('/work?place=all',1),'/work?place=all');
  assert.equal(searchUrl('//example.com/work?place=all',2),'/work');
});
