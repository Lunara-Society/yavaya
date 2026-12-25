import { instantToWallTime, wallTimeToInstant } from '@/server/time/zoned';

/** "18:30". Matches "7:05" and "18:30"; rejects "25:00" and "7". Tester: https://regex101.com/?regex=%5E%28%5B01%5D%3F%5Cd%7C2%5B0-3%5D%29%3A%28%5B0-5%5D%5Cd%29%24 */
const HOUR = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const DAY = 86_400_000;

/** The next time that the clock of that place says this hour: "a las 2" said at ten at night is tomorrow. */
export function hourToCome(hour: string, timeZone: string, now: Date): Date | null {
  const said = hour.match(HOUR);
  if (!said) return null;
  const clock = `${said[1]!.padStart(2, '0')}:${said[2]}`;
  const on = (day: Date) => wallTimeToInstant(`${instantToWallTime(day, timeZone).slice(0, 10)}T${clock}`, timeZone);
  const today = on(now);
  return today && today > now ? today : on(new Date(now.getTime() + DAY));
}

/** The two letters after the hour, as each country and each computer writes them. Matches "p. m." and "PM"; rejects "18:30". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5Cs*%28%5Bap%5D%29%5C.%3F%5Cs%3Fm%5C.%3F%24 */
const HALF_OF_DAY = /\s*([ap])\.?\s?m\.?$/i;
/** "6:00 pm": without dots, because it often ends a sentence. */
export const sayHour = (at: Date, timeZone: string, locale = 'es-NI'): string => at.toLocaleTimeString(locale, { timeZone, hour: 'numeric', minute: '2-digit', hour12: true }).replace(HALF_OF_DAY, (_, half: string) => ` ${half.toLowerCase()}m`);
