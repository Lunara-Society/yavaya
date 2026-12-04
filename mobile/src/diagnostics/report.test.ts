/* eslint-disable ts-patterns/no-magic-numbers -- ApplicationExitInfo reason codes and sample timestamps */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRASH_REASONS, keyLines, reasonName, reportText } from './report.ts';

const TOMBSTONE = [
  'arm64', 'yavaya.lat', 'SIGABRT', 'Abort message: terminating due to uncaught exception of type facebook::jsi::JSError',
  '/data/app/~~x/yavaya.lat/lib/arm64/libexpo-gl.so', '_ZN4expo6gl_cpp35installWebGLConstructorsAndConstants', 'noise line',
  '/data/app/~~x/yavaya.lat/lib/arm64/libexpo-gl.so',
].join('\n');

test('crashes are reported; a member closing the app or an update is not', () => {
  assert.ok(CRASH_REASONS.has(5) && CRASH_REASONS.has(4));
  assert.ok(!CRASH_REASONS.has(10) && !CRASH_REASONS.has(16));
  assert.equal(reasonName(5), 'CRASH_NATIVE');
  assert.equal(reasonName(42), 'reason 42');
});

test('key lines keep what crashed, in order, without repeats or noise', () => {
  const key = keyLines(TOMBSTONE);
  assert.ok(key[0].includes('SIGABRT'));
  assert.ok(key.some((l) => l.includes('libexpo-gl.so')));
  assert.equal(key.filter((l) => l.includes('libexpo-gl.so')).length, 1);
  assert.ok(!key.includes('noise line'));
});

test('the report names the version, the cause, then the full record', () => {
  const text = reportText('0.7.2', { reason: 5, description: 'crash', timestamp: 0, status: 6, trace: TOMBSTONE }, null);
  assert.ok(text.startsWith('Yavaya 0.7.2'));
  assert.ok(text.includes('CRASH_NATIVE'));
  assert.ok(text.indexOf('Líneas clave') < text.indexOf('Registro completo'));
});
