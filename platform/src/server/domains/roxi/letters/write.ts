import type { Locale } from '@/i18n/config';
import type { LettersContent } from '@/i18n/letters/type';
import { intlLocale } from '@/ui/mercadito/format';
import { parseAmount } from '../amount';
import { paymentDays, payments, readDay } from './dates';
import { EVERY, FIELDS, INTEREST, isCurrency, isOptional, MOST_ITEMS, MOST_PAYMENTS, type Currency, type Every, type FieldKey, type Given, type Interest, type LetterKind } from './kinds';
import { amountInWords, MOST_MONEY } from './number-words';

/**
 * A paper, from what somebody said to what goes on the sheet. It runs in the
 * browser, where everything they write stays (src/ui/roxi/letter), and on the
 * server for Roxi (/api/roxi/letters), and writes the same in both. It reads
 * no record and no clock.
 *
 * What is missing is a blank line, so that a paper with nothing filled in is
 * still one that can be printed and completed by hand.
 */
export type Sheet = {
  title: string;
  /** An amount or a few words shown large under the title. */
  stamp?: string;
  dateline: string;
  to: string[];
  /** Paragraphs. What is between ** is what people look for first, and is written stronger. */
  body: string[];
  /** `items`: what is charged for. `plan`: payments, with room to sign beside each. */
  table?: { shape: 'items' | 'plan'; head: string[]; rows: string[][]; total?: string };
  after: string[];
  close?: string;
  signs: Array<{ name: string; under: string[] }>;
  centred?: boolean;
};
export const BLANK = '____________________';
const LONGEST = { line: 160, text: 900 };

/** What a template writes with (src/i18n/letters). Each gives the blank when there is nothing to write. */
export type Pen = {
  v(key: Exclude<FieldKey, 'items'>): string;
  has(key: Exclude<FieldKey, 'items'>): boolean;
  day(key: Exclude<FieldKey, 'items'>): string;
  /** "Estelí, 24 de diciembre de 2026" */
  dateline(): string;
  money(): string;
  /** "(ocho mil quinientos córdobas con 00/100)" */
  words(): string;
  times(): number | null;
  every(): Every;
  interest(): Interest;
  schedule(): { rows: Array<{ day: string; amount: string }>; total: string } | null;
  items(): { rows: Array<{ what: string; many: string; each: string; total: string }>; total: string } | null;
};

const strip = (value: string | undefined, most: number): string => (value ?? '').replace(/\*{2,}/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, most);
/** A price as people type it, or null. */
function readMoney(value: string | undefined): number | null {
  if (!value || !/\d/.test(value)) return null;
  const read = parseAmount(value);
  return Number.isFinite(read) && read > 0 && read <= MOST_MONEY ? read : null;
}
/** Always to the cent, and dollars always as "US$": on a paper that somebody else reads, "$" could be another money. */
const inMoney = (amount: number, currency: Currency | undefined, locale: Locale): string =>
  `${currency === 'USD' ? 'US' : ''}${new Intl.NumberFormat(intlLocale(locale), { ...(currency ? { style: 'currency', currency, currencyDisplay: 'narrowSymbol' } : {}), minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)}`;
const inFull = (date: Date, locale: Locale): string => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'long', timeZone: 'UTC' }).format(date);

