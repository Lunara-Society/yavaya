import 'server-only';
import { guidesContent } from '@/i18n/guides';
import { monthName, nameAlone, priceWords } from '@/i18n/prices';
import type { Executor } from '@/server/db/client';
import { formatLocalPrice } from '@/ui/mercadito/format';
import type { FoodId } from '../../prices/foods';
import { moved, pricesFor, pricesOf, type Known } from '../../prices/service';
import { PAY_COUNTRIES } from '../guides/pay';
import { NOTHING, type Reply, type Who } from './reply';
import type { Say } from './talk';

/** What something basic costs, by the office of each country and never by guessing (docs/roxi/PRICES.md). */
export const PRICES_PAGE = '/a-cuanto-esta';
const PLACES_SHOWN = 5;

export async function answerFood(executor: Executor, say: Extract<Say, { do: 'food' }> & { country?: string }, { locale, now, place }: Who): Promise<Reply> {
  const words = priceWords(locale);
  const countries = guidesContent(locale).countries;
  const name = (food: FoodId) => words.food[food];
  if (!say.country) {
    const first = say.foods[0]?.[0];
    return { ...NOTHING, lines: [words.which], chips: PAY_COUNTRIES.map((country) => (first ? words.ask(name(first)[0], Boolean(name(first)[1]), countries[country]!) : words.askBasket(countries[country]!))), pick: true };
  }
  const { prices, basket } = await pricesOf(executor, say.country, now);
  const country = countries[say.country] ?? say.country;
  const links = [{ label: words.all, href: `${PRICES_PAGE}?pais=${say.country}`, strong: true as const }];
  const money = (one: Pick<Known, 'currency'>, amount: number) => formatLocalPrice(amount, one.currency, locale);
  const month = (value: string) => monthName(value, locale, now);
  const change = (one: Pick<Known, 'amount' | 'currency' | 'before' | 'yearAgo'>): string[] => {
    const { before, yearAgo } = one;
    const how = before ? moved(one.amount, before.amount) : null;
    return [before && how ? (how === 'same' ? words.same(month(before.month)) : words[how](month(before.month), money(one, before.amount))) : '', yearAgo && moved(one.amount, yearAgo.amount) !== 'same' ? words.year(money(one, yearAgo.amount)) : ''].filter(Boolean);
  };
  const from = (one: Known, where: string) => `${words.from(month(one.month), one.origin, one.source === 'fao')}, ${where}.`;
  const city = (one: Known) => words.place[one.place] ?? one.place;
  const where = (one: Known) => (one.place === 'country' ? words.where.country : words.where[one.kind](city(one)));

  if (say.basket) {
    if (!basket) return { ...NOTHING, lines: [words.noBasket(country)], links };
    return { ...NOTHING, lines: [words.basket(money(basket, basket.amount), locale === 'es' ? ` en ${country}` : ` in ${country}`), [...change(basket), `${words.from(month(basket.month), basket.origin, false)}.`].join(' '), words.basketWhat], links };
  }
  const found = say.foods.map((foods) => ({ foods, known: pricesFor(prices, foods) }));
  const known = found.flatMap((one) => one.known);
  const missing = found.filter((one) => !one.known.length).map(({ foods }) => words.none(name(foods[0]!)[0], country));
  if (!known.length) return { ...NOTHING, lines: missing, links };
  const chips = place === 'web' ? found.flatMap(({ known: [one] }) => (one && one.kind === 'shop' ? [words.put(nameAlone(name(one.food)[0]).toLocaleLowerCase('es'))] : [])).slice(0, 2) : [];
  const [only] = known;
  if (known.length === 1 && only) {
    const [the, many] = name(only.food);
    const line = words.is(the[0]!.toLocaleUpperCase('es') + the.slice(1), Boolean(many), money(only, only.amount), words.unit[only.unit]);
    return { ...NOTHING, lines: [`${line}.`, change(only).join(' '), ...missing].filter(Boolean), small: `${from(only, where(only))} ${words.varies}`, links, chips };
  }
  // The same thing in several cities, or several that people call by the same name.
  const cities = new Set(known.map(({ place: at }) => at)).size > 1;
  if (cities) known.sort((a, b) => a.amount - b.amount);
  const rows = known.slice(0, cities ? PLACES_SHOWN : known.length).map((one) => ({ label: `${nameAlone(name(one.food)[0])}${cities ? `, ${one.place === 'country' ? country : city(one)}` : ''}`, amount: `${money(one, one.amount)} ${words.unit[one.unit]}` }));
  return { ...NOTHING, lines: missing, rows, small: `${from(only!, cities ? words.where.cities : where(only!))} ${words.varies}`, links, chips };
}
