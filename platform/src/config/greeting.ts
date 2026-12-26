/** "Roxi te felicita" (docs/roxi/GREETING.md): how long each thing may be. A name longer than this has flags that nobody can read. */
export const GREETING = { name: 24, from: 28, message: 110, /** Seconds of their own voice. */ voice: 15, seconds: 17, longest: 22, voiceAt: 1.1 } as const;
export const OCCASIONS = ['birthday', 'newyear', 'congrats'] as const;
export type Occasion = (typeof OCCASIONS)[number];
export const isOccasion = (value: unknown): value is Occasion => (OCCASIONS as readonly unknown[]).includes(value);

/** The new year is wished from the 15th of December to the 15th of January; the rest of the year it is not offered. */
const [FIRST_DAY, LAST_DAY] = [15, 15];
export function newYear(today: Date): number | null {
  const [month, day] = [today.getMonth(), today.getDate()];
  if (month === 11 && day >= FIRST_DAY) return today.getFullYear() + 1;
  return month === 0 && day <= LAST_DAY ? today.getFullYear() : null;
}
