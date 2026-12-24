import type { Every } from './kinds';

/** Days as "2026-12-24", with no clock and no time zone: a paper carries a day and nothing else. */
/** Matches "2026-03-15"; rejects "15/03/2026". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24 */
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function readDay(value: string | undefined): Date | null {
  if (!value || !DAY.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  // "2026-02-31" rolls over to March.
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}
const WEEK = 7;
const FORTNIGHT = 15;

/** When each payment falls. On the 31st of a month that has none, its last day, and the 31st again in the next. */
export function paymentDays(first: Date, every: Every, times: number): Date[] {
  return Array.from({ length: times }, (_, i) => {
    if (every !== 'month') return new Date(first.getTime() + i * (every === 'week' ? WEEK : FORTNIGHT) * 86_400_000);
    const [year, month] = [first.getUTCFullYear(), first.getUTCMonth() + i];
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(first.getUTCDate(), last)));
  });
}
/** Equal payments to the cent; what does not divide goes in the last one, so that they add up to what is owed. */
export function payments(total: number, times: number): number[] {
  const cents = Math.round(total * 100);
  const each = Math.floor(cents / times);
  return Array.from({ length: times }, (_, i) => (i === times - 1 ? cents - each * (times - 1) : each) / 100);
}
