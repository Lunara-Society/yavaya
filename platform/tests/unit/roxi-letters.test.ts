import { describe, expect, it } from 'vitest';
import { labelOf, letterWords } from '@/i18n/letters';
import { GUIDE_IDS, guide } from '@/server/domains/roxi/guides/library';
import { paymentDays, payments, readDay } from '@/server/domains/roxi/letters/dates';
import { FIELDS, LETTER_KINDS, LETTER_PAGES, letterAt, shapeOf, type Given, type LetterKind } from '@/server/domains/roxi/letters/kinds';
import { amountInWords } from '@/server/domains/roxi/letters/number-words';
import { prepareLetter } from '@/server/domains/roxi/letters/prepare';
import { BLANK, letterText, writeLetter as write } from '@/server/domains/roxi/letters/write';
import { pdfOf } from '@/ui/roxi/letter/pdf';

const LOCALES = ['es', 'en'] as const;
const writeLetter = (kind: LetterKind, given: Given, locale: (typeof LOCALES)[number]) => write(kind, given, locale, letterWords(locale));
/** Everything a paper asks for, each field with a value that can be found again on the paper. */
const filled = (kind: LetterKind): Given => ({
  ...Object.fromEntries(FIELDS[kind].ask.filter((key) => key !== 'items').map((key) => [key, { date: '2026-12-24', amount: '8,500.50', whole: '3', currency: 'NIO', every: 'month', interest: 'none', time: '15:00' }[shapeOf(kind, key) as string] ?? `<${key}>`])),
  items: [{ what: 'Puerta', many: '2', each: '3,500' }, { what: 'Flete', many: '', each: '250.5' }],
});

