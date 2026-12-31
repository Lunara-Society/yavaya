import { bigint, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { locations } from './geography';
import { users } from './identity';

/**
 * "Compremos juntos" (docs/TOGETHER.md): neighbours who buy a whole sack between them. Who takes how many parts is kept until
 * a week after its day. No money passes through here.
 */
export const sharedBuys = pgTable(
  'shared_buys',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** "1 quintal de frijoles rojos": all of it, as it is bought. */
    title: text('title').notNull(),
    detail: text('detail'),
    /** "Frente al parque": as much as they want to say in public. */
    corner: text('corner'),
    /** What all of it costs. */
    totalMinor: bigint('total_minor', { mode: 'number' }).notNull(),
    currencyCode: text('currency_code').notNull(),
    /** Into how many equal parts, and how many of them are for whoever began it. */
    parts: integer('parts').notNull(),
    mine: integer('mine').notNull(),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id),
    untilAt: timestamp('until_at', { withTimezone: true }).notNull(),
    /** 'open' | 'full' (nobody else fits) | 'done' (bought) | 'missed' (its day came first) | 'off' (they left it) | 'removed' */
    state: text('state').notNull().default('open'),
    /** How many neighbours it rang for. */
    told: integer('told').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('shared_buys_open_idx').on(table.state, table.untilAt), index('shared_buys_owner_idx').on(table.ownerUserId, table.createdAt)],
);

export const sharedBuyPeople = pgTable(
  'shared_buy_people',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    buyId: uuid('buy_id')
      .notNull()
      .references(() => sharedBuys.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    parts: integer('parts').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('shared_buy_people_one_key').on(table.buyId, table.userId), index('shared_buy_people_user_idx').on(table.userId)],
);
