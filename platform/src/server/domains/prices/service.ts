import 'server-only';
import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';
import { FOOD_PRICE_RULES } from '@/config/business-rules';
import type { Database, Executor } from '@/server/db/client';
import { foodPrices, foodPriceSources } from '@/server/db/schema';
import { COUNTRIES, pricesIn, pricesUrl, seriesIn, seriesUrl, type Serie } from './fao';
import { FOOD_IDS, isFood, type FoodId } from './foods';
import { INIDE, INIDE_PAGE, linksIn, readBasket } from './inide';
import type { ListPrice } from './estimate';
import type { Known, Priced } from './price';

/**
 * What basic things cost, by the offices of each country (docs/roxi/PRICES.md). A job asks them once a day and keeps what
 * they say; whoever asks Roxi, the shopping list and the page of prices only ever read what is kept, so nobody waits for an
 * office that is slow, and nothing about who asks leaves Yavaya.
 */
export type Fetch = (url: string) => Promise<Buffer>;
const { refreshHours, forgetAfterDays, keepMonths, monthsBack, sameUnder, mistakeFrom, timeoutMs, runMaxMs, fileMaxBytes, openedMaxBytes } = FOOD_PRICE_RULES;
const HOUR = 3_600_000;
const BASKET = 'basket';

const monthOf = (date: Date): string => date.toISOString().slice(0, 7);
const back = (now: Date, months: number): string => monthOf(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1)));

const get: Fetch = async (url) => {
  const answer = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { 'user-agent': 'Yavaya (https://yavaya.lat)' }, cache: 'no-store' });
  if (!answer.ok) throw new Error(`${new URL(url).host} answered ${answer.status}`);
  const body = Buffer.from(await answer.arrayBuffer());
  if (body.length > fileMaxBytes) throw new Error(`${new URL(url).host} sent too much`);
  return body;
};

type Row = Omit<Priced, 'food'> & { food: string };
async function keep(database: Database, rows: readonly Row[], now: Date): Promise<number> {
  if (!rows.length) return 0;
  // The same thing twice in one file: the last one wins, or the database would refuse them all.
  const unique = [...new Map(rows.map((row) => [[row.country, row.food, row.kind, row.place, row.month].join('|'), row])).values()];
  await database.insert(foodPrices).values(unique.map((row) => ({ ...row, readAt: now }))).onConflictDoUpdate({
    target: [foodPrices.country, foodPrices.food, foodPrices.kind, foodPrices.place, foodPrices.month],
    set: { unit: sql`excluded.unit`, amount: sql`excluded.amount`, currency: sql`excluded.currency`, source: sql`excluded.source`, origin: sql`excluded.origin`, readAt: now },
  });
  return unique.length;
}

/** Nicaragua. The newest file is read again each time, in case they corrected it; the ones before, only once. */
async function readInide(database: Database, now: Date, ask: Fetch): Promise<number> {
  const known = new Set((await database.selectDistinct({ month: foodPrices.month }).from(foodPrices).where(eq(foodPrices.source, 'inide'))).map(({ month }) => month));
  const links = linksIn((await ask(INIDE_PAGE)).toString('utf8')).filter(({ month }) => month >= back(now, monthsBack) && month <= monthOf(now));
  if (!links.length) throw new Error('the page of INIDE offers no file that can be read');
  let kept = 0;
  let trouble: unknown = null;
  for (const [i, link] of links.entries()) {
    if (i > 0 && known.has(link.month)) continue;
    try {
      const { month, prices, basket } = readBasket(await ask(link.url), openedMaxBytes);
      // A file that says one month by outside and another by inside is not believed.
      if (month !== link.month) throw new Error(`${link.url} says ${month} inside`);
      kept += await keep(database, [...prices, { country: 'ni', food: BASKET, kind: 'shop', place: 'country', unit: 'each', amount: basket, currency: 'NIO', month, source: 'inide', origin: INIDE }], now);
    } catch (error) {
      trouble = error;
    }
  }
  if (!kept) throw trouble ?? new Error('nothing new');
  return kept;
}

