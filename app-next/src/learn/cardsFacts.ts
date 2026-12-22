/**
 * When a study card comes back. A card that was known waits longer each time; one that was missed
 * starts over tomorrow. The waits grow the way forgetting slows down, so a few minutes a day are
 * enough, and nothing needs a signal or a server.
 */
export type Card = { id: string; front: string; back: string };
/** `step` is how many times in a row it was known; `due` the day it comes back, as 2026-12-22. */
export type Memory = { step: number; due: string };

const WAITS = [1, 3, 7, 16, 35, 90] as const;
/** From this step on the member can be told that they know it: it survived three weeks. */
const KNOWN = 4;
/** New cards a day. More than this and the reviews pile up within a week. */
export const NEW_A_DAY = 8;
const MOST_A_DAY = 40;

export const dayOf = (date: Date): string => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

export function daysAfter(day: string, days: number): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  // At noon, so that a change of hour can never move it to the day before.
  return dayOf(new Date(year, month - 1, date + days, 12));
}

export function remember(before: Memory | undefined, knew: boolean, today: string): Memory {
  if (!knew) return { step: 0, due: daysAfter(today, WAITS[0]) };
  const step = (before?.step ?? 0) + 1;
  return { step, due: daysAfter(today, WAITS[Math.min(step, WAITS.length) - 1]!) };
}

/** Today's pile: what is due, the most overdue first, and then a few new ones. */
export function pile(cards: readonly Card[], memories: Readonly<Record<string, Memory>>, today: string, fresh: number = NEW_A_DAY): Card[] {
  const due = cards.filter((card) => (memories[card.id]?.due ?? '9') <= today).sort((a, b) => memories[a.id]!.due.localeCompare(memories[b.id]!.due));
  const unseen = cards.filter((card) => !memories[card.id]).slice(0, Math.max(0, fresh));
  return [...due, ...unseen].slice(0, MOST_A_DAY);
}

export const knownOf = (cards: readonly Card[], memories: Readonly<Record<string, Memory>>): number => cards.filter((card) => (memories[card.id]?.step ?? 0) >= KNOWN).length;
