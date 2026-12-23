import { boolean, index, integer, jsonb, numeric, pgTable, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './identity';

/**
 * Yavaya Studio (docs/FILM-STUDIO.md): what is given to an engine, and every
 * film that was asked for. Films are never deleted: this is their history.
 */

/** A picture, video or sound of the library. Roxi's own are marked, so that they are always at hand. */
export const filmAssets = pgTable(
  'film_assets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    roxi: boolean('roxi').notNull().default(false),
    storageKey: text('storage_key').notNull(),
    contentType: text('content_type').notNull(),
    byteSize: integer('byte_size').notNull(),
    durationMs: integer('duration_ms'),
    width: integer('width'),
    height: integer('height'),
    /** Taken out of the library. Its file stays: a film of the history was made with it. */
    removedAt: timestamp('removed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('film_assets_owner_idx').on(table.ownerUserId, table.createdAt)],
);

export const filmJobs = pgTable(
  'film_jobs',
  {
    /** Also the key that keeps the provider from making (and charging) the same film twice. */
    id: uuid('id').primaryKey().defaultRandom(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    engine: text('engine').notNull(),
    mode: text('mode').notNull(),
    prompt: text('prompt').notNull(),
    seconds: smallint('seconds').notNull(),
    aspect: text('aspect').notNull(),
    /** What went in, in order: [{ id, kind, title, source }]. */
    inputs: jsonb('inputs').notNull().default([]),
    /** The body that is sent, word for word: a retry with the same key must repeat it exactly. */
    payload: jsonb('payload').notNull(),
    batchId: uuid('batch_id').notNull(),
    batchIndex: smallint('batch_index').notNull().default(0),
    /** quoted, submitting, queued, in_progress, saving, completed, failed, nsfw, canceled. */
    state: text('state').notNull().default('quoted'),
    /** What the provider said that it costs, before it was asked for. */
    priceUsd: numeric('price_usd', { precision: 10, scale: 4 }).notNull(),
    requestId: text('request_id'),
    /** What the provider's support asks for. */
    correlationId: text('correlation_id'),
    /** An i18n key, or what the provider answered. */
    failure: text('failure'),
    /** Where the finished film waits at the provider; it is deleted there after a week. */
    resultUrl: text('result_url'),
    storageKey: text('storage_key'),
    byteSize: integer('byte_size'),
    attempts: smallint('attempts').notNull().default(0),
    checkedAt: timestamp('checked_at', { withTimezone: true }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('film_jobs_owner_idx').on(table.ownerUserId, table.createdAt), index('film_jobs_state_idx').on(table.state, table.checkedAt), index('film_jobs_batch_idx').on(table.batchId)],
);

/** The provider's key, as the founder gave it on the page. Sealed: nothing here can be used without the server's own key. */
export const filmKeys = pgTable('film_keys', {
  ownerUserId: uuid('owner_user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  keySealed: text('key_sealed').notNull(),
  savedAt: timestamp('saved_at', { withTimezone: true }).notNull().defaultNow(),
});
