/**
 * Roxi's spoken greeting (owner, 17 Dec: option C). The sound effects live inside her clips and
 * play every time; her voice says "¡Hola! Soy Roxi. Qué gusto verte por aquí." only when she
 * greets the member as the app opens, and at most once a calendar day on this phone.
 */

/**
 * Seconds into the appear clip: by then her wings have faded and she stands clear
 * (tools/roxi-video/README.md). The 2.6 s line ends before the clip hands over to idle at 22.9 s.
 */
export const GREETING_AT_SECONDS = 18.5;

/** Where this phone remembers the last day she greeted, in expo-secure-store. */
export const GREETED_ON_KEY = 'roxi.greetedOn';

/** Months and days are written with two digits, as in 2026-01-05. */
const DAY_PART_DIGITS = 2;
const pad = (n: number): string => String(n).padStart(DAY_PART_DIGITS, '0');

/** The phone's own calendar day, so "once a day" follows the member's midnight, not UTC's. */
export const localDay = (when: Date): string =>
  `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`;

/** She greets out loud unless she already did today. */
export const shouldGreet = (lastGreetedOn: string | null, today: string): boolean => lastGreetedOn !== today;

/** Base key for the automatic opening timestamp, separate from the spoken greeting. */
export const OPENED_ON_KEY = 'stage.openedOn';