/** A few at a time: it is a public service, and slow. */
const AT_ONCE = 3;
async function readFao(database: Database, now: Date, ask: Fetch): Promise<number> {
  let kept = 0;
  let trouble: unknown = null;
  const series: Serie[] = [];
  const json = async (url: string): Promise<unknown> => JSON.parse((await ask(url)).toString('utf8'));
  const each = async <T>(things: readonly T[], work: (one: T) => Promise<void>) => {
    for (let i = 0; i < things.length; i += AT_ONCE) await Promise.all(things.slice(i, i + AT_ONCE).map((one) => work(one).catch((error: unknown) => { trouble = error; })));
  };
  await each(Object.keys(COUNTRIES), async (iso3) => { series.push(...seriesIn(await json(seriesUrl(iso3)), back(now, 6))); });
  await each(series, async (one) => { kept += await keep(database, pricesIn(await json(pricesUrl(one.id)), one, back(now, monthsBack)), now); });
  if (!kept) throw trouble ?? new Error('FAO offers no series that can be read');
  return kept;
}

const SOURCES = { inide: readInide, fao: readFao } as const;
/** The daily job. A source that fails keeps what it had, which stops being told when it is too old. */
export async function refreshFoodPrices(database: Database, { now = new Date(), ask = get, within = runMaxMs }: { now?: Date; ask?: Fetch; within?: number } = {}): Promise<{ read: number; failed: string[]; skipped: boolean }> {
  const until = performance.now() + within;
  let late = false;
  /** Once the time is over nothing else is asked; what was already read stays. */
  const inTime: Fetch = async (url) => {
    if (performance.now() < until) return ask(url);
    late = true;
    throw new Error('it took too long: the rest, tomorrow');
  };
  const checked = await database.select().from(foodPriceSources);
  const due = (Object.keys(SOURCES) as Array<keyof typeof SOURCES>).filter((source) => { const last = checked.find((row) => row.source === source); return !last || now.getTime() - last.checkedAt.getTime() >= refreshHours * HOUR; });
  let read = 0;
  const failed: string[] = [];
  for (const source of due) {
    let [ok, note] = [true, ''];
    try { const kept = await SOURCES[source](database, now, inTime); read += kept; note = `${kept} price(s)${late ? ', cut short' : ''}`; } catch (error) { ok = false; note = (error instanceof Error ? error.message : String(error)).slice(0, 300); failed.push(`${source}: ${note}`); }
    await database.insert(foodPriceSources).values({ source, checkedAt: now, ok, note }).onConflictDoUpdate({ target: foodPriceSources.source, set: { checkedAt: now, ok, note } });
  }
  if (due.length) await database.delete(foodPrices).where(lt(foodPrices.month, back(now, keepMonths)));
  return { read, failed, skipped: due.length === 0 };
}

type Kept = typeof foodPrices.$inferSelect;
/** The end of the month that the price speaks of. */
const ended = (month: string): number => Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0);
const typo = (now: number, before: number): boolean => now > before * mistakeFrom || before > now * mistakeFrom;

function known(rows: readonly Kept[], now: Date): Omit<Known, 'food'> & { food: string } | null {
  const [first, ...older] = rows;
  if (!first || now.getTime() - ended(first.month) > forgetAfterDays * 24 * HOUR) return null;
  const same = older.filter((row) => row.unit === first.unit && row.currency === first.currency);
  if (same[0] && typo(first.amount, same[0].amount)) return known(older, now);
  const last = `${Number(first.month.slice(0, 4)) - 1}${first.month.slice(4)}`;
  const year = same.find(({ month }) => month === last);
  return {
    country: first.country, food: first.food, kind: first.kind as Priced['kind'], place: first.place, unit: first.unit as Priced['unit'], amount: first.amount, currency: first.currency, month: first.month, source: first.source as Priced['source'], origin: first.origin,
    ...(same[0] ? { before: { month: same[0].month, amount: same[0].amount } } : {}), ...(year ? { yearAgo: { month: year.month, amount: year.amount } } : {}),
  };
}
async function lately(executor: Executor, country: string, now: Date): Promise<Map<string, Kept[]>> {
  const rows = await executor.select().from(foodPrices).where(and(eq(foodPrices.country, country), gte(foodPrices.month, back(now, monthsBack + 4)))).orderBy(desc(foodPrices.month));
  const all = new Map<string, Kept[]>();
  for (const row of rows) { const key = [row.food, row.kind, row.place].join('|'); all.set(key, [...(all.get(key) ?? []), row]); }
  return all;
}

