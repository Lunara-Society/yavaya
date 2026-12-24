/**
 * The sums Roxi is not to do in her head: a language model is a poor
 * calculator, and people act on these numbers. Pure functions, no country's
 * law in them (that is pay.ts).
 */

/** "Quiero juntar 30,000 para junio": how much at a time. */
export function saving(goal: { target: number; have: number; from: Date; by?: Date; each?: number; every: 'day' | 'week' | 'fortnight' | 'month' }): { left: number; times: number; each: number; by: string } | null {
  const left = Math.max(0, goal.target - goal.have);
  if (!(goal.target > 0) || left === 0) return null;
  const step = { day: 1, week: 7, fortnight: 15, month: 30.4375 }[goal.every];
  if (goal.by) {
    const days = Math.floor((goal.by.getTime() - goal.from.getTime()) / 86_400_000);
    const times = Math.floor(days / step);
    // A date that is already here gives no time to save in.
    if (times < 1) return null;
    return { left, times, each: Math.ceil(left / times), by: goal.by.toISOString().slice(0, 10) };
  }
  if (!goal.each || goal.each <= 0) return null;
  const times = Math.ceil(left / goal.each);
  if (times > 5_000) return null;
  return { left, times, each: goal.each, by: new Date(goal.from.getTime() + Math.round(times * step) * 86_400_000).toISOString().slice(0, 10) };
}

/**
 * What a loan really costs, from what the person is told: how much they get,
 * and how many payments of how much. The rate is found by halving (there is no
 * formula for it), per payment and then per month and year, compounded.
 */
export function loan(terms: { get: number; pay: number; times: number; every: 'day' | 'week' | 'fortnight' | 'month' }): { total: number; extra: number; perHundred: number; monthlyRate: number; yearlyRate: number } | null {
  const { get, pay, times } = terms;
  if (!(get > 0 && pay > 0 && times >= 1 && times <= 1_000)) return null;
  const total = pay * times;
  const extra = total - get;
  if (extra < 0) return null;
  const worth = (rate: number): number => (rate === 0 ? total : (pay * (1 - (1 + rate) ** -times)) / rate);
  let [low, high] = [0, 1];
  while (worth(high) > get && high < 1_000) high *= 2;
  for (let step = 0; step < 100; step += 1) {
    const middle = (low + high) / 2;
    if (worth(middle) > get) low = middle;
    else high = middle;
  }
  const rate = extra === 0 ? 0 : (low + high) / 2;
  const inMonth = { day: 30.4375, week: 30.4375 / 7, fortnight: 2, month: 1 }[terms.every];
  return { total, extra, perHundred: (extra / get) * 100, monthlyRate: ((1 + rate) ** inMonth - 1) * 100, yearlyRate: ((1 + rate) ** (inMonth * 12) - 1) * 100 };
}

/** "¿A cuánto lo doy?": what one costs to make, and its price with a gain on top. The app has the same sum (app-next/src/work/moneyFacts.ts). */
export function pricing(work: { materials: number; hours: number; hourly: number; other: number; units: number; gain: number }): { cost: number; price: number; gain: number; total: number } | null {
  const units = Math.max(1, work.units);
  const cost = (work.materials + work.hours * work.hourly + work.other) / units;
  if (!(cost > 0)) return null;
  const price = sayable(cost * (1 + work.gain / 100));
  return { cost, price, gain: price - cost, total: price * units };
}

/** Up to a price that can be said aloud: 47.3 is 50, 1,238 is 1,250. */
export function sayable(price: number): number {
  const step = price < 20 ? 1 : price < 100 ? 5 : price < 500 ? 10 : price < 2_000 ? 50 : 100;
  return Math.ceil(price / step - 1e-9) * step;
}

/** What each one puts in, up to a whole coin so that nobody is left short, and what is over. */
export function split(bill: { total: number; people: number; tip: number }): { total: number; each: number; over: number } | null {
  if (!(bill.total > 0 && bill.people >= 1)) return null;
  const total = bill.total * (1 + bill.tip / 100);
  const each = Math.ceil(total / bill.people - 1e-9);
  return { total, each, over: each * bill.people - total };
}

/** Which of two sizes is cheaper, by the same amount of each. */
export function cheaper(first: { price: number; amount: number }, second: { price: number; amount: number }): { better: 'first' | 'second' | 'same'; first: number; second: number; saves: number } | null {
  if (![first.price, first.amount, second.price, second.amount].every((value) => value > 0)) return null;
  const [a, b] = [first.price / first.amount, second.price / second.amount];
  const better = Math.abs(a - b) < 1e-9 ? 'same' : a < b ? 'first' : 'second';
  return { better, first: a, second: b, saves: (Math.abs(a - b) / Math.max(a, b)) * 100 };
}

/** What a thing at home costs to run in a month. */
export function power(use: { watts: number; hours: number; rate: number; days: number }): { kwh: number; cost: number } | null {
  if (!(use.watts > 0 && use.hours > 0 && use.hours <= 24 && use.rate > 0)) return null;
  const kwh = (use.watts * use.hours * use.days) / 1_000;
  return { kwh, cost: kwh * use.rate };
}

/** Days from one date to another. */
export const daysTo = (from: Date, to: Date): number => Math.round((Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()) - Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())) / 86_400_000);
