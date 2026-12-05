/* eslint-disable ts-patterns/no-magic-numbers -- the hours a greeting changes are named in the table */
/** The home's greeting follows the phone's clock (AX-D069): morning, afternoon, night. */
export const GREETING_HOURS = { morning: 5, afternoon: 12, night: 19 } as const;

export function greetingFor(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h >= GREETING_HOURS.morning && h < GREETING_HOURS.afternoon) return 'Buenos días';
  if (h >= GREETING_HOURS.afternoon && h < GREETING_HOURS.night) return 'Buenas tardes';
  return 'Buenas noches';
}
