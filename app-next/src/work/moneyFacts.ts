/** Prices and what is left of them: the sums behind "¿A cuánto lo vendo?" and the harvest notebook. */
export type Costing = { materials: number; hours: number; hourly: number; other: number; units: number; gain: number; rival: number };
export const COSTING: Costing = { materials: 0, hours: 1, hourly: 0, other: 0, units: 1, gain: 30, rival: 0 };
export type Priced = { materials: number; work: number; other: number; cost: number; gain: number; price: number };

/** The price of one, and what it is made of. `gain` is how much is added over what it costs, in percent. */
export function priceOne(c: Costing): Priced {
  const units = Math.max(1, c.units);
  const [materials, work, other] = [c.materials / units, (c.hours * c.hourly) / units, c.other / units];
  const cost = materials + work + other;
  const gain = (cost * c.gain) / 100;
  return { materials, work, other, cost, gain, price: cost + gain };
}

/** Up to a price that can be said aloud: 47.3 is 50, 1,238 is 1,250. */
export function round(price: number): number {
  if (price <= 0) return 0;
  const step = price < 20 ? 1 : price < 100 ? 5 : price < 500 ? 10 : price < 2000 ? 50 : 100;
  return Math.ceil(price / step - 1e-9) * step;
}

export type Entry = { id: string; kind: 'spent' | 'sold'; what: string; amount: number; quintals: number; day: string };
export type Crop = { id: string; name: string; manzanas: number; entries: Entry[] };
export type Balance = { spent: number; sold: number; left: number; quintals: number; costPerQuintal: number | null; quintalsPerManzana: number | null; toCover: number };

/** How a crop stands: what went in, what came out, and what each quintal has cost so far. */
export function balance(crop: Crop): Balance {
  const sum = (kind: Entry['kind'], of: 'amount' | 'quintals') => crop.entries.filter((entry) => entry.kind === kind).reduce((total, entry) => total + entry[of], 0);
  const [spent, sold, quintals] = [sum('spent', 'amount'), sum('sold', 'amount'), sum('sold', 'quintals')];
  return {
    spent, sold, quintals, left: sold - spent,
    costPerQuintal: quintals > 0 ? spent / quintals : null,
    quintalsPerManzana: quintals > 0 && crop.manzanas > 0 ? quintals / crop.manzanas : null,
    toCover: Math.max(0, spent - sold),
  };
}

/** Reads an amount as people type it: "1,500", "1.500,50", "C$ 300". Zero when there is none. */
export function amountOf(text: string): number {
  // Everything but digits and separators goes; the last separator is the decimal one only when one or two digits follow it.
  const kept = [...text].filter((char) => '0123456789.,'.includes(char)).join('');
  const last = Math.max(kept.lastIndexOf('.'), kept.lastIndexOf(','));
  const decimals = last >= 0 ? kept.length - last - 1 : 0;
  const digits = (part: string) => [...part].filter((char) => '0123456789'.includes(char)).join('');
  const value = decimals === 1 || decimals === 2 ? Number(`${digits(kept.slice(0, last)) || '0'}.${kept.slice(last + 1)}`) : Number(digits(kept) || '0');
  return Number.isFinite(value) ? value : 0;
}

export const money = (value: number, currency: string): string => `${SIGN[currency] ?? `${currency} `}${Math.round(value).toLocaleString('es-NI')}`;
const SIGN: Record<string, string> = { NIO: 'C$ ', GTQ: 'Q ', HNL: 'L ', CRC: '₡', USD: '$ ', PAB: 'B/. ', BZD: 'BZ$ ', MXN: '$ ', EUR: '€ ' };
/** The sign alone, as whoever sells writes it: "C$", not "NIO". Dollars say whose they are, because other countries write the same sign. */
export const signOf = (currency: string): string => (currency === 'USD' ? 'US$' : (SIGN[currency] ?? currency).trim());
