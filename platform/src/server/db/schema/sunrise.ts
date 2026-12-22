import { boolean, date, index, pgTable, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './identity';

/**
 * "Buenos días" (docs/SUNRISE.md). Whoever lives alone raises the sun each
 * morning, and the people they chose see that they did.
 *
 * Only the last sun is kept. A list of the hours somebody got up would be a
 * diary of their life, and nobody needs one to know they are well today.
 */
export const sunrises = pgTable(
  'sunrises',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** By what minute of their own day the sun should be up: 540 is nine in the morning. */
    byMinute: smallint('by_minute').notNull(),
    /** Where their day begins: the zone their own phone is in. */
    timeZone: text('time_zone').notNull(),
    lastAt: timestamp('last_at', { withTimezone: true }).notNull(),
    /** They would like a call. Put out by whoever says they called, or by the next sun. */
    callAt: timestamp('call_at', { withTimezone: true }),
    /** Somebody of theirs spoke with them: the worry is over without a sun. */
    spokeAt: timestamp('spoke_at', { withTimezone: true }),
    spokeUserId: uuid('spoke_user_id').references(() => users.id, { onDelete: 'set null' }),
    /** The day alerts start again: a trip, a visit, a stay in hospital. */
    restUntil: date('rest_until'),
    /** Mornings in a row their people were told the sun was missing. */
    missed: smallint('missed').notNull().default(0),
    /** When their people would be told next. Null: nobody would, until there is another sun. */
    dueAt: timestamp('due_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('sunrises_due_idx').on(table.dueAt)],
);

/** One person who can see one sun. Either of the two can end it, and the other is told. */
export const sunriseWatchers = pgTable(
  'sunrise_watchers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    watcherUserId: uuid('watcher_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** They asked to be written to as well: an email rings on any phone, at once. */
    byEmail: boolean('by_email').notNull().default(false),
    /** The last hug they sent back. */
    hugAt: timestamp('hug_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('sunrise_watchers_pair_key').on(table.ownerUserId, table.watcherUserId), index('sunrise_watchers_watcher_idx').on(table.watcherUserId)],
);

/**
 * An invitation, good for one person. Only its hash is here, and the row goes
 * when it is used, so a leaked table opens nobody's window.
 */
export const sunriseInvites = pgTable(
  'sunrise_invites',
  {
    codeHash: text('code_hash').primaryKey(),
    fromUserId: uuid('from_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Whose sun it is about: `mine`, the one who invites; `yours`, the one who accepts. */
    whose: text('whose').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('sunrise_invites_from_idx').on(table.fromUserId)],
);
