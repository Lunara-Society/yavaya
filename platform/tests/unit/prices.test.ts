import { describe, expect, it } from 'vitest';
import { formatPrice } from '@/ui/mercadito/format';
import { sayable } from '@/ui/roxi/aloud';

describe('a price on the site', () => {
  it('has the sign that people write at home, and not the code of a bank', () => {
    const es = (minor: number, currency: string) => formatPrice(minor, currency, 'es').replace(/\u00a0/g, ' ');
    expect(['NIO', 'GTQ', 'HNL', 'CRC', 'PAB', 'BZD', 'USD', 'MXN'].map((currency) => es(520_000, currency))).toEqual(['C$5,200', 'Q 5,200', 'L 5,200', '₡5,200', 'B/. 5,200', 'BZ$5,200', 'US$5,200', 'MX$5,200']);
    expect(es(1_250, 'NIO')).toBe('C$12.50');
    expect(formatPrice(4_000, 'USD', 'en')).toBe('US$40');
  });
  it('is never the same for two countries, and is read aloud with the name of its money', () => {
    const signs = ['NIO', 'GTQ', 'HNL', 'CRC', 'PAB', 'BZD', 'USD', 'MXN'].map((currency) => formatPrice(100, currency, 'es'));
    expect(new Set(signs).size).toBe(signs.length);
    expect(signs.map((price) => sayable(price, { locale: 'es' }))).toEqual(['1 córdobas', '1 quetzales', '1 lempiras', '1 colones', '1 balboas', '1 dólares de Belice', '1 dólares', '1 pesos']);
  });
  it('of another money keeps what the browser says', () => expect(formatPrice(1_000, 'EUR', 'es')).toMatch(/10/));
});
