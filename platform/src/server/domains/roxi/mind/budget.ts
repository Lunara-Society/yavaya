import 'server-only';
import { desc, sql } from 'drizzle-orm';
import { MIND_RULES } from '@/config/business-rules';
import type { Executor } from '@/server/db/client';
import { roxiMindDays } from '@/server/db/schema';

/**
 * How much of the free day is left. The owner's condition is that it never costs anything, so this is the wall: what a
 * question can use at most is reserved before asking, in one statement, and what it did not use is given back. Nothing is
 * asked once the day's stop is reached, so the provider never gets to where a paid plan would charge.
 */
export const mindDay = (now: Date): string => now.toISOString().slice(0, 10);

export async function reserve(executor: Executor, neurons: number, now = new Date()): Promise<boolean> {
  if (neurons > MIND_RULES.stopAtNeurons) return false;
  const kept = await executor.insert(roxiMindDays).values({ day: mindDay(now), neurons })
    .onConflictDoUpdate({ target: roxiMindDays.day, set: { neurons: sql`${roxiMindDays.neurons} + ${neurons}` }, setWhere: sql`${roxiMindDays.neurons} + ${neurons} <= ${MIND_RULES.stopAtNeurons}` })
    .returning({ day: roxiMindDays.day });
  return kept.length > 0;
}

/** After asking: what it really used. `day`: when it was reserved, that may be yesterday by now. */
export async function settle(executor: Executor, { day, reserved, used, answered }: { day: string; reserved: number; used: number; answered: boolean }): Promise<void> {
  await executor.update(roxiMindDays).set({
    neurons: sql`greatest(0, ${roxiMindDays.neurons} + ${used - reserved})`,
    ...(answered ? { answers: sql`${roxiMindDays.answers} + 1` } : { failures: sql`${roxiMindDays.failures} + 1` }),
  }).where(sql`${roxiMindDays.day} = ${day}`);
}

/** The provider says that its free day is over: nobody else asks today. */
export async function closeDay(executor: Executor, day: string): Promise<void> {
  await executor.insert(roxiMindDays).values({ day, neurons: MIND_RULES.stopAtNeurons }).onConflictDoUpdate({ target: roxiMindDays.day, set: { neurons: MIND_RULES.stopAtNeurons } });
}

export type MindDay = { day: string; neurons: number; answers: number; failures: number };
export const lastDays = (executor: Executor, limit = 7): Promise<MindDay[]> => executor.select().from(roxiMindDays).orderBy(desc(roxiMindDays.day)).limit(limit);
