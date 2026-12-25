import { describe, expect, it } from 'vitest';
import { easyWords } from '@/i18n/easy';
import { cleanName, cleanPhone, EASY_PEOPLE, hrefOf, packEasy, tidyEasy, unpackEasy, whatsappOf, type Easy } from '@/ui/roxi/easy-store';

const CARMEN: Easy = { name: 'Carmen', country: 'ni', people: [{ name: 'Rosa María', phone: '88880001', via: 'call' }, { name: 'Ñico', phone: '+13055550100', via: 'whatsapp' }] };

describe('the simple screen as it was prepared (docs/roxi/EASY.md)', () => {
  it('travels in a link and arrives the same, with its accents', () => {
    const packed = packEasy(CARMEN);
    // Only what a link carries as it is. Matches "aZ0-_"; rejects "+" and "=". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5B%5Cw-%5D%2B%24
    expect(packed).toMatch(/^[\w-]+$/);
    expect(unpackEasy(packed)).toEqual(CARMEN);
  });
  it('never sends a photo', () => {
    const photo = `data:image/jpeg;base64,${'A'.repeat(4000)}`;
    const packed = packEasy({ ...CARMEN, people: CARMEN.people.map((one) => ({ ...one, photo })) });
    expect(unpackEasy(packed)).toEqual(CARMEN);
  });
  it('believes nothing of a link: no code, no address, no fifth person, no number that is not one', () => {
    const sent = (value: unknown) => unpackEasy(btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''));
    expect(sent(['x', 'ni', ['<img src=x>', '8888-0001', 0]])!.people[0]!.name).toBe('img src=x');
    expect(sent(['x', 'ni', ['Rosa', 'javascript:alert(1)', 0]])).toBeNull();
    expect(sent(['x', 'zz', ['Rosa', '88880001', 7]])).toEqual({ name: 'x', people: [{ name: 'Rosa', phone: '88880001', via: 'call' }] });
    expect(sent(['x', 'ni', ...Array.from({ length: 9 }, (_, i) => [`P${i}`, `8888000${i}`, 0])])!.people).toHaveLength(EASY_PEOPLE);
    for (const nothing of ['', '%%%', 'e30', 'bnVsbA', 'x'.repeat(5000)]) expect(unpackEasy(nothing)).toBeNull();
    expect(tidyEasy({ name: 'x', people: [{ name: 'Rosa', phone: '88880001', via: 'call', photo: 'https://evil.example/x.jpg' }] })!.people[0]).not.toHaveProperty('photo');
  });
  it('cleans what people type', () => {
    expect(cleanPhone(' +505 8888-0001 ')).toBe('+50588880001');
    expect(cleanPhone('8888 0001')).toBe('88880001');
    expect(cleanPhone('12')).toBe('');
    expect(cleanPhone('1'.repeat(16))).toBe('');
    expect(cleanName('  Rosa\n')).toBe('Rosa');
  });
  it('gives WhatsApp the number with its country, and calls with the number as it is', () => {
    expect(whatsappOf('88880001', 'ni')).toBe('50588880001');
    expect(whatsappOf('5512345678', 'mx')).toBe('525512345678');
    expect(whatsappOf('50588880001', 'ni')).toBe('50588880001');
    expect(whatsappOf('+13055550100', 'ni')).toBe('13055550100');
    expect(whatsappOf('88880001', undefined)).toBeNull();
    expect(hrefOf(CARMEN.people[0]!, 'ni')).toBe('tel:88880001');
    expect(hrefOf(CARMEN.people[1]!, 'ni')).toBe('https://wa.me/13055550100');
    // Without a country nobody knows which WhatsApp it is: the button calls, and does not open a stranger's.
    expect(hrefOf({ name: 'Rosa', phone: '88880001', via: 'whatsapp' }, undefined)).toBe('tel:88880001');
  });
  it('has the same blanks to fill in both languages', () => {
    // What is between braces. Matches "{name}"; rejects "name". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5C%7B%5Cw%2B%5C%7D
    const blanks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    const [es, en] = [easyWords('es'), easyWords('en')];
    for (const key of Object.keys(es) as Array<keyof typeof es>) expect(blanks(en[key]), key).toEqual(blanks(es[key]));
  });
});
