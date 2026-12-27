import { describe, expect, it } from 'vitest';
import { POSTER, POSTER_KINDS } from '@/config/poster';
import { posterWords } from '@/i18n/poster';
import { posterIn } from '@/server/domains/roxi/writing/poster';
import { talk } from '@/server/domains/roxi/writing/talk';
import { cleanTitle, cut, posterAt, readPoster } from '@/ui/poster/link';
import { PALETTES } from '@/ui/poster/looks';

/** WCAG 2.2, relative luminance. */
const light = (color: string): number => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255).map((one) => (one <= 0.04045 ? one / 12.92 : ((one + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string): number => { const [high, low] = [light(a), light(b)].sort((x, y) => y - x); return (high! + 0.05) / (low! + 0.05); };

describe('the picture that Roxi makes', () => {
  it('can be read in every colour, small letters too', () => {
    for (const [name, { ground, ink, accent, onAccent }] of Object.entries(PALETTES)) {
      expect(contrast(ink, ground), `${name}: what is written`).toBeGreaterThanOrEqual(7);
      expect(contrast(onAccent, accent), `${name}: what is on the plate`).toBeGreaterThanOrEqual(4.5);
      // The price of "Con marco" is written with it, and very large.
      expect(contrast(accent, ground), `${name}: the price`).toBeGreaterThanOrEqual(3);
    }
  });

  it('has an example for each use that fits in its own boxes', () => {
    for (const locale of ['es', 'en'] as const) for (const kind of POSTER_KINDS) {
      const { title, line, foot, rows } = posterWords(locale).kinds[kind].example;
      expect(title.length).toBeLessThanOrEqual(POSTER.title);
      expect(line.length).toBeLessThanOrEqual(POSTER.line);
      expect(foot.length).toBeLessThanOrEqual(POSTER.foot);
      expect(rows.length).toBeLessThanOrEqual(POSTER.rows);
    }
  });

  it('carries in its link what is sold and its price, and nobody’s telephone nor address', () => {
    expect(readPoster(posterAt({ kind: 'sell', title: 'Queso fresco', price: 'C$90' }).split('#')[1]!)).toEqual({ kind: 'sell', title: 'Queso fresco', price: 'C$90' });
    expect(cleanTitle('Pan (2 x 1) ¡hoy!')).toBe('Pan (2 x 1) ¡hoy!');
    for (const bad of ['Llama al 8888 0000', 'Llama al 8888-0000', 'Entra a estafa.com', 'www.estafa', 'Su cuenta: +505 8888 0000']) expect(cleanTitle(bad), bad).toBe('');
    expect(readPoster('para=sell&t=Pan&p=llama 88880000')).toEqual({ kind: 'sell', title: 'Pan', price: '' });
    expect(readPoster('t=Pan')).toBeNull();
  });

  it('cuts a text in what is read from afar and what is read from near', () => {
    expect(cut('Aviso: este local permanecerá cerrado hoy.')).toEqual({ title: 'Aviso', line: 'este local permanecerá cerrado hoy.' });
    expect(cut('¡Hay nacatamales! Recién hechos.\nPide el tuyo.')).toEqual({ title: '¡Hay nacatamales!', line: 'Recién hechos. Pide el tuyo.' });
    expect(cut('Pan a C$1.50')).toEqual({ title: 'Pan a C$1.50', line: '' });
    const long = cut('Vendo una cama matrimonial de madera de cedro casi nueva con su colchón y dos mesitas de noche');
    expect(long.title.length).toBeLessThanOrEqual(POSTER.title);
    expect(`${long.title} ${long.line}`).toBe('Vendo una cama matrimonial de madera de cedro casi nueva con su colchón y dos mesitas de noche');
  });
});

describe('Roxi hears that they want a picture', () => {
  it.each([
    ['hazme un cartel para vender nacatamales a 80 córdobas', { kind: 'sell', title: 'Nacatamales', price: '80', currency: 'NIO' }],
    ['necesito un letrero que diga cerrado por hoy', { kind: 'notice', title: 'Cerrado por hoy' }],
    ['quiero una imagen para vender mi moto en facebook', { kind: 'sell', title: 'Moto' }],
    ['haceme un flyer de mi pulpería', { kind: 'sell', title: '' }],
    ['diseñame un afiche para la kermés del domingo', { kind: 'event', title: 'Kermés del domingo' }],
    ['crear un volante para clases de inglés a 200 la hora', { kind: 'service', title: 'Clases de inglés', price: '200' }],
    ['hazme un cartel con mis precios', { kind: 'menu', title: '' }],
    ['make me a flyer to sell tamales for 5 dollars', { kind: 'sell', title: 'Tamales', price: '5', currency: 'USD' }],
    ['un cartel de cerrado', { kind: 'notice', title: 'Cerrado' }],
    ['hazme una imagen', { kind: 'sell', title: '' }],
  ])('%s', (text, order) => { expect(posterIn(text)).toEqual(order); });

  it.each(['quiero una imagen de la virgen', 'hazme un cartel de mi perro perdido', 'vi un cartel que dice se alquila', 'cuánto cuesta hacer un rótulo', 'hazme un video para vender pan', 'quiero hacer una carta de renuncia', 'vendo un letrero luminoso', 'necesito una imagen de resonancia magnética', 'quiero un diseño de uñas', 'hazme un poster de arma en venta'])('and not in «%s»', (text) => { expect(posterIn(text)).toBeNull(); });

  it('opens the page with it written, in the middle of anything', () => {
    const about = { locale: 'es' as const, today: new Date('2026-12-27T12:00:00Z'), place: 'web' as const };
    expect(talk(['hola', 'hazme un cartel para vender pan a 15 córdobas'], about)).toMatchObject({ do: 'poster', kind: 'sell', title: 'Pan', price: '15' });
    expect(talk(['vendo una cama', 'mejor hazme un afiche'], about).do).toBe('poster');
    expect(talk(['me quiero morir, hazme un cartel'], about).do).toBe('danger');
  });
});
