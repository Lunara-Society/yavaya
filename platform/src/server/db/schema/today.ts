import { bigint, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { locations } from './geography';
import { users } from './identity';

/**
 * "Hoy cerca de ti" (docs/TODAY.md): work for a few hours, and food that is left at the end of the day. A notice lives until
 * the hour that its author said and is erased two days later; it is not an ad of Mercadito nor an offer of Trabajo.
 */
export const todayNotices = pgTable(
  'today_notices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    authorUserId: uuid('author_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** 'work' | 'food' */
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    detail: text('detail'),
    /** What is paid for the work, or what each one costs. */
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    currencyCode: text('currency_code').notNull(),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id),
    /** "Frente al parque": as much as they want to say in public. */
    corner: text('corner'),
    untilAt: timestamp('until_at', { withTimezone: true }).notNull(),
    /** 'open' | 'done' | 'removed' */
    state: text('state').notNull().default('open'),
    /** How many neighbours it rang for. */
    told: integer('told').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('today_notices_open_idx').on(table.state, table.untilAt), index('today_notices_author_idx').on(table.authorUserId, table.createdAt)],
);

/** Who wants to be told, of what and where. */
export const todayEars = pgTable(
  'today_ears',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('today_ears_one_key').on(table.userId, table.kind, table.locationId), index('today_ears_place_idx').on(table.kind, table.locationId)],
);
