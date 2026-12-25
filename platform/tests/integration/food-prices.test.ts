import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { FOOD_PRICE_RULES } from '@/config/business-rules';
import { db } from '@/server/db/client';
import { foodPrices, foodPriceSources } from '@/server/db/schema';
import { countriesWithPrices, listPrices, monthsOf, pricesOf, refreshFoodPrices, type Fetch } from '@/server/domains/prices/service';
import { reply } from '@/server/domains/roxi/writing/reply';
import { talk } from '@/server/domains/roxi/writing/talk';
import { BASKET, basketFile, type Line } from '../support/basket-file';

const NOW = new Date('2026-12-25T12:00:00Z');
const HOUR = 3_600_000;
/** The serial number of the first day of a month, as Excel writes it. */
const serial = (month: string): number => (Date.parse(`${month}-01T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000;
const link = (month: string, name: string) => `<a href="/docs/CanastaB/canastab/CB${month.slice(0, 4)}/CB${name}${month.slice(0, 4)}.xlsx">x</a>`;
const cheaper = (times: number): Line[] => BASKET.map(([name, unit, price, whole]) => [name, unit, Math.round(price * times * 100) / 100, ...(whole ? [whole * times] : [])] as unknown as Line);

/** The two offices, made here: what each address answers, and which ones were asked. */
function offices(over: Record<string, () => Buffer> = {}): Fetch & { asked: string[] } {
  const serie = (uuid: string, more: object) => ({ uuid, market_name: 'San Salvador', price_type: 'RETAIL', currency: 'USD', measure_unit_label: 'Libra', source_name: 'MAG', periodicity: [{ end_date: '2026-11-27' }], ...more });
  const points = (...all: Array<[string, number]>) => Buffer.from(JSON.stringify({ datapoints: all.map(([date, price_value]) => ({ date: `${date}-01`, price_value, periodicity: 'monthly' })) }));
  const answers: Record<string, () => Buffer> = {
    '/Home/canasta': () => Buffer.from(link('2026-10', 'Oct') + link('2026-11', 'Nov') + link('2025-11', 'Nov') + link('2020-01', 'Ene')),
    'CB2026/CBNov2026': () => basketFile(BASKET, serial('2026-11')), 'CB2026/CBOct2026': () => basketFile(cheaper(0.9), serial('2026-10')), 'CB2025/CBNov2025': () => basketFile(cheaper(0.8), serial('2025-11')),
    'iso3_country_code=SLV': () => Buffer.from(JSON.stringify({ results: [serie('beans-sv-1', { iso3_country_code: 'SLV', commodity_name: 'Beans (red)' }), serie('rice-sv-01', { iso3_country_code: 'SLV', commodity_name: 'Rice' })] })),
    'iso3_country_code': () => Buffer.from('{"results":[]}'), 'beans-sv-1': () => points(['2026-11', 0.94], ['2026-10', 0.95], ['2025-11', 1.06]), 'rice-sv-01': () => points(['2026-11', 55], ['2026-10', 0.45]),
    ...over,
  };
  const asked: string[] = [];
  return Object.assign(async (url: string) => { asked.push(url); const found = Object.keys(answers).filter((part) => url.includes(part)).sort((a, b) => b.length - a.length)[0]; if (!found) throw new Error(`nobody at ${url}`); return answers[found]!(); }, { asked });
}
const say = async (text: string | string[], country?: string) => { const turns = [text].flat(); return reply(db(), talk(turns, { locale: 'es', today: NOW, place: 'web', ...(country ? { country } : {}) }), { locale: 'es', place: 'web', now: NOW, timeZone: 'America/Managua', list: { things: [], often: {} } }); };

const empty = async () => { await db().delete(foodPrices); await db().delete(foodPriceSources); };
beforeEach(empty);
afterAll(empty);

describe('the daily reading of the official prices', () => {
  it('keeps the months of each source, and asks once a day', async () => {
    const ask = offices();
    expect(await refreshFoodPrices(db(), { now: NOW, ask })).toMatchObject({ failed: [], skipped: false });
    expect(ask.asked.some((url) => url.includes('CB2020'))).toBe(false);
    const { prices, basket } = await pricesOf(db(), 'ni', NOW);
    expect(prices[0]).toMatchObject({ food: 'rice', amount: 2213, month: '2026-11', before: { month: '2026-10', amount: 1992 }, yearAgo: { month: '2025-11', amount: 1770 }, origin: 'INIDE' });
    expect(basket).toMatchObject({ amount: 2_185_595, month: '2026-11' });
    expect((await monthsOf(db(), 'ni', NOW)).get('rice|shop|country')!.map(({ month }) => month)).toEqual(['2025-11', '2026-10', '2026-11']);
    const again = offices();
    expect(await refreshFoodPrices(db(), { now: new Date(NOW.getTime() + HOUR), ask: again })).toEqual({ read: 0, failed: [], skipped: true });
    expect(again.asked).toEqual([]);
    // The next day only the newest file is opened again: they may have corrected it.
    const tomorrow = offices({ 'CB2026/CBNov2026': () => basketFile(cheaper(1.1), serial('2026-11')) });
    await refreshFoodPrices(db(), { now: new Date(NOW.getTime() + FOOD_PRICE_RULES.refreshHours * HOUR), ask: tomorrow });
    expect(tomorrow.asked.filter((url) => url.endsWith('.xlsx'))).toHaveLength(1);
    expect((await pricesOf(db(), 'ni', NOW)).prices[0]!.amount).toBe(2434);
  });
  it('goes on with what it has when an office does not answer, and does not ask it again at once', async () => {
    await refreshFoodPrices(db(), { now: NOW, ask: offices() });
    const later = new Date(NOW.getTime() + 24 * HOUR);
    const down = offices({ '/Home/canasta': () => { throw new Error('closed'); } });
    expect((await refreshFoodPrices(db(), { now: later, ask: down })).failed).toEqual(['inide: closed']);
    expect((await pricesOf(db(), 'ni', later)).prices.length).toBeGreaterThan(10);
    expect((await refreshFoodPrices(db(), { now: later, ask: offices() })).skipped).toBe(true);
  });
  it('stops asking when it has taken too long, and keeps what it had already read', async () => {
    const quick = offices();
    // The second file of the first office takes all the time that there was.
    const slow = async (url: string) => { if (url.includes('CB2026/CBOct2026')) await new Promise((done) => setTimeout(done, 1_600)); return quick(url); };
    const { read, failed } = await refreshFoodPrices(db(), { now: NOW, ask: slow, within: 1_500 });
    expect(read).toBeGreaterThan(10);
    expect(failed).toEqual(['fao: it took too long: the rest, tomorrow']);
    expect(quick.asked.some((url) => url.includes('CB2025') || url.includes('iso3_country_code'))).toBe(false);
    expect((await pricesOf(db(), 'ni', NOW)).prices[0]).toMatchObject({ month: '2026-11', amount: 2213 });
    expect(await db().select({ source: foodPriceSources.source, ok: foodPriceSources.ok, note: foodPriceSources.note }).from(foodPriceSources)).toEqual(expect.arrayContaining([
      { source: 'inide', ok: true, note: expect.stringMatching(/, cut short$/) }, { source: 'fao', ok: false, note: 'it took too long: the rest, tomorrow' },
    ]));
  });
  it('does not believe a file that says another month by inside', async () => {
    await refreshFoodPrices(db(), { now: NOW, ask: offices({ 'CB2026/CBNov2026': () => basketFile(BASKET, serial('2026-09')) }) });
    expect((await pricesOf(db(), 'ni', NOW)).prices[0]!.month).toBe('2026-10');
  });
  it('leaves out a price that somebody typed wrong, and one that is too old', async () => {
    await refreshFoodPrices(db(), { now: NOW, ask: offices() });
    // US$55 for a pound of rice is US$0.55: until somebody looks, the month before is the last one that is known.
    expect((await pricesOf(db(), 'sv', NOW)).prices.find(({ food }) => food === 'rice')).toMatchObject({ amount: 45, month: '2026-10' });
    const muchLater = new Date('2027-06-01T12:00:00Z');
    expect(await pricesOf(db(), 'ni', muchLater)).toEqual({ prices: [], basket: null });
    expect(await countriesWithPrices(db(), muchLater)).toEqual([]);
  });
});

describe('what she says of them', () => {
  beforeEach(async () => { await refreshFoodPrices(db(), { now: NOW, ask: offices() }); });
  it('says the price, how it moved, and where it comes from', async () => {
    const said = await say('¿a cuánto está el arroz?', 'ni');
    expect(said.lines).toEqual(['El arroz está a C$22.13 la libra.', 'Subió. En octubre: C$19.92. Hace un año: C$17.70.']);
    expect(said.small).toContain('según INIDE'); expect(said.links[0]!.href).toBe('/a-cuanto-esta?pais=ni'); expect(said.chips).toEqual(['Apunta arroz']);
    expect((await say('precio de los frijoles', 'sv')).small).toContain('reunido por la FAO');
  });
  it('asks for the country when nobody said it, with buttons that already say everything', async () => {
    const asked = await say('a cuánto está el arroz');
    expect(asked.chips).toHaveLength(7);
    expect((await say(['a cuánto está el arroz', asked.chips[0]!])).lines[0]).toContain('C$22.13');
  });
  it('says that it does not know instead of making it up', async () => {
    expect((await say('cuánto cuesta el pan', 'hn')).lines).toEqual(['No tengo un precio oficial y reciente para el pan en Honduras, y no te lo voy a inventar.']);
    expect((await say('cuánto cuesta la canasta básica', 'gt')).lines[0]).toContain('No tengo el precio oficial');
  });
  it('tells what the list will cost, and of how many things it speaks', async () => {
    const said = await say('apunta 2 libras de arroz, queso y pilas', 'ni');
    expect(said.lines.join(' ')).toContain('Con los precios oficiales de noviembre, lo que te falta cuesta unos C$158. Es la cuenta de 2 de 3 cosas');
    expect(said.small).toContain('conté una libra');
    expect((await say('apunta 2 libras de arroz y queso')).lines.join(' ')).not.toContain('precios oficiales');
  });
  it('gives the list what it needs of every country', async () => {
    const all = await listPrices(db(), NOW);
    expect(all.map(({ country }) => country)).toEqual(['ni', 'sv']);
    expect(all[1]).toMatchObject({ currency: 'USD', month: '2026-11', prices: expect.arrayContaining([{ food: 'beans_red', unit: 'lb', amount: 94 }]) });
  });
});
