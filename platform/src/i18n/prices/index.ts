import type { Locale } from '@/i18n/config';
import type { FoodId, Unit } from '@/server/domains/prices/foods';
import { pricesEn } from './en';
import { pricesEs } from './es';

/** What is said of the official prices (docs/roxi/PRICES.md): in the conversation, on the shopping list and on their page. */
export type PriceWords = {
  /** With its article, and `true` when it is several: "los huevos están". */
  food: Record<FoodId, readonly [the: string, many?: true]>;
  unit: Record<Unit, string>;
  /** Cities whose name the source writes in English. */
  place: Record<string, string>;
  is: (the: string, many: boolean, amount: string, unit: string) => string;
  row: (name: string, amount: string, unit: string) => string;
  basket: (amount: string, of: string) => string;
  from: (month: string, origin: string, fao: boolean) => string;
  where: { country: string; cities: string; shop: (city: string) => string; wholesale: (city: string) => string };
  up: (month: string, amount: string) => string; down: (month: string, amount: string) => string; same: (month: string) => string; year: (amount: string) => string;
  ask: (the: string, many: boolean, country: string) => string; askBasket: (country: string) => string;
  none: (the: string, country: string) => string; noBasket: (country: string) => string;
  put: (name: string) => string;
  /** `of` and `official` go to the page as they are: it fills in what is between braces. */
  list: Record<'one' | 'page' | 'near' | 'country' | 'of' | 'official', string> & { about: (amount: string, month: string) => string; some: (counted: number, all: number) => string; };
  page: Record<'title' | 'lead' | 'description' | 'country' | 'basket' | 'month' | 'yearLine' | 'most' | 'least' | 'shop' | 'wholesale' | 'wholesaleLead' | 'sources' | 'inide' | 'fao' | 'care' | 'empty' | 'list' | 'ask', string> & { highest: (months: number) => string; lowest: (months: number) => string; then: (amount: string) => string };
} & Record<'basketWhat' | 'varies' | 'which' | 'all', string>;

const WORDS: Record<Locale, PriceWords> = { es: pricesEs, en: pricesEn };
export const priceWords = (locale: Locale): PriceWords => WORDS[locale];
/** "el arroz" → "Arroz": the name of a thing alone, on a list or a page. */
export const nameAlone = (the: string): string => { const name = the.replace(ARTICLE, ''); return name[0]!.toLocaleUpperCase('es') + name.slice(1); };
/** Matches the "los " of "los huevos"; rejects the "la" of "lavar". Tester: https://regex101.com/?flavor=javascript&regex=%5E(%3F%3Ael%7Cla%7Clos%7Clas%7Ca)%5Cs */
const ARTICLE = /^(?:el|la|los|las|a)\s/;
/** "noviembre", and with its year when it is not this one. */
export function monthName(month: string, locale: Locale, now: Date): string {
  const [year, number] = month.split('-').map(Number);
  const other = year !== now.getUTCFullYear();
  return new Intl.DateTimeFormat(locale === 'es' ? 'es' : 'en', { month: 'long', ...(other ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(new Date(Date.UTC(year!, number! - 1, 15)));
}
