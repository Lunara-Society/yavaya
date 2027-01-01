import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, dangerIn, type Here } from './answers.ts';

const HERE: Here = { now: new Date(2026, 11, 22, 10, 0), place: { latitude: 11.974, longitude: -86.094, hours: -6 }, town: 'Masaya', code: 'ca.ni.ms.masaya' };
const says = (text: string, here = HERE) => { const found = answer(text, here); return found ? [found.title, found.line] : null; };
/** Hours come with spaces that do not break a line. */
const joined = (text: string) => text.replaceAll(' ', '\u00a0');

test('measures are told as people ask for them', () => {
  assert.deepEqual(says('¿cuántas libras son 3 quintales?'), ['300 libras', '3 quintales']);
  assert.deepEqual(says('3 quintales en libras'), ['300 libras', '3 quintales']);
  assert.deepEqual(says('cuantas libras tiene un quintal'), ['100 libras', '1 quintal']);
  assert.deepEqual(says('cuánto es media manzana en metros cuadrados'), ['3,494 metros cuadrados', '0.5 manzanas']);
  assert.deepEqual(says('2 manzanas y media en hectareas'), ['1.75 hectáreas', '2.5 manzanas']);
  assert.deepEqual(says('1 1/2 manzanas'), ['1.05 hectáreas', '1.5 manzanas']);
  assert.deepEqual(says('10 libras a kilos'), ['4.54 kilos', '10 libras']);
  assert.deepEqual(says('5 galones en litros'), ['18.9 litros', '5 galones']);
  // It is not a question about measures when something else is being said.
  assert.equal(says('vendo 3 quintales de frijol'), null);
  assert.equal(says('me duele un pie'), null);
});

test('sums and percentages', () => {
  assert.deepEqual(says('15% de 380'), ['57', 'El 15 % de 380']);
  assert.deepEqual(says('el 15 por ciento de 380'), ['57', 'El 15 % de 380']);
  assert.deepEqual(says('380 menos 15%'), ['323', '380 menos el 15 %']);
  assert.deepEqual(says('cuanto es 45 x 12'), ['540', '45 × 12']);
  assert.deepEqual(says('100 + 20 por 3'), ['160', '100 + 20 × 3']);
  assert.deepEqual(says('1,200 entre 4'), ['300', '1,200 ÷ 4']);
  assert.equal(says('10 entre 0'), null);
  assert.equal(says('calle 5 casa 12'), null);
});

test('a wall and a room, with the same figures as the calculator', () => {
  assert.deepEqual(says('cuántos bloques lleva una pared de 3 por 4'), ['158 bloques', 'Pared de 3 por 4 metros, con 5 % por lo que se quiebra']);
  assert.equal(answer('un cuarto de 4 por 5', HERE)?.more?.screen.kind, 'tool');
  assert.equal(says('una pared de 300 por 4'), null);
});

test('a thermometer in the other degrees', () => {
  assert.equal(says('Busco una moto en Nandaime hasta C$25,000'), null);
  assert.equal(says('Vendo una moto a C $4000'), null);
  assert.equal(says('Reparación de techo en Nandaime hasta c$2,500'), null);
  assert.deepEqual(says('25 °C'), ['77 °F', '25 °C']);
  assert.deepEqual(says('101 fahrenheit'), ['38.3 °C', '101 °F']);
  assert.deepEqual(says('38 grados a fahrenheit'), ['100.4 °F', '38 °C']);
});

test('the sky over their town', () => {
  assert.deepEqual(says('¿cuándo hay luna llena?'), ['Mañana', `Luna llena, ${joined('7:28 p. m.')}`]);
  assert.deepEqual(says('a que hora anochece'), [joined('5:25 p. m.'), 'Hoy anochece']);
  assert.equal(says('a qué hora sale el bus'), null);
});

test('clocks far away, and days that are left', () => {
  const [hour, city] = says('¿qué hora es en Madrid?')!;
  assert.equal(city, 'Hora de España');
  assert.match(hour!, /^\d{1,2}:\d{2}/);
  assert.deepEqual(says('cuánto falta para navidad'), ['Faltan 3 días', 'Navidad, viernes, 25 de diciembre']);
  assert.equal(says('cuantos días faltan para el 15 de enero')![0], 'Faltan 24 días');
});

test('in danger, the number of their own country comes before anything else', () => {
  assert.deepEqual(says('mi papá se desmayó'), ['102', 'Ambulancia']);
  assert.deepEqual(says('me robaron'), ['118', 'Policía']);
  assert.deepEqual(says('hay un incendio'), ['115', 'Bomberos']);
  assert.deepEqual(says('mi marido me pega', { ...HERE, code: 'ca.gt.gt.mixco' }), ['1572', 'Violencia contra la mujer']);
  assert.deepEqual(says('me quiero morir', { ...HERE, code: 'ca.pa.pa.panama' }), ['147', 'Alguien que te escuche']);
  assert.deepEqual(says('me quiero morir'), ['102', 'Ambulancia']);
  assert.equal(dangerIn('no quiero vivir así'), 'alone');
  assert.equal(dangerIn('vendo un extintor'), null);
  assert.ok(answer('no puede respirar', HERE)!.call);
});
