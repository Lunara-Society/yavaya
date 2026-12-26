/** Days as "2026-12-28", for "Planes para negocios". Shared by the server and the almanac on the page: no imports here. */
const DAY = 86_400_000;
const NOON = 'T12:00:00Z';
/** Counted from noon, so that no zone and no summer time moves it. */
export const addDays = (day: string, many: number): string => new Date(Date.parse(day + NOON) + many * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to + NOON) - Date.parse(from + NOON)) / DAY);
/** The same day of another month; the last one, where that month is shorter: a month after 31 January is 28 February. */
export function addMonths(day: string, many: number): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(year, month + many, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + many, Math.min(date, last), 12)).toISOString().slice(0, 10);
}
/** A day that exists, written "2026-12-28". Matches that; rejects "28/12/2026". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24 */
const WRITTEN = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (value: string): boolean => WRITTEN.test(value) && !Number.isNaN(Date.parse(value + NOON)) && addDays(value, 0) === value;
