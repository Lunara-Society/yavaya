import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SIGNS, STEPS } from '../words/trick.ts';
import { partsOf, readMessage, shown } from './trickFacts.ts';

// Messages as they arrive, from what banks, police and newspapers of the region describe (docs/barrio/SCAM-SIGNS.md).
const TRICKS: ReadonlyArray<readonly [message: string, ...signs: string[]]> = [
  ['¡Felicidades! Su número fue seleccionado como ganador de un iPhone 17. Reclame su premio aquí: https://bit.ly/3xYz', 'prize', 'link'],
  ['Felicidades, ganaste C$ 50,000 en el sorteo de aniversario de Claro. Para reclamar tu premio deposita C$ 500 de gastos de trámite.', 'prize', 'payFirst'],
  ['Estimado cliente, su cuenta será bloqueada en 24 horas. Verifique su cuenta en http://banco-seguro-clientes.top', 'blocked', 'hurry', 'link'],
  ['tu cuenta sera bloquiada en 30 minutos confirma tus datos', 'blocked', 'hurry'],
  ['Hola mamá, cambié de número, este es mi nuevo contacto. Se me dañó el celular. ¿Me podés prestar 2000? Es urgente', 'newNumber', 'needsMoney', 'hurry'],
  ['Hola, disculpe, le envié un código de 6 dígitos por error a su celular, ¿me lo puede pasar por favor? Es urgente', 'code', 'hurry'],
  ['Necesito confirmar que sos vos, mandame el codigo que te llego', 'code'],
  ['Su paquete está retenido en aduana. Pague $3.50 para liberarlo: https://correos-entrega.xyz/pago', 'parcel', 'payFirst', 'link'],
  ['Trabajá desde casa y ganá 80 dólares diarios solo por dar likes a videos. Escribinos por Telegram', 'job'],
  ['Su préstamo de $5,000 está preaprobado sin requisitos. Solo deposite $50 de gastos administrativos para activarlo.', 'loan', 'payFirst'],
  ['Le llamamos del banco por un movimiento sospechoso. No cuelgue y confirme el número de su tarjeta y el CVV', 'blocked', 'secret', 'code'],
  ['Para ayudarle necesito que instale la aplicación AnyDesk y me dé acceso', 'install'],
  ['Invierta C$ 1,000 hoy y duplique su dinero en 7 días. Ganancias garantizadas', 'invest'],
  ['Para verificar su identidad envíe una foto de su cédula y una selfie', 'documents', 'blocked'],
  ['Ya le deposité, aquí está el comprobante de transferencia. El banco libera el pago pendiente mañana, mándeme el producto con el taxista', 'receipt'],
  ['Abuela soy yo, tuve un accidente, necesito dinero urgente, no le digas a nadie', 'secret', 'needsMoney', 'hurry'],
];
test('tricks are seen, each for what it is', () => {
  TRICKS.forEach(([message, ...expected]) => {
    const { signs, level } = readMessage(shown(message));
    const ids = signs.map(({ id }) => id as string);
    expected.forEach((sign) => assert.ok(ids.includes(sign), `«${message}» should show ${sign}; it shows ${ids.join(', ') || 'nothing'}`));
    assert.ok(level === 'many' || level === 'some', `«${message}» is ${level}`);
  });
});

const THREATS = ['Sabemos dónde vive y a qué escuela van sus hijos. Tiene que pagar la cuota de la mara', 'si llama a la policia aténgase a las consecuencias', 'Tenemos a su hijo. No avise a la policía', 'Somos la pandilla, colabore con los muchachos o le va a pasar algo a su familia'];
test('a threat is not treated as a trick: it says who helps', () => {
  THREATS.forEach((message) => {
    const { level, steps } = readMessage(shown(message));
    assert.equal(level, 'threat', message);
    assert.deepEqual(steps, ['noPay', 'keepProof', 'tell']);
  });
});

