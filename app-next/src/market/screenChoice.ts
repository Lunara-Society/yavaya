/**
 * Whether the member turned the Mirador screen off. Kept on the phone so "off" stays off on
 * the next launch, until they turn it on again; the hardware back button only puts it away
 * for the moment and remembers nothing.
 */

/** Where the choice is kept (expo-secure-store keys allow letters, digits, ".", "-" and "_"). */
export const SCREEN_CHOICE_KEY = 'yavaya.mirador.screen';

export const SCREEN_OFF = 'off';

/** Off only when the member said so; nothing stored, or anything unreadable, means on. */
export function screenIsOff(stored: string | null): boolean {
  return stored === SCREEN_OFF;
}
