import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isHere, MEDICAL_TOOLS } from './medical.ts';
import { ROOMS } from './rooms.ts';

/** What the app made for Google Play answers: it is asked in a process of its own, because it is decided when the app is made. */
const LOOK = `
const { ROOMS } = await import('./src/hub/rooms.ts');
const { understand } = await import('./src/ask/askFacts.ts');
const { answer } = await import('./src/ask/answers.ts');
const { ASK } = await import('./src/words/ask.ts');
const { screenForPath } = await import('./src/roxi/driver.ts');
const here = { now: new Date(), place: { latitude: 12, longitude: -86 }, town: 'Managua', code: 'NI.ni.mn.managua' };
const said = ['tengo la presión en 150 95', 'me duele la rodilla', 'me quemé con aceite caliente', 'mis medicinas', 'primeros auxilios', ...ASK.examples.map(({ said }) => said)];
console.log(JSON.stringify({
  hurt: Object.fromEntries(['me quemé con aceite caliente', 'me picó un alacrán', 'me duele la rodilla izquierda', 'tengo la presión en 150 95', 'mis medicinas', 'mi hijo tiene fiebre'].map((text) => [text, understand(text).map(({ id }) => id)])),
  rooms: ROOMS, found: said.flatMap((text) => understand(text).map(({ id }) => id)), examples: ASK.examples.map(({ said }) => understand(said).length),
  fainted: answer('mi papá se desmayó', here), paths: ['/salud/presion', '/salud/medicinas', '/app/salud/aid', '/app/salud/sheet?with=23'].map((path) => screenForPath(path)),
}));`;
const play = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', LOOK], { env: { ...process.env, EXPO_PUBLIC_MEDICAL: 'none', NODE_OPTIONS: '' }, encoding: 'utf8' })) as {
  hurt: Record<string, string[]>; rooms: typeof ROOMS; found: string[]; examples: number[]; fainted: { call?: string; more?: unknown } | null; paths: unknown[];
};

test('everywhere but in Google Play, the medical tools are there', () => {
  assert.ok(MEDICAL_TOOLS.every((tool) => isHere(tool) && ROOMS.salud!.tools.includes(tool)));
  assert.equal(ROOMS.salud!.stage, 'body');
});

test('the app made for Google Play offers none of them, by any way', () => {
  const offered = [...Object.values(play.rooms).flatMap(({ tools }) => tools), ...play.found];
  assert.deepEqual(offered.filter((tool) => MEDICAL_TOOLS.includes(tool)), []);
  assert.equal(play.rooms.salud!.stage, 'model');
  assert.deepEqual(play.paths, [null, null, null, null]);
});

test('and whoever is in danger still gets the number to call, and every example finds something', () => {
  assert.equal(play.fainted?.call, '102');
  assert.equal(play.fainted?.more, undefined);
  assert.ok(play.examples.every((found) => found > 0));
});

test('whoever is hurt or worried is led to the numbers and to somebody who goes with them', () => {
  assert.deepEqual(['me quemé con aceite caliente', 'me picó un alacrán'].map((text) => play.hurt[text]![0]), ['emergency', 'emergency']);
  const others = Object.values(play.hurt).slice(2);
  assert.ok(others.every((found) => found.includes('company') && found.includes('emergency')), JSON.stringify(play.hurt));
});

test('the build for Google Play is the one that asks for it', () => {
  const { build } = JSON.parse(readFileSync(new URL('../../eas.json', import.meta.url), 'utf8')) as { build: Record<string, { env?: Record<string, string> }> };
  assert.deepEqual(Object.entries(build).filter(([, { env }]) => env?.EXPO_PUBLIC_MEDICAL === 'none').map(([name]) => name), ['production']);
});
