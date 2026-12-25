import { EXPIRY_RULES } from '@/config/business-rules';
import { instantToWallTime, wallTimeToInstant } from '@/server/time/zoned';

/** When she tells somebody that a paper of theirs runs out (docs/roxi/DATES.md). `day` is "2027-03-03", on their calendar. */
const DAY = 86_400_000;
const at = (day: string, before: number, timeZone: string): Date | null => {
  const that = new Date(new Date(`${day}T00:00:00Z`).getTime() - before * DAY).toISOString().slice(0, 10);
  return wallTimeToInstant(`${that}T${String(EXPIRY_RULES.hour).padStart(2, '0')}:00`, timeZone);
};
/** The notices that are still to come, the furthest from the day first: [60, 7] of 60, 7 and 1. */
export const noticesLeft = (day: string, now: Date, timeZone: string): number[] => EXPIRY_RULES.daysBefore.filter((before) => { const when = at(day, before, timeZone); return when !== null && when > now; }).slice(0, EXPIRY_RULES.most);
export function nextNotice(day: string, now: Date, timeZone: string): Date | null {
  const [before] = noticesLeft(day, now, timeZone);
  return before === undefined ? null : at(day, before, timeZone);
}
/** Days from today to that one, on their calendar; negative when it is past. */
export const daysTo = (day: string, now: Date, timeZone: string): number => Math.round((new Date(`${day}T00:00:00Z`).getTime() - new Date(`${instantToWallTime(now, timeZone).slice(0, 10)}T00:00:00Z`).getTime()) / DAY);
/** The morning after something, on their clock: when she asks how it went. */
export function morningAfter(day: string, timeZone: string): Date | null {
  const next = new Date(new Date(`${day}T00:00:00Z`).getTime() + DAY).toISOString().slice(0, 10);
  return wallTimeToInstant(`${next}T${String(EXPIRY_RULES.askHour).padStart(2, '0')}:00`, timeZone);
}
