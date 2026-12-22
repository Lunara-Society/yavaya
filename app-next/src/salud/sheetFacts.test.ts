import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHEET } from '../words/salud.ts';
import { EMPTY, cannotWait, escapeHtml, sheetHtml, sheetLines, sheetSpeech } from './sheetFacts.ts';

const sheet = { ...EMPTY, who: 'Carmen', age: '71', pains: { 24: { level: 6, feels: ['stab'] }, 4: { level: 3, feels: [] } }, since: 'days', course: 'worse', also: ['cough', 'fever'], takes: ' Losartán 50 mg ' };

test('the sheet says what was marked, strongest first, and leaves out what was not', () => {
  assert.deepEqual(sheetLines(sheet, SHEET), [
    { name: 'Rodilla derecha', text: 'Bastante · 6. punzada' },
    { name: 'Pecho', text: 'Poco · 3' },
    { name: 'Desde cuándo', text: 'Unos días. Empeorando' },
    { name: 'También', text: 'Tos, fiebre' },
    { name: 'Medicinas', text: 'Losartán 50 mg' },
  ]);
  assert.deepEqual(sheetLines(EMPTY, SHEET), []);
});

test('it can be heard from beginning to end', () => {
  assert.match(sheetSpeech(sheet, SHEET), /^Carmen, 71 años\. Rodilla derecha: Bastante/);
});

test('what cannot wait is said: breath, blood, a strong chest or head, the worst pain anywhere', () => {
  assert.equal(cannotWait(EMPTY), false);
  assert.equal(cannotWait(sheet), false);
  assert.equal(cannotWait({ ...EMPTY, also: ['breath'] }), true);
  assert.equal(cannotWait({ ...EMPTY, pains: { 4: { level: 7, feels: [] } } }), true);
  assert.equal(cannotWait({ ...EMPTY, pains: { 24: { level: 7, feels: [] } } }), false);
  assert.equal(cannotWait({ ...EMPTY, pains: { 24: { level: 9, feels: [] } } }), true);
});

test('the printed page shows each pain on its own side and cannot be broken by what somebody writes', () => {
  const html = sheetHtml({ ...sheet, who: '<b>Ana</b>', pains: { 8: { level: 5, feels: [] } } }, { ...SHEET, made: SHEET.made('hoy') }, 'M0 0Z', () => ({ x: 40, y: 90 }));
  assert.ok(html.includes('&lt;b&gt;Ana&lt;/b&gt;'));
  assert.ok(!html.includes('<b>Ana'));
  // The lower back is behind: drawn mirrored, on the second figure only.
  assert.equal(html.split('<circle').length - 1, 1);
  assert.ok(html.includes('cx="60.0"'));
  assert.equal(escapeHtml('a & "b"'), 'a &amp; &quot;b&quot;');
});