describe('the papers that Roxi writes (docs/roxi/LETTERS.md)', () => {
  it('writes an amount in words as a receipt carries it', () => {
    const es = (amount: number) => amountInWords(amount, 'NIO', 'es');
    expect(es(1)).toBe('un córdoba con 00/100');
    expect(es(21)).toBe('veintiún córdobas con 00/100');
    expect(es(100)).toBe('cien córdobas con 00/100');
    expect(es(8500.5)).toBe('ocho mil quinientos córdobas con 50/100');
    expect(es(31_541.07)).toBe('treinta y un mil quinientos cuarenta y un córdobas con 07/100');
    expect(es(1_000_000)).toBe('un millón de córdobas con 00/100');
    expect(es(1_500_000)).toBe('un millón quinientos mil córdobas con 00/100');
    // A cent less than a whole one is not rounded away.
    expect(es(0.99)).toBe('cero córdobas con 99/100');
    expect([es(0), es(-5), es(1e12), es(Number.NaN)]).toEqual([null, null, null, null]);
    expect(amountInWords(121, 'USD', 'en')).toBe('one hundred twenty-one dollars and 00/100');
  });

  it('parts a debt so that it adds up to the cent, on days that exist', () => {
    for (const [total, times] of [[10_000, 3], [100, 7], [0.05, 2], [8_500.5, 12]] as const) {
      const parts = payments(total, times);
      expect(parts).toHaveLength(times);
      expect(Math.round(parts.reduce((sum, part) => sum + part * 100, 0))).toBe(Math.round(total * 100));
      expect(parts.every((part) => part >= 0)).toBe(true);
    }
    const days = (first: string, every: 'week' | 'fortnight' | 'month', times: number) => paymentDays(readDay(first)!, every, times).map((day) => day.toISOString().slice(0, 10));
    expect(days('2027-01-31', 'month', 4)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
    expect(days('2026-12-15', 'month', 2)).toEqual(['2026-12-15', '2027-01-15']);
    expect(days('2026-12-24', 'week', 3)).toEqual(['2026-12-24', '2026-12-31', '2027-01-07']);
    expect(days('2026-12-24', 'fortnight', 2)).toEqual(['2026-12-24', '2027-01-08']);
    expect(readDay('2026-02-31')).toBeNull();
  });

  it('puts everything it asked for on the paper, and leaves nothing out when nothing is missing', () => {
    for (const locale of LOCALES) {
      for (const kind of LETTER_KINDS) {
        const { sheet, missing } = writeLetter(kind, filled(kind), locale);
        expect(missing, `${kind} ${locale}`).toEqual([]);
        const all = JSON.stringify(sheet);
        for (const key of FIELDS[kind].ask) if (['text', 'long', 'phone'].includes(shapeOf(kind, key))) expect(all, `${kind} ${locale}: ${key}`).toContain(`<${key}>`);
        expect(all, `${kind} ${locale}`).not.toMatch(/undefined|null|NaN|\[object/);
        // Only what is written by hand on purpose is still blank: a document's number, and who received it.
        [...sheet.to, ...sheet.body, ...sheet.after, sheet.dateline].forEach((line) => expect(line, `${kind} ${locale}`).not.toContain(BLANK));
        expect(letterText(sheet)).not.toMatch(/\*\*|_{6}/);
      }
    }
  });

  it('is a paper to fill in by hand when nothing was said, and says what is missing', () => {
    for (const locale of LOCALES) {
      for (const kind of LETTER_KINDS) {
        const { sheet, missing } = writeLetter(kind, {}, locale);
        expect(missing.length, kind).toBeGreaterThan(3);
        missing.forEach((key) => expect(labelOf(letterWords(locale), kind, key).label, `${kind}: ${key}`).toBeTruthy());
        expect(JSON.stringify(sheet), kind).toContain('____');
        expect(JSON.stringify(sheet), kind).not.toMatch(/undefined|null|NaN/);
      }
    }
  });

  it('adds up a quote, and never calls a total what it does not know', () => {
    const items = [{ what: 'Puerta de cedro', many: '2', each: '3,500' }, { what: 'Instalación', many: '', each: '900.50' }];
    const { sheet } = writeLetter('quote', { currency: 'NIO', items }, 'es');
    expect(sheet.table!.rows.map((row) => row[3])).toEqual(['C$7,000.00', 'C$900.50']);
    expect(sheet.stamp).toBe('C$7,900.50');
    expect(writeLetter('quote', { currency: 'NIO', items: [...items, { what: 'Flete', many: '1', each: '' }] }, 'es').sheet.stamp).toBe(BLANK);
  });

  it('says whose dollar it is', () => {
    expect(writeLetter('receipt', { money: '300', currency: 'USD' }, 'es').sheet.stamp).toBe('US$300.00');
  });

  it('gives Roxi the text, what to ask next, and a link that tells no server anything', () => {
    const paper = prepareLetter('receipt', { me: 'Ana Pérez', other: 'Luis & Co', money: 8500, currency: 'nio', what: 'una bicicleta', date: '2026-12-24', times: '9', nonsense: 'x' }, 'es', 'https://yavaya.lat');
    expect(paper.text).toContain('ocho mil quinientos córdobas');
    expect(paper.still_missing).toEqual([{ field: 'place', ask: 'Tu ciudad o pueblo' }]);
    const [address, said] = paper.link.split('#');
    expect(address).toBe('https://yavaya.lat/roxi/cartas/recibo-de-dinero');
    expect(Object.fromEntries(new URLSearchParams(said))).toEqual({ me: 'Ana Pérez', other: 'Luis & Co', money: '8500', currency: 'NIO', what: 'una bicicleta', date: '2026-12-24' });
    // A list may come as text, and a broken one is no list.
    const quote = prepareLetter('quote', { items: '[{"what":"Pan","many":3,"each":"20"}]', currency: 'GTQ' }, 'es', '');
    expect(quote.text).toMatch(/Pan · 3 · Q\s20\.00 · Q\s60\.00/);
    expect(prepareLetter('quote', { items: '[{' }, 'es', '').still_missing.map(({ field }) => field)).toContain('items');
  });

  it('has a page of its own for each, and guides only lead to papers that exist', () => {
    expect(new Set(Object.values(LETTER_PAGES)).size).toBe(LETTER_KINDS.length);
    LETTER_KINDS.forEach((kind) => expect(letterAt(LETTER_PAGES[kind])).toBe(kind));
    const led = GUIDE_IDS.flatMap((id) => guide(id).letter ?? []);
    expect(led.length).toBeGreaterThan(10);
    led.forEach((kind) => expect(LETTER_KINDS).toContain(kind));
  });

  it('makes a PDF whose table says where each part is', () => {
    const pdf = Buffer.from(pdfOf([{ jpeg: new Uint8Array([1, 2, 3]), width: 17, height: 22 }, { jpeg: new Uint8Array([4]), width: 17, height: 22 }]));
    const text = pdf.toString('latin1');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Count 2');
    const table = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(table, table + 4)).toBe('xref');
    [...text.slice(table).matchAll(/^(\d{10}) 00000 n/gm)].forEach(([, at], i) => expect(text.slice(Number(at)).startsWith(`${i + 1} 0 obj`)).toBe(true));
  });
});
