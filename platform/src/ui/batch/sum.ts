import { BATCH_RULES, BATCH_UNITS, type BatchUnit } from '@/config/batch';

/** "¿Para cuántos me alcanza?" (docs/BATCH.md). Only sums: what it takes, what there is, and what comes out. */
export type Amount = { value: number; unit: BatchUnit };
/** `have` left out: they did not say how much there is. */
export type Part = { name: string; use: Amount; have?: Amount };
export type Batch = { what: string; /** How many come out with what is written in `use`. */ makes: number; parts: readonly Part[]; want?: number };

export type Reach = { many: number; /** What runs out first. */ first: readonly Part[]; /** How many each one would give by itself, and what is left of it. */ each: ReadonlyArray<{ part: Part; alone: number; left: number }>; unknown: readonly Part[] };
/** In grams, millilitres or units. */
export type Need = { part: Part; needed: number; missing: number };

export const inBase = ({ value, unit }: Amount): number => value * BATCH_UNITS[unit].by;
export const sameKind = (one: BatchUnit, other: BatchUnit): boolean => BATCH_UNITS[one].of === BATCH_UNITS[other].of;
/** Ten thirds of a pound out of ten pounds are three, and not 2.9999999. */
const DUST = 1e-7;
const whole = (value: number): number => Math.floor(value + DUST * Math.max(1, value));

/** `null`: nothing was said about what there is. */
export function reachOf({ makes, parts }: Batch): Reach | null {
  const known = parts.filter((part): part is Part & { have: Amount } => part.have !== undefined);
  if (!known.length) return null;
  const alone = known.map((part) => ({ part, alone: whole((inBase(part.have) / inBase(part.use)) * makes) }));
  const many = Math.min(...alone.map((one) => one.alone));
  return {
    many,
    first: alone.filter((one) => one.alone === many).map(({ part }) => part),
    each: alone.map((one) => ({ ...one, left: Math.max(0, inBase(one.part.have) - (inBase(one.part.use) * many) / makes) })),
    unknown: parts.filter((part) => !part.have),
  };
}
/** What it takes to make `want`, and what is still to be bought. */
export const needsOf = ({ makes, parts }: Batch, want: number): Need[] => parts.map((part) => {
  const needed = (inBase(part.use) * want) / makes;
  return { part, needed, missing: Math.max(0, needed - (part.have ? inBase(part.have) : 0)) };
});

const QUARTERS: ReadonlySet<BatchUnit> = new Set(BATCH_RULES.quarters);
/** The unit in which it is bought: nobody asks for 800 ounces. */
const UP: Partial<Record<BatchUnit, BatchUnit>> = { oz: 'lb', g: 'kg', ml: 'l', tsp: 'tbsp', tbsp: 'cup', dozen: 'one' };
/** `up`: what is bought is never short. What is left over is never said to be more than it is. */
export function amountOf(base: number, unit: BatchUnit, up: boolean): Amount {
  const next = UP[unit];
  if (next && base >= BATCH_UNITS[next].by) return amountOf(base, next, up);
  const steps = QUARTERS.has(unit) ? 4 : 1;
  const value = (base / BATCH_UNITS[unit].by) * steps;
  return { value: (up ? Math.ceil(value - DUST * Math.max(1, value)) : whole(value)) / steps, unit };
}
