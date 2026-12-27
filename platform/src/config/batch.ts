/**
 * "¿Para cuántos me alcanza?" (docs/BATCH.md): how many come out of what there is, what runs out first and what is missing to make more.
 * The pound, the ounce, the arroba and the quintal are the ones of the markets here (25 and 100 pounds). A cup is 240 ml, a tablespoon 15
 * and a teaspoon 5, as food labels count them: a cup of a kitchen may hold a little more or less.
 */
export const BATCH_UNITS = {
  lb: { of: 'weight', by: 453.59237 }, oz: { of: 'weight', by: 28.349523125 }, kg: { of: 'weight', by: 1_000 }, g: { of: 'weight', by: 1 }, arroba: { of: 'weight', by: 11_339.80925 }, qq: { of: 'weight', by: 45_359.237 },
  l: { of: 'liquid', by: 1_000 }, ml: { of: 'liquid', by: 1 }, cup: { of: 'liquid', by: 240 }, tbsp: { of: 'liquid', by: 15 }, tsp: { of: 'liquid', by: 5 }, gal: { of: 'liquid', by: 3_785.411784 },
  one: { of: 'count', by: 1 }, dozen: { of: 'count', by: 12 },
} as const satisfies Record<string, { of: 'weight' | 'liquid' | 'count'; by: number }>;
export type BatchUnit = keyof typeof BATCH_UNITS;
export const isBatchUnit = (value: unknown): value is BatchUnit => typeof value === 'string' && Object.hasOwn(BATCH_UNITS, value);

export const BATCH_RULES = {
  /** Different things that it takes, letters in the name of each one, and the biggest number that is taken. */
  parts: 15, name: 30, most: 100_000,
  /** What is bought is said up to the next quarter of a pound, a kilo, a litre or a cup, and up to the next whole one of the rest. */
  quarters: ['lb', 'kg', 'l', 'cup', 'gal', 'arroba', 'qq'],
} as const;
