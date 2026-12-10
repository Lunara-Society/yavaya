/* eslint-disable ts-patterns/no-magic-numbers -- months, days and minutes of the calendar, named where used */
/**
 * The season (AX-D069): in December the worlds are decorated (lights, trees,
 * lanterns); in January it all goes away by itself. Read from the phone's own
 * clock. Pure, so it is tested. (The New Year fireworks are gone: the design
 * standard allows no particles or explosions, AX-D074.)
 */
export type Season = { december: boolean };

const DECEMBER = 11;

export function seasonAt(now: Date): Season {
  return { december: now.getMonth() === DECEMBER };
}