const HONEST = [
  'Hola mamá, llego a las 8. ¿Compro pan?',
  'Le recordamos su cita el 15 de enero a las 8:30 en el centro de salud. Traiga su cédula.',
  '¿Todavía tiene la bicicleta? ¿En cuánto me la deja?',
  'Promoción de hoy: 2 pizzas por C$ 300. Pago al recibir.',
  'Felicidades por tu cumpleaños, que cumplás muchos más',
  'Ganó el Real Estelí 2 a 1, qué partido',
  'Te paso el número de la clínica: 2222-0000',
  'BAC: compra por C$ 540.00 en Supermercado La Colonia. Si no la hizo, llame al número de su tarjeta.',
  'Vendo terreno en Nandaime, 2 manzanas, precio negociable',
  'Te mandé el dinero por Western Union, me avisás cuando lo retirés',
  'La reunión de padres es el viernes a las 4. No falten',
  'Mirá el video en https://www.youtube.com/watch?v=abc',
  'El doctor dijo que la operación salió bien, gracias a Dios',
  'Mi amor, ¿ya pagaste la luz? Vence el viernes',
  'Se me perdió el perro, si lo ven me avisan',
  'Hola, vi su anuncio en Yavaya, ¿está disponible?',
];
test('ordinary messages are left in peace', () => {
  HONEST.forEach((message) => {
    const { level, signs } = readMessage(shown(message));
    assert.equal(level, 'none', `«${message}» shows ${signs.map(({ id }) => id).join(', ')}`);
  });
});

test('a key that was sent to its owner is not a trick, but it is said what it is', () => {
  ['Su código de verificación es 482913. No lo comparta con nadie.', 'Tu código de WhatsApp: 123-456. No compartas este código', '482913 es tu código de Facebook', 'Nunca compartas tu código 5521 con nadie'].forEach((message) => assert.equal(readMessage(shown(message)).level, 'key', message));
  assert.equal(readMessage('No comparta su código con nadie').level, 'none');
});
test('what to do goes with what was found', () => {
  assert.deepEqual(readMessage(shown('Hola, cambié de número. ¿Me podés prestar dinero?')).steps, ['wait', 'family']);
  assert.deepEqual(readMessage(shown('Ya le deposité, mire el comprobante de pago')).steps, ['wait', 'account']);
  assert.deepEqual(readMessage('Hola').steps, []);
});
test('addresses that hide are told from ordinary ones', () => {
  const hides = (link: string) => readMessage(`Mirá esto ${link}`).signs.some(({ id }) => id === 'link');
  ['https://bit.ly/abc', 'http://banco.com/entrar', 'https://premio-claro.top', 'https://192.168.4.10/x', 'tinyurl.com/abc', 'https://banco-de-la-gente-segura.com'].forEach((link) => assert.ok(hides(link), link));
  ['https://yavaya.lat/mercadito', 'https://www.bancentral.gob.ni', 'https://wa.me/50588887777', 'https://maps.google.com/?q=x'].forEach((link) => assert.ok(!hides(link), link));
});
test('the marks fall on the words, also with accents, and nothing of the message is lost', () => {
  const message = shown('¡Última oportunidad! Mandá el código que te llegó.');
  const { signs } = readMessage(message);
  const parts = partsOf(message, signs);
  assert.equal(parts.map((part) => part.text).join(''), message);
  assert.deepEqual(parts.filter((part) => part.signs.includes('code')).map((part) => part.text), ['Mandá el código']);
  assert.deepEqual(parts.filter((part) => part.signs.includes('hurry')).map((part) => part.text), ['Última oportunidad']);
});
test('every sign and every step has its words', () => {
  TRICKS.forEach(([message]) => readMessage(shown(message)).signs.forEach(({ id }) => assert.ok(SIGNS[id])));
  Object.values(STEPS).forEach((step) => assert.ok(step.endsWith('.')));
});
