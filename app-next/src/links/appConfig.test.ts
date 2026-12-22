import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { screenForPath } from '../roxi/driver.ts';

const { expo } = JSON.parse(readFileSync(new URL('../../app.json', import.meta.url), 'utf8')) as {
  expo: { plugins: unknown[]; android: { allowBackup: boolean; permissions: string[]; blockedPermissions: string[]; intentFilters: Array<{ data: Array<{ host: string; pathPrefix: string }> }> } };
};

test('Roxi keeps the microphone, whatever a plugin asks', () => {
  assert.ok(expo.android.permissions.includes('android.permission.RECORD_AUDIO'));
  assert.ok(!expo.android.blockedPermissions.includes('android.permission.RECORD_AUDIO'));
  // expo-image-picker takes RECORD_AUDIO out of the whole app when this is false.
  assert.ok(!JSON.stringify(expo.plugins).includes('"microphonePermission":false'));
});

test('what is kept on the phone is not copied to anybody’s cloud', () => {
  assert.equal(expo.android.allowBackup, false);
});

test('every yavaya.lat address the app takes has a screen to open', () => {
  const paths = new Set(expo.android.intentFilters.flatMap((filter) => filter.data.map((data) => data.pathPrefix)));
  assert.ok(paths.size > 0);
  paths.forEach((path) => assert.ok(screenForPath(path) ?? screenForPath(`${path}/aZ09`), path));
});
