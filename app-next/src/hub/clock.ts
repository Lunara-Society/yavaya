const MINUTE_S = 60;
/** Seconds as a clock shows them: 75 is 1:15. */
export const clock = (seconds: number): string => `${Math.floor(seconds / MINUTE_S)}:${String(Math.floor(seconds % MINUTE_S)).padStart(2, '0')}`;
