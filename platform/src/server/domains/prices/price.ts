import type { FoodId, Unit } from './foods';

/** One official price: one thing, in one place, in one month. */
export type Priced = {
  country: string;
  food: FoodId;
  /** What people pay in a shop or a market, or by the quintal in the one where shops buy. */
  kind: 'shop' | 'wholesale';
  /** 'country' for the average of all of it; otherwise the name of the city, as the source writes it. */
  place: string;
  unit: Unit;
  /** In cents of its money. */
  amount: number;
  currency: string;
  /** '2026-11' */
  month: string;
  source: 'inide' | 'fao';
  /** The office that asked for the prices. */
  origin: string;
};
/** With how it was before, when it is known. */
export type Known = Priced & { before?: { month: string; amount: number }; yearAgo?: { month: string; amount: number } };
