import { describe, expect, it } from 'vitest';
import { priceOf } from '@/server/domains/prices/estimate';
import { check } from '@/server/domains/roxi/writing/scam';
import { talk } from '@/server/domains/roxi/writing/talk';
import { togetherIn } from '@/server/domains/roxi/writing/together';
import { costOf, grainOf, isShared, portionOf } from '@/server/domains/together/parts';

const about = { locale: 'es' as const, today: new Date('2026-12-31T00:00:00Z'), place: 'web' as const };

describe('a sack between several', () => {
  it.each([
    ['quiero comprar un quintal de frijoles rojos entre 10, cuesta 2600', { how: 'put', title: 'Un quintal de frijoles rojos', total: '2600', parts: 10 }],
    ['busco con quién compartir un saco de arroz', { how: 'put', title: 'Un saco de arroz' }],
    ['¿quién se apunta a un quintal de maíz? vale 1,200 y somos 4', { how: 'put', title: 'Un quintal de maíz', total: '1200', parts: 4 }],
    ['compremos 2 cajillas de huevos entre cinco vecinos', { how: 'put', title: '2 cajillas de huevos', parts: 5 }],
    ['vamos a comprar medio quintal de azúcar entre varios, sale en 1500', { how: 'put', title: 'Medio quintal de azúcar', total: '1500' }],
    ['quiero partir un quintal de cebolla con mis vecinos entre 6', { how: 'put', title: 'Un quintal de cebolla', parts: 6 }],
    ['I want to share a sack of rice between 8, it costs 50', { how: 'put', title: 'A sack of rice', total: '50', parts: 8 }],
    ['¿hay compras en grupo cerca?', { how: 'look' }],
    ['¿alguien quiere comprar juntos?', { how: 'look' }],
  ])('reads "%s"', (text, said) => expect(togetherIn(text)).toEqual(said));
  it.each([
    'gastamos 900 entre 3, ¿cuánto le toca a cada uno?', 'vendo un quintal de frijoles', '¿a cuánto está el quintal de maíz?', 'compré un saco de cemento en 400', 'quiero comprar una moto', 'compartir la cuenta entre 4', 'recuérdame comprar un saco de arroz entre semana',
    'divide 2600 entre 10', 'me deben un quintal de frijoles', 'apunta que compré 2 sacos de maíz', 'quiero comprar un quintal de frijoles', 'un regalo entre varios', 'cuánto rinde un quintal de arroz entre 10 personas', 'hazme una carta para comprar un terreno a medias',
  ])('leaves "%s" to whoever knows', (text) => expect(togetherIn(text)).toBeNull());
  it('is a part of the conversation, and takes no sum, ad nor reminder', () => {
    expect(talk(['quiero comprar un quintal de frijoles rojos entre 10, cuesta 2600'], about)).toMatchObject({ do: 'together', said: { how: 'put' } });
    expect(talk(['vendo un quintal de frijoles a 2600'], about)).not.toMatchObject({ do: 'together' });
    expect(talk(['necesito a alguien para cargar un saco hoy, pago 100'], about)).toMatchObject({ do: 'today' });
    expect(talk(['recuérdame mañana a las 8 comprar juntos el saco de arroz'], about)).toMatchObject({ do: 'remind' });
  });
});

describe('its sums', () => {
  it('nobody pays a cent less than what it costs', () => {
    expect(costOf(260_000, 10)).toBe(26_000);
    expect(costOf(100_00, 3)).toBe(3334);
    for (const parts of [2, 3, 7, 11, 40]) expect(costOf(99_999, parts) * parts).toBeGreaterThanOrEqual(99_999);
    expect(costOf(100_00, 3, 3)).toBe(100_00);
  });
  it('says what each one takes home, only when it is known', () => {
    expect(portionOf('1 quintal de frijoles rojos', 10)).toEqual({ unit: 'lb', each: 10 });
    expect(portionOf('50 libras de arroz', 4)).toEqual({ unit: 'lb', each: 12.5 });
    expect(portionOf('2 cajillas de huevos', 5)).toEqual({ unit: 'dozen', each: 1 });
    expect(portionOf('Un galón de aceite', 4)).toEqual({ unit: 'l', each: 0.95 });
    for (const title of ['Un saco de arroz', 'Cemento', 'Una caja de tomates']) expect(portionOf(title, 10), title).toBeNull();
  });
  it('the sack is of the colour of what is in it', () => {
    expect([grainOf('1 quintal de frijoles rojos'), grainOf('Arroz'), grainOf('frijoles negros'), grainOf('un saco de maíz'), grainOf('cemento')]).toEqual(['red', 'white', 'black', 'yellow', 'brown']);
  });
  it('a quintal can be put next to the official price of a pound', () => {
    expect(priceOf('1 quintal de frijoles rojos', [{ food: 'beans_red', unit: 'lb', amount: 3000 }])).toMatchObject({ times: 100, said: true });
  });
});

describe('what is not put up', () => {
  it('medicines are not shared out, and food is', () => {
    for (const text of ['Una caja de pastillas para la presión', 'Antibióticos entre varios', 'jarabe']) expect(isShared(text), text).toBe(false);
    for (const text of ['Un quintal de frijoles', 'Una caja de jabón de lavar', 'Papel higiénico']) expect(isShared(text), text).toBe(true);
  });
  it('an honest one does not look like a fraud, and the usual tricks do', () => {
    for (const text of ['1 quintal de frijoles rojos. Lo compramos el sábado en el Oriental. Frente al parque', 'Un saco de arroz de 100 libras. Pagan cuando se los entregue']) expect(check(text).level, text).toBe('none');
    expect(check('Un quintal de arroz. Deposita antes 300 para apartar tu parte').signs.length).toBeGreaterThan(0);
  });
});