/** Matches "15:00", which is what a time field sends; rejects "3 pm", which is left as it was said. Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B2%7D%3A%5Cd%7B2%7D%24 */
const CLOCK = /^\d{2}:\d{2}$/;
const readTime = (value: string, locale: Locale): string => (CLOCK.test(value) ? new Intl.DateTimeFormat(intlLocale(locale), { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(new Date(`2026-01-01T${value}:00Z`)) : value);

function penFor(given: Given, locale: Locale): Pen {
  const currency = isCurrency(given.currency) ? given.currency : undefined;
  const amount = readMoney(given.money);
  const text = (key: Exclude<FieldKey, 'items'>) => strip(given[key], ['can', 'good', 'note', 'what', 'reason'].includes(key) ? LONGEST.text : LONGEST.line);
  const date = (key: Exclude<FieldKey, 'items'>) => readDay(given[key]);
  const pen: Pen = {
    v: (key) => (key === 'time' ? readTime(text(key), locale) : text(key)) || BLANK,
    has: (key) => text(key) !== '',
    day: (key) => { const read = date(key); return read ? inFull(read, locale) : BLANK; },
    dateline: () => { const read = date('date'); return `${text('place') || BLANK}, ${read ? inFull(read, locale) : BLANK}`; },
    money: () => (amount === null ? BLANK : inMoney(amount, currency, locale)),
    words: () => (amount !== null && currency ? `(${amountInWords(amount, currency, locale)})` : `(${BLANK})`),
    times: () => { const read = Number(text('times')); return Number.isInteger(read) && read >= 1 && read <= MOST_PAYMENTS ? read : null; },
    every: () => ((EVERY as readonly unknown[]).includes(given.every) ? (given.every as Every) : 'month'),
    interest: () => ((INTEREST as readonly unknown[]).includes(given.interest) ? (given.interest as Interest) : 'none'),
    schedule: () => {
      const [times, first] = [pen.times(), date('first')];
      if (times === null || first === null || amount === null) return null;
      const each = payments(amount, times);
      return { rows: paymentDays(first, pen.every(), times).map((day, i) => ({ day: inFull(day, locale), amount: inMoney(each[i]!, currency, locale) })), total: inMoney(amount, currency, locale) };
    },
    items: () => {
      const rows = (given.items ?? []).slice(0, MOST_ITEMS).filter((item) => strip(item.what, LONGEST.line)).map((item) => {
        const many = readMoney(item.many) ?? 1;
        const each = readMoney(item.each);
        return { what: strip(item.what, LONGEST.line), many: new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 2 }).format(many), each: each === null ? BLANK : inMoney(each, currency, locale), sum: each === null ? null : Math.round(many * each * 100) / 100 };
      });
      if (rows.length === 0) return null;
      const known = rows.every((row) => row.sum !== null);
      return { rows: rows.map(({ sum, ...row }) => ({ ...row, total: sum === null ? BLANK : inMoney(sum, currency, locale) })), total: known ? inMoney(rows.reduce((sum, row) => sum + row.sum!, 0), currency, locale) : BLANK };
    },
  };
  return pen;
}

/** `words`: the papers in the language of `locale`. Given, and not looked up, so that a telephone downloads one language and not two. */
export function writeLetter(kind: LetterKind, given: Given, locale: Locale, words: LettersContent): { sheet: Sheet; missing: FieldKey[] } {
  const pen = penFor(given, locale);
  const blank = (key: FieldKey): boolean => {
    if (key === 'items') return pen.items() === null;
    if (key === 'money') return readMoney(given.money) === null;
    if (key === 'times') return pen.times() === null;
    // These two have an answer of their own when nothing is said.
    if (key === 'every' || key === 'interest') return false;
    if (key === 'currency') return !isCurrency(given.currency);
    return !pen.has(key);
  };
  return { sheet: words.write[kind](pen), missing: FIELDS[kind].ask.filter((key) => !isOptional(kind, key) && blank(key)) };
}

/** Matches the marks of "**Ana**"; rejects a single "*". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5C*%5C* */
const MARKS = /\*\*/g;
/** The same paper as a message. What is there to be filled in by hand has no place in one. */
export function letterText({ title, stamp, dateline, to, body, table, after, close, signs }: Sheet): string {
  const names = signs.map(({ name, under }) => [name, ...under.filter((line) => !line.includes(BLANK))]).filter((lines, i) => lines.length > 1 || signs[i]!.under.length === 0 || i === 0);
  return [
    title.toUpperCase(), stamp, dateline, to.join('\n'), ...body,
    table ? [...table.rows.map((row) => row.filter(Boolean).join(' · ')), table.total].filter(Boolean).join('\n') : '',
    ...after, close, names.map((lines) => lines.join('\n')).join('\n\n'),
  ].filter(Boolean).join('\n\n').replace(MARKS, '');
}
