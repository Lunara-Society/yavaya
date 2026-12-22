/** How fast somebody talks, from each breath: from the first words the phone wrote to the last. Too little says nothing. */
export type Breath = { words: number; ms: number };
const ENOUGH_WORDS = 12;
const ENOUGH_MS = 4000;
const MINUTE = 60_000;
export function paceOf(breaths: readonly Breath[]): number | null {
  const words = breaths.reduce((sum, breath) => sum + breath.words, 0);
  const ms = breaths.reduce((sum, breath) => sum + breath.ms, 0);
  return words < ENOUGH_WORDS || ms < ENOUGH_MS ? null : Math.round((words * MINUTE) / ms);
}
const SPACES = /\s+/;
export const countWords = (text: string): number => text.trim().split(SPACES).filter(Boolean).length;
