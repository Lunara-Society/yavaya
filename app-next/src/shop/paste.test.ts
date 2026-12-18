import assert from 'node:assert/strict';
import { test } from 'node:test';
import { priceOf, readPasted } from './paste.ts';

test('a WhatsApp-style ad fills title, description, price, condition and category', () => {
  const read = readPasted('Vendo iPhone 12 de 128GB\nComo nuevo, batería al 89%\nC$ 12,500 negociable\nEntrega en Managua');
  assert.equal(read.title, 'iPhone 12 de 128GB');
  assert.equal(read.price, '12500');
  assert.equal(read.condition, 'like_new');
  assert.equal(read.category, 'electronics');
  assert.match(read.description ?? '', /batería al 89%/);
});

test('prices in each country’s money are read as whole units', () => {
  assert.equal(priceOf('Q.250'), '250');
  assert.equal(priceOf('Lps 3,000'), '3000');
  assert.equal(priceOf('₡15.000'), '15000');
  assert.equal(priceOf('B/. 40'), '40');
  assert.equal(priceOf('1.250.000 colones'), '1250000');
  assert.equal(priceOf('precio: 800'), '800');
  assert.equal(priceOf('$12.50'), '13');
});

test('numbers that are not prices are left alone', () => {
  assert.equal(priceOf('Calle 5, casa 12'), undefined);
  assert.equal(priceOf('12 GB de RAM'), undefined);
});

test('a used car with the price on its own first line', () => {
  const read = readPasted('SE VENDE: Toyota Hilux 2015 usada\nprecio 18000 dólares');
  assert.equal(read.title, 'Toyota Hilux 2015 usada');
  assert.equal(read.price, '18000');
  assert.equal(read.condition, 'used');
  assert.equal(read.category, 'vehicles');
});

test('an ordinary first word is capitalised', () => {
  assert.equal(readPasted('vendo bicicleta de montaña').title, 'Bicicleta de montaña');
});

test('nothing it is unsure of is filled', () => {
  assert.deepEqual(readPasted(''), {});
  const read = readPasted('Hola, ¿alguien tiene algo bonito?');
  assert.equal(read.price, undefined);
  assert.equal(read.category, undefined);
  assert.equal(read.condition, undefined);
});
