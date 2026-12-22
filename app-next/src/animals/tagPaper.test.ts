import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PET } from '../words/pets.ts';
import { tagHtml } from './tagPaper.ts';

const sheet = tagHtml({ name: 'Canela', phone: '8888 7777', link: 'https://wa.me/50588887777' }, PET);

test('the sheet holds the tag in three sizes, each with its code, its name and the phone', () => {
  assert.equal(sheet.split('class="tag"').length - 1, 3);
  assert.equal(sheet.split('CANELA').length - 1, 3);
  assert.equal(sheet.split('8888 7777').length - 1, 3);
  assert.equal(sheet.split('shape-rendering="crispEdges"').length - 1, 3);
});

test('what somebody wrote is shown as it is, never read as a page', () => {
  assert.ok(tagHtml({ name: '<b>Rex & Co</b>', phone: '1', link: 'tel:1' }, PET).includes('&lt;B&gt;REX &amp; CO&lt;/B&gt;'));
});

test('a long name gets smaller letters', () => {
  const letters = (name: string) => Number(tagHtml({ name, phone: '8888 7777', link: 'tel:1' }, PET).split('class="name" style="font-size:')[1]!.split('pt')[0]);
  assert.ok(letters('Maximiliano') < letters('Rex'));
});
