import { describe, expect, it } from 'vitest';
import { LISTING_CATEGORIES, LISTING_CONDITIONS } from '@/server/domains/mercadito/rules';
import { moneyFor, readReady } from '@/ui/mercadito/ready';

/** What the app writes (app-next/src/shop/ready.ts) for "Vendo mesa de madera, 6 sillas. C$ 4,500". */
const LINK = '#t=Mesa+de+madera%2C+6+sillas&p=4500&m=NIO&c=home&e=like_new&d=Poco+uso%2C+se+entrega+en+Masaya.';

describe('a listing prepared for its seller', () => {
  it('reads the link the app makes', () => {
    const ready = readReady(LINK);
    expect(ready).toEqual({ title: 'Mesa de madera, 6 sillas', price: '4500', currency: 'NIO', category: 'home', condition: 'like_new', description: 'Poco uso, se entrega en Masaya.' });
    expect(LISTING_CATEGORIES).toContain(ready!.category);
    expect(LISTING_CONDITIONS).toContain(ready!.condition);
  });

  it('shows no address somebody slipped in, and no odd key', () => {
    const ready = readReady(`#${new URLSearchParams({ t: 'Moto www.malo.example', p: '1e9', c: '<b>', d: `https://malo.example/a ${'x'.repeat(9000)}` })}`)!;
    expect(ready.title).toBe('Moto');
    expect(ready.price).toBeUndefined();
    expect(ready.category).toBeUndefined();
    expect(ready.description).not.toContain('malo');
    expect(ready.description!.length).toBeLessThanOrEqual(600);
  });

  it('keeps dollars as dollars, and a price in the town\'s money as such', () => {
    expect(moneyFor('USD', 'NIO')).toBe('USD');
    expect(moneyFor('$', 'NIO')).toBe('USD');
    expect(moneyFor('$', 'MXN')).toBe('MXN');
    expect(moneyFor('NIO', 'NIO')).toBe('NIO');
    expect(moneyFor(undefined, 'HNL')).toBe('HNL');
  });

  it('is nothing without a name', () => {
    expect(readReady('')).toBeNull();
    expect(readReady('#p=100')).toBeNull();
  });
});
