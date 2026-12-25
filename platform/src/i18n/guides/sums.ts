import type { Locale } from '@/i18n/config';
import type { Ending, PayKey, PayNote } from '@/server/domains/roxi/guides/pay';
import type { SumKind } from '@/server/domains/roxi/guides/sum-kinds';
import { sumWordsEn } from './sums.en';
import { sumWordsEs } from './sums.es';

/** What the calculators say. Small on purpose: it is all of the words that go to the browser. */
export type SumWords = {
  ui: Record<'estimate' | 'calculate' | 'error' | 'country' | 'chooseCountry' | 'free' | 'total' | 'between' | 'and' | 'office' | 'noPhone' | 'official' | 'copy' | 'copied' | 'share' | 'private' | 'waiting' | 'optional', string> & { call: (phone: string) => string; before: (date: string) => string };
  countries: Record<string, string>;
  pay: Record<PayKey, string>;
  payNotes: Record<PayNote, string>;
  bars: Record<'get' | 'back' | 'cost' | 'price' | 'have' | 'goal' | 'first' | 'second', string>;
  endings: Record<Ending, string>;
  every: Record<'day' | 'week' | 'fortnight' | 'month', string>;
  sums: Record<SumKind, { title: string; line: string }>;
  fields: Record<
    | 'monthly' | 'start' | 'end' | 'ending' | 'vacation' | 'target' | 'have' | 'by' | 'every' | 'get' | 'pay' | 'times' | 'payEvery' | 'materials' | 'hours' | 'hourly' | 'other' | 'units' | 'gain'
    | 'total' | 'people' | 'tip' | 'price1' | 'amount1' | 'price2' | 'amount2' | 'watts' | 'hoursDay' | 'rate' | 'days' | 'to',
    string
  >;
  answers: {
    saving: (each: string, every: string, by: string) => string;
    left: (left: string, times: number) => string;
    loan: (extra: string) => string;
    loanTotal: (total: string, extra: string) => string;
    loanRate: (monthly: string, yearly: string) => string;
    price: (price: string) => string;
    priceWhy: (cost: string, gain: string) => string;
    split: (each: string) => string;
    splitWhy: (total: string, over: string) => string;
    splitNoTip: (total: string, over: string) => string;
    cheaper: Record<'first' | 'second' | 'same', string>;
    cheaperWhy: (percent: string) => string;
    power: (cost: string) => string;
    powerWhy: (kwh: string) => string;
    days: (n: number) => string;
  };
};

const WORDS: Record<Locale, SumWords> = { es: sumWordsEs, en: sumWordsEn };
export const sumWords = (locale: Locale): SumWords => WORDS[locale] ?? sumWordsEs;
