import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { marked } from './mark.ts';

test("Google Play's app marks the pages it opens, and the everyday app does not", () => {
  assert.equal(marked('https://yavaya.lat/mercadito', true), 'https://yavaya.lat/mercadito?tienda=google');
  assert.equal(marked('/hogar?place=1#arriba', true), '/hogar?place=1&tienda=google#arriba');
  assert.equal(marked('/mercadito'), '/mercadito');
});

test('only the build for Google Play is that app', () => {
  const { build } = JSON.parse(readFileSync('eas.json', 'utf8')) as { build: Record<string, { env?: Record<string, string> }> };
  assert.deepEqual(Object.keys(build).filter((name) => build[name]?.env?.EXPO_PUBLIC_STORE === 'google'), ['production']);
});

test('no screen opens a page of ours by itself', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((name) => /\.tsx?$/.test(name) && !name.endsWith('.test.ts') && name !== 'links/page.ts');
  const alone = files.filter((name) => /openBrowserAsync\((?!ROXI_WHATSAPP)/.test(readFileSync(`src/${name}`, 'utf8')));
  assert.deepEqual(alone, []);
});
