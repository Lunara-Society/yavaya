/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readIntent, normal, INTENT } from './intent.ts';
import { plan, validate, type Context } from './router.ts';
import { addRecent, RECENT_MAX } from './recent.ts';

const typing: Context = { submitted: false, signedIn: true, agentAvailable: true };
const sent: Context = { submitted: true, signedIn: true, agentAvailable: true };

test('words are compared without accents, case or punctuation', () => {
  assert.equal(normal('¿Dónde hay  CLÍNICAS?'), 'donde hay clinicas');
});

test('a civilization named, alone or after "abre / llévame a", opens it', () => {
  ['Trabajo', 'abre trabajo', 'llévame a Campo', 'ir a mercadito', 'Espacio Violeta', 'diáspora'].forEach((t) => {
    const i = readIntent(t);
    assert.equal(i.kind, 'open', t);
  });
  const i = readIntent('llévame a Campo');
  assert.ok(i.kind === 'open' && i.civ === 'campo');
});

test('a need is placed in the right civilization, with the words to search', () => {
  const cases: [string, string, string][] = [
    ['busco trabajo de chofer', 'work', 'chofer'],
    ['necesito un plomero', 'services', 'plomero'],
    ['quiero adoptar un perrito', 'animals', 'adoptar perrito'],
    ['alquiler de cuarto en León', 'hogar', 'alquiler cuarto leon'],
    ['clases de inglés', 'aprender', 'clases ingles'],
    ['vendo semilla de maíz', 'campo', 'vendo semilla maiz'],
  ];
  cases.forEach(([text, civ, query]) => {
    const i = readIntent(text);
    assert.equal(i.kind, 'find', text);
    if (i.kind !== 'find') return;
    assert.equal(i.civ, civ, text);
    assert.equal(i.query, query, text);
    assert.ok(i.confidence >= INTENT.actOn);
  });
});

test('greetings and "inicio" are answered on the phone; urgent needs are recognised', () => {
  assert.equal(readIntent('Hola').kind, 'greet');
  assert.equal(readIntent('inicio').kind, 'home');
  const u = readIntent('urgente necesito un médico');
  assert.ok(u.kind === 'urgent' && u.civ === 'salud');
});

test('a real question goes to the agent; nothing is guessed past the evidence', () => {
  assert.equal(readIntent('¿Por qué mi anuncio no aparece en el mercadito?').kind, 'ask');
  assert.equal(readIntent('').kind, 'ask');
});

test('cost-aware routing: navigation, greetings and searches never reach the paid agent', () => {
  ['abre trabajo', 'hola', 'busco una moto', 'necesito un plomero', 'inicio'].forEach((t) => assert.equal(plan(t, sent).cost, 'local', t));
  const q = plan('¿Cómo hago para que mi negocio salga primero?', sent);
  assert.equal(q.cost, 'agent');
  assert.deepEqual(q.actions.map((a) => a.do), ['handoff']);
});

test('without the agent, a question still becomes a useful local search', () => {
  const p = plan('¿Cómo hago para que mi negocio salga primero?', { ...sent, agentAvailable: false });
  assert.equal(p.cost, 'local');
  assert.equal(p.actions[0]?.do, 'search');
});

test('a search in a civilization uses only its real server scopes (YavayaGo inside Movilidad)', () => {
  const p = plan('busco un viaje al aeropuerto', sent);
  const a = p.actions[0];
  assert.ok(a?.do === 'search');
  if (a?.do !== 'search') return;
  assert.equal(a.civ, 'movilidad');
  assert.deepEqual([...a.scopes], ['movilidad', 'yavayago']);
});

test('she stays silent while the member types, and says one short line when asked', () => {
  assert.equal(plan('busco trabajo de chofer', typing).say, null);
  assert.equal(plan('busco trabajo de chofer', sent).say, 'Busco «chofer» en Trabajo.');
  assert.equal(plan('abre campo', sent).say, 'Te llevo a Campo.');
});

test('signed out, a search is not attempted: she says how to sign in instead', () => {
  const p = plan('busco trabajo de chofer', { ...sent, signedIn: false });
  assert.equal(p.actions.length, 0);
  assert.ok((p.say ?? '').includes('Entra a tu cuenta'));
});

test('urgent: she is concerned, says how to get emergency help, and opens the right place, inventing nothing', () => {
  const p = plan('emergencia, necesito una clínica', sent);
  assert.equal(p.emotion, 'concerned');
  assert.ok((p.say ?? '').includes('servicios de emergencia'));
  assert.ok(p.actions.some((a) => a.do === 'open' && a.civ === 'salud'));
});

test('validation: Roxi never publishes, pays or sends; unknown places and scopes are refused', () => {
  assert.equal(validate({ do: 'publish' } as never, sent).ok, false);
  assert.equal(validate({ do: 'pay' } as never, sent).ok, false);
  assert.equal(validate({ do: 'search', civ: null, scopes: ['bank'], query: 'x' }, sent).ok, false);
  assert.equal(validate({ do: 'open', civ: 'nowhere' as never, target: { kind: 'web', path: '/' } }, sent).ok, false);
});

test('memory on the phone keeps the newest searches, without repeats, at most six', () => {
  const list = ['moto', 'plomero', 'Moto', 'cuarto', 'clases', 'perro', 'tractor', 'maiz'].reduce<string[]>((l, q) => addRecent(l, q), []);
  assert.equal(list.length, RECENT_MAX);
  assert.equal(list[0], 'maiz');
  assert.equal(list.filter((q) => q.toLowerCase() === 'moto').length, 1);
});

test('perception: she is told where the member was and, with consent, their last searches; nothing else', async () => {
  const { contextLine } = await import('./perception.ts');
  assert.equal(contextLine([], []), null);
  const line = contextLine([{ type: 'focus', id: 'campo', by: 'member' }, { type: 'open', id: 'work', by: 'search' }], ['chofer', 'moto', 'casa', 'perro']) ?? '';
  assert.ok(line.includes('Trabajo'));
  assert.ok(line.includes('chofer, moto, casa'));
  assert.ok(!line.includes('perro'));
  assert.ok(line.includes('no lo leas en voz alta'));
  const onlyWhere = contextLine([{ type: 'focus', id: 'salud', by: 'member' }], []) ?? '';
  assert.ok(onlyWhere.includes('Salud y Bienestar') && !onlyWhere.includes('búsquedas'));
});
