import 'server-only';
import { desc, gte, lt, sql } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { appCounts, appFailures, barrioSignals } from '@/server/db/schema';
import { APP_COUNTS, APP_HEALTH_RULES, type AppCount } from '@/config/app-health';
import { requirePermission, type AuthContext } from '@/server/domains/access/authorize';
import { scrubText } from '@/server/observability/scrub';
import { sha256 } from '@/server/security/crypto';
import { statsDay } from '@/server/domains/stats/service';

/**
 * How the app is doing on people's phones (docs/APP-HEALTH.md): how often
 * each step happens and what breaks, by day and version. Nothing here can
 * say who: no member, no phone, no address is stored or could be recovered.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export type HealthMessage = { version: string; counts: Array<{ name: AppCount; n: number }>; failures: Array<{ message: string; place: string }> };

/** A phone's message, cut down to what the lists allow. Unknown names are dropped, never stored. */
export function readHealth(body: unknown): HealthMessage {
  const input = (typeof body === 'object' && body !== null ? body : {}) as { version?: unknown; counts?: unknown; failures?: unknown };
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');
  const counts = (typeof input.counts === 'object' && input.counts !== null ? input.counts : {}) as Record<string, unknown>;
  const failures = Array.isArray(input.failures) ? input.failures : [];
  return {
    version: text(input.version, APP_HEALTH_RULES.versionMaxLength) || 'unknown',
    counts: APP_COUNTS.flatMap((name) => {
      const n = Math.trunc(Number(counts[name]));
      return Number.isFinite(n) && n > 0 ? [{ name, n: Math.min(n, APP_HEALTH_RULES.maxEach) }] : [];
    }),
    failures: failures.slice(0, APP_HEALTH_RULES.maxPerMessage).flatMap((item: { message?: unknown; place?: unknown } | null) => {
      const message = scrubText(text(item?.message, APP_HEALTH_RULES.messageMaxLength));
      return message ? [{ message, place: scrubText(text(item?.place, APP_HEALTH_RULES.placeMaxLength)) }] : [];
    }),
  };
}

export async function recordHealth(executor: Executor, message: HealthMessage, now = new Date()): Promise<void> {
  const day = statsDay(now);
  if (message.counts.length) {
    await executor
      .insert(appCounts)
      .values(message.counts.map((row) => ({ day, version: message.version, ...row })))
      .onConflictDoUpdate({ target: [appCounts.day, appCounts.name, appCounts.version], set: { n: sql`${appCounts.n} + excluded.n` } });
  }
  // The same failure twice in one message is one row; two rows would be refused together.
  const failures = new Map(message.failures.map((row) => [sha256(`${row.message}\u0000${row.place}\u0000${message.version}`), row]));
  if (failures.size) {
    await executor
      .insert(appFailures)
      .values([...failures].map(([fingerprint, row]) => ({ fingerprint, version: message.version, ...row, firstAt: now, lastAt: now })))
      .onConflictDoUpdate({ target: appFailures.fingerprint, set: { n: sql`${appFailures.n} + 1`, lastAt: now } });
  }
}

export type AppHealth = {
  days: number;
  counts: Array<{ name: string; n: number }>;
  failures: Array<{ message: string; place: string; version: string; n: number; lastAt: Date }>;
};

export async function appHealth(executor: Executor, actor: AuthContext | null, now = new Date()): Promise<AppHealth> {
  await requirePermission(executor, actor, 'moderation.queue.read');
  const from = statsDay(new Date(now.getTime() - APP_HEALTH_RULES.showDays * DAY_MS));
  const [counts, failures] = await Promise.all([
    executor
      .select({ name: appCounts.name, n: sql<number>`sum(${appCounts.n})::int` })
      .from(appCounts)
      .where(gte(appCounts.day, from))
      .groupBy(appCounts.name),
    executor.select().from(appFailures).orderBy(desc(appFailures.lastAt)).limit(APP_HEALTH_RULES.showFailures),
  ]);
  const by = new Map(counts.map((row) => [row.name, Number(row.n)]));
  return { days: APP_HEALTH_RULES.showDays, counts: APP_COUNTS.map((name) => ({ name, n: by.get(name) ?? 0 })), failures: failures.map(({ message, place, version, n, lastAt }) => ({ message, place, version, n, lastAt })) };
}

/** Deletes counts and failures past their days, and neighbours' words about cuts that stopped counting long ago. */
export async function purgeAppHealth(executor: Executor, now = new Date()): Promise<number> {
  const before = new Date(now.getTime() - APP_HEALTH_RULES.keepDays * DAY_MS);
  const counts = await executor.delete(appCounts).where(lt(appCounts.day, statsDay(before))).returning({ id: appCounts.id });
  const failures = await executor.delete(appFailures).where(lt(appFailures.lastAt, before)).returning({ id: appFailures.id });
  const signals = await executor.delete(barrioSignals).where(lt(barrioSignals.at, before)).returning({ id: barrioSignals.id });
  return counts.length + failures.length + signals.length;
}
