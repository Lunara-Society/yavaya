import { describe, expect, it } from 'vitest';
import { LOCALES } from '@/i18n/config';
import { nameAlone, priceWords } from '@/i18n/prices';
import { estimate, priceOf, type ListPrice } from '@/server/domains/prices/estimate';
import { pricesIn, seriesIn } from '@/server/domains/prices/fao';
import { foodAsked, FOOD_IDS, foodsIn, timesIn, UNITS } from '@/server/domains/prices/foods';
import { linksIn, readBasket } from '@/server/domains/prices/inide';
import { readSheet } from '@/server/domains/prices/sheet';
import { plain } from '@/server/domains/roxi/guides/listen';
import { talk } from '@/server/domains/roxi/writing/talk';
import { BASKET, basketFile, zip, type Line } from '../support/basket-file';

const MOST = 1_000_000;
describe('the file of the basic basket', () => {
  it('reads the names, the units and the prices, and the month from inside', () => {
    const { month, prices, basket } = readBasket(basketFile(BASKET), MOST);
    expect([month, basket, prices.length]).toEqual(['2026-11', 2_185_595, 20]);
    expect(prices.find(({ food }) => food === 'milk')).toMatchObject({ unit: 'l', amount: 4292, currency: 'NIO', country: 'ni', kind: 'shop' });
    expect(prices.find(({ food }) => food === 'gas')).toMatchObject({ unit: 'cylinder', amount: 43_600 });
  });
  it('does not read a thing whose unit changed, nor a file that it does not understand', () => {
    const changed = BASKET.map((line): Line => (line[0] === 'Queso seco' ? ['Queso seco', 'Kilo', 251] : line));
    expect(readBasket(basketFile(changed), MOST).prices.some(({ food }) => food === 'cheese')).toBe(false);
    expect(() => readBasket(basketFile(BASKET.slice(0, 4)), MOST)).toThrow('understood');
    expect(() => readBasket(basketFile(BASKET, 3), MOST)).toThrow('no month');
    expect(() => readSheet(Buffer.from('<html>no está</html>'.repeat(5)), MOST)).toThrow('not a zip');
  });
  it('never opens more than it was told', () => {
    expect(() => readSheet(zip({ 'xl/worksheets/sheet1.xml': 'a'.repeat(200_000) }), 1000)).toThrow();
  });
  it('finds the files of the page, the newest first, however they wrote their names', () => {
    const page = ['/docs/CanastaB/canastab/CB2026/CBene2026.xlsx', '/docs/CanastaB/canastab/CB2026/CBMar26.xlsx', '/docs/CanastaB/CB2023/CBMarzo2023.xlsx', '/docs/CanastaB/CB2023/CB_Jun2023.xlsx', '/docs/CanastaB/canastab/CB2025/CBEne2025.xls', '/docs/otra/cosa.xlsx'].map((path) => `<a href="${path}">x</a>`).join('');
    expect(linksIn(page).map(({ month }) => month)).toEqual(['2026-03', '2026-01', '2023-06', '2023-03']);
    expect(linksIn(page)[0]!.url).toBe('https://www.inide.gob.ni/docs/CanastaB/canastab/CB2026/CBMar26.xlsx');
  });
});

describe('the prices that FAO gathers', () => {
  const serie = (more: Record<string, unknown>) => ({ uuid: '12345678-a', iso3_country_code: 'SLV', market_name: 'San Salvador', commodity_name: 'Beans (red)', price_type: 'RETAIL', currency: 'USD', measure_unit_label: 'Libra', source_name: 'MAG', periodicity: [{ end_date: '2026-11-27' }], ...more });
  it('keeps those of here that people buy, in a unit that is known, and still alive', () => {
    const answer = { results: [serie({}), serie({ iso3_country_code: 'BRA' }), serie({ commodity_name: 'Fuel' }), serie({ measure_unit_label: 'tonne' }), serie({ periodicity: [{ end_date: '2015-01-01' }] }), serie({ iso3_country_code: 'NIC' }), serie({ iso3_country_code: 'PAN', currency: 'PAB', market_name: 'National Average' })] };
    expect(seriesIn(answer, '2026-06').map(({ country, place, currency }) => [country, place, currency])).toEqual([['sv', 'San Salvador', 'USD'], ['pa', 'country', 'USD']]);
  });
  it('reads only the averages of a month', () => {
    const [one] = seriesIn([serie({})], '2026-06');
    const points = [{ date: '2026-11-27', price_value: 1, periodicity: 'weekly' }, { date: '2026-11-01', price_value: 0.94, periodicity: 'monthly' }, { date: '2026-10-01', price_value: null, periodicity: 'monthly' }, { date: '2020-10-01', price_value: 1, periodicity: 'monthly' }];
    expect(pricesIn({ datapoints: points }, one!, '2025-10')).toEqual([{ country: 'sv', food: 'beans_red', kind: 'shop', place: 'San Salvador', unit: 'lb', currency: 'USD', origin: 'MAG', source: 'fao', month: '2026-11', amount: 94 }]);
  });
});