export type CountryPrices = { prices: Known[]; basket: Pick<Known, 'amount' | 'currency' | 'month' | 'before' | 'yearAgo' | 'origin'> | null };
/** What is known today of a country, each thing in its newest month. */
export async function pricesOf(executor: Executor, country: string, now: Date = new Date()): Promise<CountryPrices> {
  const found = [...(await lately(executor, country, now)).values()].flatMap((rows) => known(rows, now) ?? []);
  const prices = found.filter((one): one is Known => isFood(one.food)).sort((a, b) => FOOD_IDS.indexOf(a.food) - FOOD_IDS.indexOf(b.food) || a.place.localeCompare(b.place));
  return { prices, basket: found.find(({ food }) => food === BASKET) ?? null };
}
/** The countries of which something is known today, the one with most prices first. */
export async function countriesWithPrices(executor: Executor, now: Date = new Date()): Promise<string[]> {
  const since = monthOf(new Date(now.getTime() - forgetAfterDays * 24 * HOUR));
  const many = sql<number>`count(distinct ${foodPrices.food})::int`;
  return (await executor.select({ country: foodPrices.country, many }).from(foodPrices).where(gte(foodPrices.month, since)).groupBy(foodPrices.country).orderBy(desc(many), foodPrices.country)).map(({ country }) => country);
}
/** The months of each thing, the oldest first: the line that the page draws. */
export async function monthsOf(executor: Executor, country: string, now: Date = new Date()): Promise<Map<string, Array<{ month: string; amount: number }>>> {
  return new Map([...(await lately(executor, country, now))].map(([key, rows]) => [key, rows.map(({ month, amount }) => ({ month, amount })).reverse()]));
}
/** The month that most of these prices are of: one that came late does not make the others old. */
export const monthOfMost = (prices: ReadonlyArray<{ month: string }>): string => {
  const many = new Map<string, number>();
  for (const { month } of prices) many.set(month, (many.get(month) ?? 0) + 1);
  return [...many].sort(([a, x], [b, y]) => y - x || (a < b ? 1 : -1))[0]?.[0] ?? '';
};
export type ListPrices = { country: string; currency: string; month: string; prices: ListPrice[] };
/** What the shopping list needs of every country, small enough to go inside the page. */
export async function listPrices(executor: Executor, now: Date = new Date()): Promise<ListPrices[]> {
  const all = await Promise.all((await countriesWithPrices(executor, now)).map(async (country): Promise<ListPrices | null> => {
    const shop = (await pricesOf(executor, country, now)).prices.filter(({ kind }) => kind === 'shop');
    // Of the same thing in several cities, the cheapest: they are told that it is about that much.
    const first = shop.filter((one) => !shop.some((other) => other.food === one.food && (other.amount < one.amount || (other.amount === one.amount && other.place < one.place))));
    return first[0] ? { country, currency: first[0].currency, month: monthOfMost(first), prices: first.map(({ food, unit, amount }) => ({ food, unit, amount })) } : null;
  }));
  return all.filter((one) => one !== null);
}
/** It went up, it went down, or it is as it was. */
export const moved = (now: number, before: number): 'up' | 'down' | 'same' => (Math.abs(now - before) < before * sameUnder ? 'same' : now > before ? 'up' : 'down');
/** Of the things that a word may mean, those with a price: in the shop if there is, by the quintal if not. */
export function pricesFor(prices: readonly Known[], foods: readonly FoodId[]): Known[] {
  const all = foods.flatMap((food) => prices.filter((one) => one.food === food));
  const shop = all.filter(({ kind }) => kind === 'shop');
  return shop.length ? shop : all;
}
export type { Known, Priced } from './price';
