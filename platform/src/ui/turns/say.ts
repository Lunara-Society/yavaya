/** Small words about time, the same on the server and on the telephone (docs/TURNS.md). */
const [HOUR, NOON] = [60, 720];
/** "8:40 am" from the minutes of a day. */
export function sayMinutes(minutes: number): string {
  const at = minutes % (2 * NOON);
  const hour = Math.floor(at / HOUR) % 12 || 12;
  return `${hour}:${String(at % HOUR).padStart(2, '0')} ${at < NOON ? 'am' : 'pm'}`;
}
export type Lengths = { minutes: string; hours: string; hoursMinutes: string };
/** "40 min", "2 h", "1 h 30 min". */
export function sayLength(minutes: number, words: Lengths): string {
  const [hours, rest] = [Math.floor(minutes / HOUR), minutes % HOUR];
  if (!hours) return words.minutes.replace('{n}', String(rest));
  return rest ? words.hoursMinutes.replace('{h}', String(hours)).replace('{n}', String(rest)) : words.hours.replace('{n}', String(hours));
}
/** "{name}" and the rest, put in their place. */
export const fill = (text: string, values: Readonly<Record<string, string | number>>): string => Object.entries(values).reduce((all, [key, value]) => all.replaceAll(`{${key}}`, String(value)), text);
