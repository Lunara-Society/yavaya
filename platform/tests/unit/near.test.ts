import { describe, expect, it } from 'vitest';
import { hourToCome } from '@/server/domains/near/hour';
import { strongOnes } from '@/server/domains/near/quakes';
import { talk } from '@/server/domains/roxi/writing/talk';

const NOW = new Date('2026-12-25T20:00:00Z');
const say = (...turns: string[]) => { const { talkingOf: _, country: __, ...said } = talk(turns, { locale: 'es', today: NOW, place: 'web', country: 'ni' }) as Record<string, unknown>; return said; };
const start = (order: object, sure = false) => ({ do: 'journey', order: { how: 'start', ...order }, sure });

describe('"voy para Estelí, llego a las 6"', () => {
  it('is understood whole, and nothing begins without a yes', () => {
    expect(say('voy para Estelí, llego a las 6, avísale a mi gente')).toEqual(start({ place: 'Estelí', hour: '18:00', next: true }));
    expect(say('voy saliendo para León y llego en media hora', 'sí')).toEqual(start({ place: 'León', minutes: 30 }, true));
    expect(say('voy para Estelí y llego a las 6 de la tarde', 'no')).toEqual({ do: 'words', key: 'ok' });
    expect(say('voy para Estelí y llego a las 6', 'mejor a las 7 de la noche', 'sí, avísales')).toEqual(start({ place: 'Estelí', hour: '19:00' }, true));
  });
  it('asks for what is missing', () => {
    expect(say('avísale a mi mamá cuando llegue')).toMatchObject({ do: 'ask_journey', what: 'where', again: false });
    expect(say('avísale a mi mamá cuando llegue', 'a la casa de mi abuela')).toMatchObject({ do: 'ask_journey', what: 'when', trip: { place: 'la casa de mi abuela' } });
    expect(say('avísale a mi mamá cuando llegue', 'a la casa de mi abuela', 'en 2 horas')).toEqual(start({ place: 'la casa de mi abuela', minutes: 120 }));
    expect(say('avísale a mi mamá cuando llegue', 'a León', 'pues no sé')).toMatchObject({ do: 'ask_journey', what: 'when', again: true });
  });
  it('hears that they arrived, that they are well, and who asks for others', () => {
    const how = (...turns: string[]) => (say(...turns).order as { how: string } | undefined)?.how;
    expect([how('ya llegué'), how('ya llegué a Managua gracias a Dios'), how('que le avisen a mi esposo que ya llegué'), how('diles que estoy bien'), how('¿ya llegó mi hija?'), how('avísame cuando llegue mi hija')]).toEqual(['arrived', 'arrived', 'arrived', 'well', 'whose', 'follow']);
    expect([how('voy para Estelí y llego a las 6', 'sí', 'voy atrasado'), how('voy para Estelí y llego a las 6', 'sí', 'ya no voy')]).toEqual(['more', 'stop']);
  });
  it('is not heard where somebody talks about something else', () => {
    for (const text of ['voy a comprar arroz', 'voy para el mercado', 'avísame cuando llegue mi paquete', 'voy a llegar tarde al trabajo, avísale a mi jefe', 'a qué hora llega el bus a León', 'recuérdame avisar a mi mamá cuando llegue', 'cómo va mi pedido', 'estoy bien gracias']) expect([text, ['journey', 'ask_journey'].includes(String(say(text).do))]).toEqual([text, false]);
  });
});

describe('the hour that they said', () => {
  it('is the next time that their clock says it', () => {
    // Two in the afternoon in Managua.
    expect(hourToCome('18:00', 'America/Managua', NOW)!.toISOString()).toBe('2026-12-26T00:00:00.000Z');
    expect(hourToCome('13:00', 'America/Managua', NOW)!.toISOString()).toBe('2026-12-26T19:00:00.000Z');
    expect([hourToCome('25:00', 'America/Managua', NOW), hourToCome('', 'America/Managua', NOW)]).toEqual([null, null]);
  });
});

describe('the earthquakes worth asking about', () => {
  const quake = (mag: number, more: { at?: number; place?: [number, number, number]; type?: string } = {}) => ({ id: `us${mag}`, properties: { mag, time: more.at ?? NOW.getTime() - 20 * 60_000, type: more.type ?? 'earthquake' }, geometry: { coordinates: more.place ?? [-86.6, 11.7, 30] } });
  const of = (...features: object[]) => strongOnes({ features }, NOW).map(({ magnitude, km }) => [magnitude, km]);
  it('are the strong ones of here, and the stronger the farther', () => {
    expect(of(quake(4.8), quake(5.2), quake(5.8), quake(7.1))).toEqual([[52, 50], [58, 90], [71, 350]]);
    expect(of(quake(6, { place: [140, 35, 10] }), quake(6, { type: 'explosion' }), quake(6, { at: NOW.getTime() - 3 * 3_600_000 }))).toEqual([]);
    expect(of(quake(5.8, { place: [-86.6, 11.7, 180] }), quake(6.6, { place: [-86.6, 11.7, 180] }))).toEqual([[66, 220]]);
  });
});
