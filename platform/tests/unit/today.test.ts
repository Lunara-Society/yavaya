import { describe, expect, it } from 'vitest';
import { check } from '@/server/domains/roxi/writing/scam';
import { talk } from '@/server/domains/roxi/writing/talk';
import { todayIn } from '@/server/domains/roxi/writing/today';

const about = { locale: 'es' as const, today: new Date('2026-12-25T00:00:00Z'), place: 'web' as const };

describe('work and food for today', () => {
  it.each([
    ['necesito a alguien para cargar una mudanza hoy, pago 400', { how: 'put', kind: 'work', title: 'Cargar una mudanza', amount: '400' }],
    ['Busco una persona que me limpie el patio esta tarde, le pago 300', { how: 'put', kind: 'work', title: 'Me limpie el patio', amount: '300' }],
    ['ocupo a alguien hoy a las 2 para descargar un camión, pago 500', { how: 'put', kind: 'work', amount: '500', until: '14:00' }],
    ['me quedaron 12 nacatamales, los doy a 30', { how: 'put', kind: 'food', title: '12 nacatamales', amount: '30' }],
    ['me sobraron 5 almuerzos a 60 cada uno hasta las 8 de la noche', { how: 'put', kind: 'food', title: '5 almuerzos', amount: '60', until: '20:00' }],
    ['¿hay chambas para hoy?', { how: 'look', kind: 'work' }],
    ['busco una chambita', { how: 'look', kind: 'work' }],
    ['¿qué hay de los últimos del día?', { how: 'look', kind: 'food' }],
  ])('reads "%s"', (text, said) => expect(todayIn(text)).toMatchObject(said));
  it.each(['busco trabajo de contador', 'necesito a alguien que cuide a mi mamá todos los días desde hoy', 'me quedan 3 cuotas del préstamo', 'vendo una refrigeradora', 'recuérdame la comida de hoy', '¿cuánto está el pan?', 'me quedaron debiendo 500'])('leaves "%s" to whoever knows', (text) => expect(todayIn(text)).toBeNull());
  it('is a part of the conversation, and does not take a reminder nor an ad', () => {
    expect(talk(['necesito a alguien para cargar una mudanza hoy, pago 400'], about)).toMatchObject({ do: 'today', said: { how: 'put' } });
    expect(talk(['recuérdame hoy a las 5 buscar una chamba'], about)).toMatchObject({ do: 'remind' });
    expect(talk(['busco trabajo en Managua'], about)).not.toMatchObject({ do: 'today' });
  });
  it('an honest notice does not look like a fraud, and the usual tricks do', () => {
    for (const text of ['Cargar una mudanza. Frente al parque', '12 nacatamales de cerdo. Recién hechos', 'Ayudante de albañil por hoy. Traer botas', 'Lavar ropa. Casa verde, preguntar por doña Ana']) expect(check(text).level, text).toBe('none');
    expect(check('Trabajo hoy. Primero deposita 200 para apartar tu cupo').signs.length).toBeGreaterThan(0);
  });
});
