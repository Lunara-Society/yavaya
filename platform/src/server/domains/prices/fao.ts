import { z } from 'zod';
import type { FoodId, Unit } from './foods';
import type { Priced } from './price';

/**
 * The other countries: the prices that their ministries and institutes give, gathered by FAO (GIEWS FPMA) and open to
 * everybody under CC BY 4.0, which asks to say that they come from there (docs/roxi/PRICES.md). Always the average of the
 * month, so that every country says the same kind of thing.
 */
const API = 'https://fpma.fao.org/giews/v4/global/price_module/api/v1';
/** One country at a time: the list of the whole world takes a minute to come. */
export const seriesUrl = (iso3: string): string => `${API}/FpmaSerieDomestic/?format=json&iso3_country_code=${iso3}`;
export const pricesUrl = (id: string): string => `${API}/FpmaSeriePrice/${encodeURIComponent(id)}/?format=json&periodicity=monthly`;

export const COUNTRIES: Readonly<Record<string, string>> = { NIC: 'ni', GTM: 'gt', SLV: 'sv', HND: 'hn', CRI: 'cr', PAN: 'pa', MEX: 'mx' };
const FOOD: Readonly<Record<string, FoodId>> = {
  Rice: 'rice', 'Rice (first quality)': 'rice_first', 'Rice (second quality)': 'rice_second', 'Beans (red)': 'beans_red', 'Beans (black)': 'beans_black', 'Beans (red, seda)': 'beans_silk', 'Beans (poroto)': 'beans_poroto',
  Lentils: 'lentils', Maize: 'maize', 'Maize (white)': 'maize', 'Maize (yellow)': 'maize_yellow', 'Sorghum (Maicillo)': 'sorghum', Tortillas: 'tortillas', Bread: 'bread',
};
const UNIT: Readonly<Record<string, Unit>> = { Libra: 'lb', Kg: 'kg', '900 gms': 'g900', '500 gms': 'g500', 'Spanish quintal (46 kg)': 'quintal' };
/** Its money, in the way Yavaya writes it: Panama counts in dollars. */
const MONEY: Readonly<Record<string, string>> = { PAB: 'USD' };

const Series = z.array(z.object({ uuid: z.string().min(8), iso3_country_code: z.string(), market_name: z.string(), commodity_name: z.string(), price_type: z.string(), currency: z.string(), measure_unit_label: z.string(), source_name: z.string(), periodicity: z.array(z.object({ end_date: z.string() })) }));
export type Serie = { id: string } & Pick<Priced, 'country' | 'food' | 'kind' | 'place' | 'unit' | 'currency' | 'origin'>;

/** Those that are of here, that people buy, and that are still being kept. Nicaragua's shops come from its own file, which says more. */
export function seriesIn(answer: unknown, since: string): Serie[] {
  return Series.parse(Array.isArray(answer) ? answer : (answer as { results?: unknown } | null)?.results).flatMap((one): Serie[] => {
    const [country, food, unit] = [COUNTRIES[one.iso3_country_code], FOOD[one.commodity_name], UNIT[one.measure_unit_label]];
    const kind = one.price_type === 'RETAIL' ? 'shop' : one.price_type === 'WHOLESALE' ? 'wholesale' : null;
    if (!country || !food || !unit || !kind || (country === 'ni' && kind === 'shop')) return [];
    if (!one.periodicity.some(({ end_date }) => end_date.slice(0, 7) >= since)) return [];
    return [{ id: one.uuid, country, food, unit, kind, place: one.market_name === 'National Average' ? 'country' : one.market_name, currency: MONEY[one.currency] ?? one.currency, origin: one.source_name }];
  });
}

const Prices = z.object({ datapoints: z.array(z.object({ date: z.string(), price_value: z.number().nullable(), periodicity: z.string() })) });
export function pricesIn(answer: unknown, { id: _, ...serie }: Serie, since: string): Priced[] {
  return Prices.parse(answer).datapoints.flatMap(({ date, price_value, periodicity }): Priced[] => {
    const month = date.slice(0, 7);
    return periodicity === 'monthly' && month >= since && price_value !== null && price_value > 0 ? [{ ...serie, amount: Math.round(price_value * 100), month, source: 'fao' }] : [];
  });
}
