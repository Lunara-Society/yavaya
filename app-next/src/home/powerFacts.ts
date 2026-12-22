import { money } from '../work/moneyFacts.ts';
import { APPLIANCES, IDEAS, type Appliance, type ApplianceId, type Idea } from '../words/power.ts';

/** What a house takes in a month, thing by thing: watts, times the hours, over a thousand (CNFL). */
export type House = Partial<Record<ApplianceId, number>>;
export type Row = { appliance: Appliance; amount: number; kwh: number };

const DAYS = 30;
const WEEKS = 52 / 12;
const HOUR = 60;
const NIGHT_HOURS = 5;
const DAY_HOURS = 24;
const KILO = 1000;

const hoursOf = ({ use }: Appliance, amount: number): number => ({
  always: DAY_HOURS * DAYS,
  hours: amount * DAYS,
  minutes: (amount / HOUR) * DAYS,
  weekly: amount * WEEKS,
  count: amount * NIGHT_HOURS * DAYS,
})[use];
export const monthly = (appliance: Appliance, amount: number): number => (appliance.watts * hoursOf(appliance, amount)) / KILO;

const byId = new Map(APPLIANCES.map((appliance) => [appliance.id, appliance]));
export const applianceOf = (id: ApplianceId): Appliance => byId.get(id)!;

/** What an idea takes off, in kilowatt hours a month; never more than there is. */
export function savedBy(idea: Idea, house: House): number {
  const amount = house[idea.of];
  if (amount === undefined) return 0;
  const appliance = applianceOf(idea.of);
  const now = monthly(appliance, amount);
  const { change } = idea;
  if ('share' in change) return now * (1 - change.share);
  if ('less' in change) return now - monthly(appliance, Math.max(0, amount - change.less));
  const hours = Math.min(change.hours, amount);
  return now - monthly(appliance, amount - hours) - monthly(applianceOf(change.swap), hours);
}

/** Everything in the house, what takes most first, with what the ideas they are trying take off. */
export function rowsOf(house: House, trying: readonly string[]): Row[] {
  return APPLIANCES.filter(({ id }) => house[id] !== undefined)
    .map((appliance) => {
      const amount = house[appliance.id]!;
      const off = IDEAS.filter((idea) => idea.of === appliance.id && trying.includes(idea.id)).reduce((sum, idea) => sum + savedBy(idea, house), 0);
      return { appliance, amount, kwh: Math.max(0, monthly(appliance, amount) - off) };
    })
    .sort((a, b) => b.kwh - a.kwh);
}
export const totalOf = (rows: readonly Row[]): number => rows.reduce((sum, { kwh }) => sum + kwh, 0);
/** With everything on at once. */
export const wattsOf = (house: House): number => APPLIANCES.reduce((sum, { id, watts, use }) => sum + (house[id] === undefined ? 0 : watts * (use === 'count' ? house[id] : 1)), 0);

const LITTLE = 0.5;
const SHOWN = 3;
/** The ideas that take off most from this house. */
export const bestIdeas = (house: House): Array<{ idea: Idea; kwh: number }> => IDEAS.map((idea) => ({ idea, kwh: savedBy(idea, house) }))
  .filter(({ kwh }) => kwh >= LITTLE).sort((a, b) => b.kwh - a.kwh).slice(0, SHOWN);

const SMALL = 10;
/** Money as people say it, with its cents when it is little: "L 640", "$ 3.20". */
export function cost(value: number, currency: string): string {
  const whole = money(value, currency);
  if (value >= SMALL || value <= 0) return whole;
  return `${money(0, currency).slice(0, -1)}${value.toFixed(2)}`;
}

/** The price of one, from a bill; null when it makes no sense. */
export const priceFrom = (paid: number, used: number): number | null => (paid > 0 && used > 0 ? paid / used : null);
const NEAR = 0.12;
/** How what they marked stands against their bill, in kilowatt hours: over it, under it, or close. */
export function against(total: number, used: number): { kind: 'close' | 'over' | 'under'; by: number } {
  const by = Math.round(total - used);
  if (Math.abs(by) <= used * NEAR) return { kind: 'close', by: 0 };
  return by > 0 ? { kind: 'over', by } : { kind: 'under', by: -by };
}
