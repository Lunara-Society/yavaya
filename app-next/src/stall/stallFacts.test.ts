import assert from 'node:assert/strict';
import { test } from 'node:test';
import { qrPath } from '../hub/qrCode.ts';
import { dealToken, posterHtml } from './stallFacts.ts';

test('only a deal of ours is read from a code', () => {
  assert.equal(dealToken('https://yavaya.lat/trato/abcdefghijklmnopqrstuvwx'), 'abcdefghijklmnopqrstuvwx');
  assert.equal(dealToken('https://example.com/pay?to=me'), null);
  assert.equal(dealToken('https://yavaya.lat/trato/short'), null);
});

test('the poster carries the name safely and a code that fills the page', () => {
  const html = posterHtml({ name: 'Doña <Rosa> & hijas', url: 'https://yavaya.lat/members/YAY-1' }, { top: 'Aquí vendo', foot: 'Apuntá' });
  assert.ok(html.includes('Doña &lt;Rosa&gt; &amp; hijas'));
  assert.ok(html.includes('<svg') && html.includes('yavaya.lat/members/YAY-1'));
});

test('a code has the three corners a camera looks for', () => {
  const { size, path } = qrPath('https://yavaya.lat/members/YAY-9367-4947');
  const dark = (x: number, y: number) => path.includes(`M${x} ${y}h1`);
  assert.deepEqual([dark(0, 0), dark(size - 1, 0), dark(0, size - 1), dark(size - 1, size - 1) && dark(size - 7, size - 7) && dark(size - 1, size - 7)], [true, true, true, false]);
});
