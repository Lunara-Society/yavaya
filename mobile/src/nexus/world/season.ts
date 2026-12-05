/* eslint-disable ts-patterns/no-magic-numbers -- months, days and minutes of the calendar, named where used */
/**
 * The season (AX-D069): in December the worlds are decorated (lights, trees,
 * lanterns), and from 23:55 on New Year's Eve to 00:30 on New Year's Day
 * fireworks rise over them. In January it all goes away by itself. Read from
 * the phone's own clock. Pure, so it is tested.
 */
export type Season = { december: boolean; fireworks: boolean };

const DECEMBER = 11;
const JANUARY = 0;

export function seasonAt(now: Date): Season {
  const m = now.getMonth();
  const d = now.getDate();
  const h = now.getHours();
  const min = now.getMinutes();
  const eve = m === DECEMBER && d === 31 && h === 23 && min >= 55;
  const newYear = m === JANUARY && d === 1 && h === 0 && min < 30;
  return { december: m === DECEMBER, fireworks: eve || newYear };
}
