import { describe, expect, it } from 'vitest';
import { neverKept, topicOf } from '@/server/domains/roxi/never-keep';

/** What Roxi never writes down, and what she must not mistake for it. The numbers are invented. */
describe('what Roxi never keeps', () => {
  it.each([
    ['mi tarjeta es 4111 1111 1111 1111', 'secret'],
    ['5555-5555-5555-4444 vence en mayo', 'secret'],
    ['mi contraseña es gato', 'secret'],
    ['MI CONTRASEÑA ES GATO', 'secret'],
    ['me golpeó anoche', 'danger'],
    ['la contraseña del correo: Luna2024', 'secret'],
    ['my password is moon', 'secret'],
    ['el pin de la tarjeta es 4821', 'secret'],
    ['clave del wifi: gato2024', 'secret'],
    ['mi cédula es 001-010190-0001A', 'document'],
    ['0801-1990-12345', 'document'],
    ['01234567-8', 'document'],
    ['pasaporte C01234567', 'document'],
    ['mi esposo me golpea', 'danger'],
    ['Nos amenaza cuando toma', 'danger'],
    ['me ha maltratado', 'danger'],
    ['my husband hits me', 'danger'],
  ])('refuses "%s"', (text, why) => expect(neverKept(text)).toBe(why));

  it.each([
    'mi número es 8888 7777',
    'el pedido 4111 1111 1111 1112',
    'quiero cambiar la contraseña',
    'la clave es tener paciencia',
    'renovar el pasaporte el 3 de mayo',
    'nació el 2026-12-24',
    'me pega el sol en la tarde',
    'mi hijo golpea la pelota muy fuerte',
    'cumpleaños de mi mamá el 17 de junio',
    'el pin de mi mochila tiene un gato',
  ])('keeps "%s"', (text) => expect(neverKept(text)).toBeNull());
});

describe('what a thing is about', () => {
  it.each([
    ['Soy diabética', undefined, 'health'],
    ['SOY DIABETICA', undefined, 'health'],
    ['Soy alérgico a la penicilina', 'me', 'health'],
    ['Soy evangélica', 'me', 'faith'],
    ['Pedí un préstamo', 'plans', 'money'],
    ['Le debo al banco', undefined, 'money'],
    ['Voy a misa los domingos', 'likes', 'faith'],
    // Said to be about health: the person's word is enough, whatever the text says.
    ['Los martes a las tres', 'health', 'health'],
    ['Vendo nacatamales los domingos', 'work', 'work'],
    ['Mi hermana es enfermera', 'family', 'family'],
    ['Me gusta el café', undefined, undefined],
    ['Me gusta el café', 'something else', undefined],
  ])('"%s" said to be %s is %s', (text, given, topic) => expect(topicOf(text, given)).toBe(topic));
});
