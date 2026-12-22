/** How long a candle lasts and what is left of it (Candle.tsx). It burns by the clock, so it goes on while the app is closed. */
export type Lit = { id: string; who: string; at: number };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const LASTS = 24 * HOUR;
/** After this the ones that went out are no longer mentioned. */
const REMEMBERED = 3 * LASTS;

export const leftOf = (candle: Lit, now: number): number => Math.max(0, Math.min(1, 1 - (now - candle.at) / LASTS));
export function timeLeft(candle: Lit, now: number): { hours: number; minutes: number } {
  const minutes = Math.max(0, Math.ceil((candle.at + LASTS - now) / MINUTE));
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}
export const burning = (candles: readonly Lit[], now: number): Lit[] => candles.filter((candle) => leftOf(candle, now) > 0);
/** The last one that burned down by itself, while it is recent enough to be worth a word. */
export const lastOut = (candles: readonly Lit[], now: number): Lit | null => candles.filter((candle) => leftOf(candle, now) === 0 && now - candle.at < REMEMBERED).sort((a, b) => b.at - a.at)[0] ?? null;
export const keep = (candles: readonly Lit[], now: number): Lit[] => candles.filter((candle) => now - candle.at < REMEMBERED);
