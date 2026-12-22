import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linesOf, posterHtml } from './posterPaper.ts';

test('a text breaks by words and says when something was left out', () => {
  assert.deepEqual(linesOf('perrita café, mediana, con collar rojo', 16, 3), ['perrita café,', 'mediana, con', 'collar rojo']);
  assert.deepEqual(linesOf('uno dos tres cuatro', 7, 1), ['uno do…']);
  assert.deepEqual(linesOf('   ', 10, 2), []);
});

test('the printed page carries the number on every strip and never runs what was written', () => {
  const html = posterHtml({ kind: 'lost', photo: null, name: '<b>Canela</b>', looks: '', where: 'Monimbó', when: '', phone: '8888 7777', reward: '' }, { heads: { lost: 'SE PERDIÓ', found: '¿ES TUYO?' }, call: 'Llamá al', rewardShow: String });
  assert.equal(html.split('8888 7777').length - 1, 10);
  assert.ok(html.includes('&lt;b&gt;Canela'));
  assert.ok(!html.includes('<b>Canela'));
  assert.ok(!html.includes('class="reward"'));
});