describe('when they ask how much something is', () => {
  const asked = (text: string) => { const said = talk([text], { locale: 'es', today: new Date('2026-12-25'), place: 'web', country: 'ni' }); return said.do === 'food' ? (said.basket ? 'basket' : said.foods.map(([first]) => first).join('+')) : null; };
  it('hears it in the ways people say it', () => {
    expect(['a cuanto esta el arroz', '¿A cómo amaneció el tomate?', 'precio de los frijoles', 'cuánto cuesta la libra de queso', 'subió el azúcar?', 'a cuanto anda la cebolla en Managua', 'precio de la papa', 'precio del tanque de gas', 'qué está más barato, el pollo o el pescado', 'cuánto vale la canasta básica'].map(asked))
      .toEqual(['rice', 'tomato', 'beans_red', 'cheese', 'sugar', 'onion', 'potato', 'gas', 'chicken+fish', 'basket']);
  });
  it('and leaves what is about something else to what is for it', () => {
    for (const text of ['a cuánto vendo la libra de queso si me costó 80', 'me subió el azúcar', 'cuánto cuesta una camisa naranja', 'regalo para mi papá cuánto cuesta', 'cuánto cuesta una lavadora usada', 'cuánto cuesta la gasolina', 'compré arroz a 22', 'vendo queso a 100 la libra', 'cómo hago arroz con pollo', 'cuánto cuesta el aceite de moto', 'precio de la leche de fórmula']) expect([text, asked(text)]).toEqual([text, null]);
  });
  it('goes on with "¿y la leche?" and with another country', () => {
    const about = { locale: 'es' as const, today: new Date('2026-12-25'), place: 'web' as const, country: 'ni' };
    expect(talk(['a cuanto esta el arroz', '¿y la leche?'], about)).toMatchObject({ do: 'food', foods: [['milk']], country: 'ni' });
    expect(talk(['a cuanto esta el arroz', 'y en Costa Rica'], about)).toMatchObject({ do: 'food', country: 'cr' });
  });
  it('knows a thing by all its names, and "jabón de baño" is not "jabón"', () => {
    const found = (text: string) => foodsIn(text.split(' ').map((word) => plain(word))).map(({ foods }) => foods[0]);
    expect([found('jabón de baño'), found('jabón'), found('pasta de dientes'), found('chile dulce y jitomate'), found('mi papá')]).toEqual([['bath_soap'], ['laundry_soap'], ['toothpaste'], ['pepper', 'tomato'], []]);
  });
});

describe('what the shopping list will cost', () => {
  const prices: ListPrice[] = [{ food: 'rice', unit: 'lb', amount: 2213 }, { food: 'cheese', unit: 'lb', amount: 11_403 }, { food: 'eggs', unit: 'dozen', amount: 8927 }, { food: 'oil', unit: 'l', amount: 6577 }, { food: 'laundry_soap', unit: 'each', amount: 2892 }, { food: 'onion', unit: 'lb', amount: 5428 }];
  it('counts what they said, in the unit in which it has a price', () => {
    const times = (what: string, unit: (typeof UNITS)[number]) => { const found = timesIn(what, unit); return found && Math.round(found.times * 100) / 100; };
    expect([times('2 libras de arroz', 'lb'), times('media libra de queso', 'lb'), times('libra y media de queso', 'lb'), times('un kilo de arroz', 'lb'), times('arroz', 'lb'), times('una cajilla de huevos', 'dozen'), times('6 huevos', 'dozen'), times('un galón de aceite', 'l'), times('3 jabones', 'each'), times('un quintal de arroz', 'lb')]).toEqual([2, 0.5, 1.5, 2.2, 1, 2.5, 0.5, 3.79, 3, 100]);
    expect([times('una bolsa de arroz', 'lb'), times('3 cebollas', 'lb')]).toEqual([null, null]);
  });
  it('does not take one thing for another', () => {
    expect([priceOf('Aceite de oliva', prices), priceOf('Queso crema', prices), priceOf('Arroz y queso', prices), priceOf('Pilas', prices)]).toEqual([null, null, null, null]);
    expect(priceOf('2 libras de cebolla blanca', prices)).toMatchObject({ times: 2, said: true });
  });
  it('uses their price when they wrote one, and says of how many things it speaks', () => {
    const things = [{ what: '2 libras de arroz' }, { what: 'Queso', price: 100 }, { what: 'Jabón' }, { what: 'Pilas' }, { what: 'Aceite', done: true as const }];
    expect(estimate(things, prices)).toEqual({ total: 4426 + 10_000 + 2892, counted: 3, all: 4, guessed: true, official: 2 });
    expect(estimate([{ what: 'Pilas' }, { what: 'Queso', price: 100 }], prices)).toBeNull();
  });
});

describe('the words for the prices', () => {
  it('name each thing and each unit, in both languages', () => {
    for (const locale of LOCALES) {
      const words = priceWords(locale);
      for (const food of FOOD_IDS) expect(nameAlone(words.food[food][0]).length).toBeGreaterThan(1);
      for (const unit of UNITS) expect(words.unit[unit]).toBeTruthy();
      expect(words.list.of).toContain('{counted}'); expect(words.list.of).toContain('{all}'); expect(words.list.official).toContain('{month}');
    }
    expect(nameAlone('los huevos')).toBe('Huevos');
  });
});
