import type { BatchUnit } from '@/config/batch';
import type { BatchWords } from '@/i18n/batch';
import { put } from '@/i18n/greeting';
import { amountOf, needsOf, reachOf, type Amount, type Batch, type Part } from './sum';

/** How the sum is said, the same on the page, in WhatsApp and by Roxi (docs/BATCH.md). */
export type SaidBatch = {
  reach: string; first: string; unknown: string;
  /** What to buy for the number that they want, by name; empty when there is enough. `enough` says it. */
  want: string; buy: readonly string[]; enough: string;
};
const both = (names: readonly string[], locale: string): string => new Intl.ListFormat(locale, { type: 'conjunction' }).format(names);
/** A quarter, a half and three quarters are said with their sign, as they are written on a bag. */
const PART: Readonly<Record<number, string>> = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
export function sayNumber(value: number, locale: string): string {
  const [whole, rest] = [Math.floor(value), value % 1];
  const sign = PART[rest];
  return sign ? `${whole ? new Intl.NumberFormat(locale).format(whole) : ''}${sign}` : new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}
/** "15 libras de masa", "24 hojas". */
export function sayAmount({ value, unit }: Amount, name: string, words: BatchWords, locale: string): string {
  const measure = unit === 'one' ? '' : words.units[unit][value > 1 ? 1 : 0];
  return measure ? (name ? put(words.of, { n: sayNumber(value, locale), unit: measure, name }) : `${sayNumber(value, locale)} ${measure}`) : `${sayNumber(value, locale)} ${name || words.pieces}`;
}
const unitFor = ({ use, have }: Part): BatchUnit => (have ?? use).unit;

export function sayBatch(batch: Batch, words: BatchWords, locale: string): SaidBatch {
  const reach = reachOf(batch);
  const what = batch.what ? ` ${batch.what.toLocaleLowerCase(locale)}` : '';
  const lower = ({ name }: Part) => name.toLocaleLowerCase(locale);
  const named = (parts: readonly Part[]) => parts.filter(({ name }) => name).map(lower);
  const needs = batch.want ? needsOf(batch, batch.want) : [];
  const buy = needs.filter(({ missing, needed }) => missing > needed * 1e-6).map(({ part, missing }) => sayAmount(amountOf(missing, unitFor(part), true), lower(part), words, locale));
  const many = new Intl.NumberFormat(locale);
  return {
    reach: !reach ? '' : reach.many > 1 ? put(words.reach, { n: many.format(reach.many), what }) : reach.many ? words.reachOne : words.none,
    // With one thing alone there is nothing to run out before.
    first: reach && reach.each.length > 1 && named(reach.first).length ? put(reach.first.length === 1 ? words.first : words.firsts, { names: both(named(reach.first), locale) }) : '',
    unknown: reach && named(reach.unknown).length ? put(words.unknown, { names: both(named(reach.unknown), locale) }) : '',
    want: batch.want && buy.length ? put(reach ? words.want : words.needs, { n: many.format(batch.want), what }) : '',
    buy,
    enough: batch.want && !buy.length ? put(words.enough, { n: many.format(batch.want), what }) : '',
  };
}
export const asMessage = ({ reach, first, want, buy, enough }: SaidBatch): string =>
  [reach ? `*${reach}*` : '', first, want ? `*${want}*` : '', ...buy.map((one) => `• ${one}`), enough].filter(Boolean).join('\n');
