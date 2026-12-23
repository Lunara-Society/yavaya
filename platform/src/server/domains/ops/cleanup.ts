import 'server-only';
import { asc, eq, lte } from 'drizzle-orm';
import type { Database } from '@/server/db/client';
import { cleanupTasks } from '@/server/db/schema';
import { CLEANUP_RULES } from '@/config/business-rules';
import { mediaStorage } from '@/server/domains/media/storage';
import { stripeProvider } from '@/server/domains/payments/service';

type Task = typeof cleanupTasks.$inferSelect;

/** Deleting twice is the same as deleting once, in the storage and at the provider: a task that was done but not written down is simply done again. */
async function perform(task: Task): Promise<void> {
  if (task.kind === 'file') {
    const storage = mediaStorage();
    if (!storage) throw new Error('no storage');
    return storage.delete(task.ref);
  }
  const stripe = stripeProvider();
  if (!stripe) throw new Error('no provider');
  return stripe.cancelSubscription(task.ref, 'now');
}

/**
 * Does what deleted accounts left to do elsewhere (identity/deletion.ts): right after the
 * deletion, and from the tick for whatever failed. It never gives up; `late` counts what has
 * been waiting for too long, so that a person hears of it.
 */
export async function runCleanup(database: Database, now = new Date()): Promise<{ done: number; waiting: number; late: number }> {
  const due = await database.select().from(cleanupTasks).where(lte(cleanupTasks.nextAt, now)).orderBy(asc(cleanupTasks.nextAt)).limit(CLEANUP_RULES.batch);
  let done = 0;
  let late = 0;
  for (const task of due) {
    try {
      await perform(task);
      await database.delete(cleanupTasks).where(eq(cleanupTasks.id, task.id));
      done += 1;
    } catch (error) {
      const attempts = task.attempts + 1;
      if (attempts >= CLEANUP_RULES.lateAfter) late += 1;
      const minutes = Math.min(CLEANUP_RULES.firstWaitMinutes * 2 ** Math.min(attempts - 1, 20), CLEANUP_RULES.longestWaitMinutes);
      await database.update(cleanupTasks).set({ attempts, nextAt: new Date(now.getTime() + minutes * 60_000) }).where(eq(cleanupTasks.id, task.id));
      console.error('cleanup', task.kind, task.id, error instanceof Error ? error.name : 'failed');
    }
  }
  return { done, waiting: due.length - done, late };
}
