import { boolean, date, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

/**
 * What the scheduler did, job by job. A job that fails at three in the
 * morning must not fail silently: the operations page and the operations
 * email read this. Kept for two weeks.
 */
export const jobRuns = pgTable(
  'job_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    job: text('job').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    ok: boolean('ok').notNull(),
    summary: text('summary').notNull(),
  },
  (table) => [index('job_runs_job_idx').on(table.job, table.startedAt), index('job_runs_failed_idx').on(table.ok, table.startedAt)],
);

/**
 * How the app is doing on people's phones (docs/APP-HEALTH.md). Counts per
 * day and version, and nothing about who: no member, no phone, no address.
 * It answers "where do people stop?" and never "who stopped?".
 */
export const appCounts = pgTable(
  'app_counts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    day: date('day').notNull(),
    /** A name from config/app-health.ts, e.g. `open`, `sell.start`, `company.asked`. */
    name: text('name').notNull(),
    version: text('version').notNull(),
    n: integer('n').notNull().default(0),
  },
  (table) => [uniqueIndex('app_counts_key').on(table.day, table.name, table.version)],
);

/** A failure in the app, once per kind and version, with how often it happened. The text is the program's, trimmed and cleaned of anything a person typed. */
export const appFailures = pgTable(
  'app_failures',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Hash of the message, the place and the version: the same failure is one row. */
    fingerprint: text('fingerprint').notNull(),
    version: text('version').notNull(),
    message: text('message').notNull(),
    place: text('place').notNull(),
    n: integer('n').notNull().default(1),
    firstAt: timestamp('first_at', { withTimezone: true }).notNull().defaultNow(),
    lastAt: timestamp('last_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('app_failures_key').on(table.fingerprint), index('app_failures_last_idx').on(table.lastAt)],
);

/**
 * What still has to be done outside this database after an account was deleted: a file in the storage, a plan at the payment provider.
 * Written with the deletion itself and taken away once it is done, so nothing is forgotten when the other side does not answer.
 */
export const cleanupTasks = pgTable(
  'cleanup_tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** file, subscription. */
    kind: text('kind').notNull(),
    ref: text('ref').notNull(),
    attempts: integer('attempts').notNull().default(0),
    nextAt: timestamp('next_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('cleanup_tasks_next_idx').on(table.nextAt)],
);
