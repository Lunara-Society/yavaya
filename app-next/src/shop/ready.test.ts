import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moneyFor, moneyIn, readPasted } from './paste.ts';
import { fromPicture, readReady, readyLink, shortLink } from './ready.ts';

const SITE = 'https://yavaya.lat';
const hashOf = (link: string) => new URL(link).hash;

test('a listing goes into a link and comes out the same', () => {
  const read = readPasted('Vendo mesa de madera, 6 sillas\nPoco uso, se entrega en Masaya.\nC$ 4,500');
  const back = readReady(hashOf(readyLink(SITE, read)));
  assert.deepEqual(back, { title: 'Mesa de madera, 6 sillas', price: '4500', currency: 'NIO', category: 'home', condition: 'like_new', description: read.description });
});

test('what it says never reaches the server: it is all after the "#"', () => {
  const link = new URL(readyLink(SITE, { title: 'Bicicleta', price: '900' }));
  assert.equal(link.pathname, '/mercadito/listo');
  assert.equal(link.search, '');
});

test('a link made by hand cannot bring addresses, odd keys or endless text', () => {
  const back = readReady(`#${new URLSearchParams({ t: 'Moto https://malo.example/x', p: '1e9', c: '<b>', d: `Ver www.malo.example ${'a'.repeat(5000)}` })}`)!;
  assert.equal(back.title, 'Moto');
  assert.equal(back.price, undefined);
  assert.equal(back.category, undefined);
  assert.ok(back.description!.length <= 600 && !back.description!.includes('malo'));
});

test('a picture of a Marketplace ad gives the ad, not the buttons', () => {
  const screen = '10:23\n87%\nMarketplace\nBicicleta de montaña aro 26\nC$ 3,200\nPublicado hace 2 días en Masaya\nEnviar mensaje\nHola, ¿sigue disponible?\nGuardar\nCompartir\nDescripción\nPoco uso, frenos nuevos. Se entrega en Masaya.\nVer más';
  const read = readPasted(fromPicture(screen));
  assert.equal(read.title, 'Bicicleta de montaña aro 26');
  assert.equal(read.price, '3200');
  assert.equal(read.category, 'sports');
  assert.ok(read.description!.includes('Se entrega en Masaya') && !read.description!.includes('Guardar'));
});

test('a link without a name is no listing', () => {
  assert.equal(readReady(''), null);
  assert.equal(readReady('#p=100'), null);
  assert.equal(readReady(`#t=${encodeURIComponent('https://malo.example')}`), null);
});

test('the money is the one the ad says', () => {
  const said: Array<[string, string | undefined]> = [['Mesa C$ 4,500', 'NIO'], ['Moto US$ 900', 'USD'], ['Moto 900 dólares', 'USD'], ['Cama Q.250', 'GTQ'], ['Silla Lps 300', 'HNL'], ['Bici ₡15.000', 'CRC'], ['Bici $40', '$'], ['Precio: 800', undefined]];
  said.forEach(([text, money]) => assert.equal(moneyIn(text), money, text));
});

test('forty dollars never go out as forty córdobas, nor pesos as dollars', () => {
  assert.equal(moneyFor('$', 'NIO'), 'USD');
  assert.equal(moneyFor('$', 'MXN'), 'MXN');
  assert.equal(moneyFor('USD', 'CRC'), 'USD');
  assert.equal(moneyFor('NIO', 'NIO'), 'NIO');
  assert.equal(moneyFor(undefined, 'HNL'), 'HNL');
  assert.equal(moneyFor(undefined, undefined), 'USD');
});

test('an ad written on one line gives its name, and keeps the rest', () => {
  const named: Array<[string, string]> = [
    ['Vendo bicicleta de montaña aro 26. Poco uso. C$ 3,200', 'Bicicleta de montaña aro 26'],
    ['Mesa de pino, C$ 1,500 negociable', 'Mesa de pino'],
    ['Se vende moto Honda 125 en US$ 900', 'Moto Honda 125'],
    ['iPhone 12 - 128 GB - Q 2,500', 'iPhone 12'],
    ['Televisor 42.5 pulgadas semi-nuevo', 'Televisor 42.5 pulgadas semi-nuevo'],
  ];
  named.forEach(([text, name]) => { const read = readPasted(text); assert.equal(read.title, name, text); assert.ok(read.description, text); });
  assert.ok(readPasted(named[0]![0]).description!.includes('Poco uso'));
});

test('a link is read short, and it still says where it goes', () => {
  assert.equal(shortLink(readyLink('https://yavaya.lat', { title: 'Guitarra', price: '2400' })), 'yavaya.lat/mercadito/listo');
});
