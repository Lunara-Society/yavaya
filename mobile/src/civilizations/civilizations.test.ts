/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: days, counts and positions */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CIVILIZATIONS, civilizationById, civilizationOfDistrict, civilizationOfLive } from './registry.ts';
import { ARRANGE, activityOf, arrange, decayed, recordVisit, todayFor, type Usage } from './arrange.ts';
import { emitCiv, onCiv, recentCiv, requestSummon, takeSummon } from './events.ts';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-05T12:00:00Z');
const idx = (id: string) => CIVILIZATIONS.findIndex((c) => c.id === id);

test("the owner's fifteen civilizations in his order, then YavayaGo as the sixteenth (AX-D077)", () => {
  assert.deepEqual(CIVILIZATIONS.map((c) => c.name), [
    'Mercadito', 'Servicios', 'Comunidad', 'Santuario', 'Animales', 'Trabajo', 'Espacio Violeta',
    'Hogar', 'Movilidad', 'Salud y Bienestar', 'Aprender', 'Negocios', 'Campo', 'Barrio', 'Diáspora', 'YavayaGo',
  ]);
  assert.deepEqual(CIVILIZATIONS.map((c) => c.number), Array.from({ length: 16 }, (_, i) => i + 1));
});

test('every civilization has its own world, colour and words, and opens somewhere real', () => {
  assert.equal(new Set(CIVILIZATIONS.map((c) => c.world)).size, CIVILIZATIONS.length);
  assert.equal(new Set(CIVILIZATIONS.map((c) => c.accent)).size, CIVILIZATIONS.length);
  CIVILIZATIONS.forEach((c) => {
    assert.ok(c.words.length >= 3, c.id);
    assert.ok(c.open.kind === 'web' || c.open.id === c.id, c.id);
  });
  assert.deepEqual(civilizationById('violeta')?.open, { kind: 'web', path: '/violeta' });
});

test('YavayaGo is a world of its own, and Movilidad is transport again (AX-D077)', () => {
  assert.equal(civilizationById('yavayago')?.open.kind, 'district');
  assert.equal(civilizationOfDistrict('yavayago')?.id, 'yavayago');
  assert.equal(civilizationOfLive('yavayago')?.id, 'yavayago');
  assert.deepEqual(civilizationById('yavayago')?.scopes, ['yavayago']);
  assert.deepEqual(civilizationById('movilidad')?.scopes, ['movilidad']);
  assert.deepEqual(civilizationById('movilidad')?.wings, []);
  assert.equal(civilizationOfLive('movilidad')?.id, 'movilidad');
});

test('search scopes are only the ones the server has (no invented record search)', () => {
  const server = ['mercadito', 'yavayago', 'work', 'animals', 'sanctuary', 'services', 'hogar', 'movilidad', 'salud', 'aprender', 'negocios', 'campo', 'barrio', 'diaspora'];
  CIVILIZATIONS.flatMap((c) => c.scopes).forEach((s) => assert.ok(server.includes(s), s));
  assert.deepEqual(civilizationById('community')?.scopes, []);
});

test('a visit halves in weight every fourteen days', () => {
  const u = recordVisit({}, 'work', NOW);
  assert.equal(decayed(u.work, NOW), 1);
  assert.ok(Math.abs(decayed(u.work, NOW + ARRANGE.halfLifeDays * DAY) - 0.5) < 1e-9);
});

test('a new member sees the essentials at the front, and the wheel opens on Mercadito', () => {
  const a = arrange({}, {}, NOW);
  ['mercadito', 'services', 'work', 'movilidad'].forEach((id) => assert.equal(a.scale[idx(id)], 1, id));
  assert.equal(a.scale.filter((s) => s === 1).length, ARRANGE.front);
  assert.equal(a.lead, idx('mercadito'));
});

test('the places a member uses most come forward, and the wheel opens on the most used', () => {
  const usage = (['campo', 'campo', 'campo', 'salud', 'salud', 'barrio'] as const).reduce<Usage>((u, id) => recordVisit(u, id, NOW - DAY), {});
  const a = arrange(usage, {}, NOW);
  assert.equal(a.lead, idx('campo'));
  ['campo', 'salud', 'barrio'].forEach((id) => assert.equal(a.scale[idx(id)], 1, id));
  // Nothing is hidden: the rest recede but stay.
  assert.equal(a.scale.length, CIVILIZATIONS.length);
  assert.ok(a.scale.every((s) => s >= ARRANGE.backScale));
});

test('old habits fade: a month-old favourite gives way to this week', () => {
  const old = Array.from({ length: 4 }).reduce<Usage>((u) => recordVisit(u, 'aprender', NOW - 60 * DAY), {});
  const usage = recordVisit(recordVisit(recordVisit(old, 'negocios', NOW - DAY), 'negocios', NOW - DAY), 'negocios', NOW);
  assert.equal(arrange(usage, {}, NOW).lead, idx('negocios'));
});

test('real activity lifts a place into view; no activity, no lift', () => {
  const quiet = arrange({}, {}, NOW);
  assert.equal(quiet.scale[idx('animals')], ARRANGE.backScale);
  const busy = arrange({}, { animals: 15 }, NOW);
  assert.equal(busy.scale[idx('animals')], 1);
  assert.equal(busy.activity[idx('animals')], 15);
  assert.equal(busy.activity[idx('campo')], 0);
});

test('activity counts only real events of the last day that belong to a civilization', () => {
  const at = (h: number) => new Date(NOW - h * 3_600_000).toISOString();
  const counts = activityOf([
    { district: 'work', at: at(1) }, { district: 'work', at: at(5) },
    { district: 'yavayago', at: at(2) },
    { district: 'work', at: at(30) },
    { district: null, at: at(1) },
    { district: 'unknown', at: at(1) },
    { district: 'animals' },
  ], NOW);
  assert.deepEqual(counts, { work: 2, yavayago: 1 });
});

test('the event line reaches every listener, survives a faulty one, and keeps the last events', () => {
  const seen: string[] = [];
  const stopA = onCiv(() => { throw new Error('faulty'); });
  const stopB = onCiv((e) => seen.push(e.type));
  emitCiv({ type: 'focus', id: 'campo', by: 'member' });
  emitCiv({ type: 'roxi', act: 'examine', id: 'campo' });
  stopA();
  stopB();
  emitCiv({ type: 'open', id: 'campo', by: 'search' });
  assert.deepEqual(seen, ['focus', 'roxi']);
  assert.equal(recentCiv().at(-1)?.type, 'open');
});

test("a district page counts today's real events, its own only", () => {
  const at = (h: number) => new Date(NOW - h * 3_600_000).toISOString();
  const items = [{ district: 'yavayago', at: at(1) }, { district: 'movilidad', at: at(2) }, { district: 'movilidad', at: at(40) }, { district: 'work', at: at(1) }];
  assert.equal(todayFor(items, 'movilidad', NOW), 1);
  assert.equal(todayFor(items, 'yavayago', NOW), 1);
  assert.equal(todayFor(items, 'campo', NOW), 0);
});

test('a summon asked away from the home is taken once by the home, and announced on the event line', () => {
  requestSummon('campo');
  assert.deepEqual(recentCiv().at(-1), { type: 'roxi', act: 'summon', id: 'campo' });
  assert.equal(takeSummon(), 'campo');
  assert.equal(takeSummon(), null);
});
