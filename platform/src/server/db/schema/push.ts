import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sessions, users } from './identity';

/**
 * A phone or a computer that a member said may ring (docs/ALERTS.md). The address that the browser gives is a secret: whoever
 * has it could ring that phone, so it is sealed, and only its mark is in clear. It goes with the session it was given in:
 * whoever signs out is not shown anything more on that screen (one that only ran out of time still rings, as any app does).
 */
export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id').references(() => sessions.id, { onDelete: 'set null' }),
    /** SHA-256 of the address: the same browser asked twice is one row. */
    endpointHash: text('endpoint_hash').notNull(),
    /** Sealed JSON: { endpoint, p256dh, auth }. */
    addressSealed: text('address_sealed').notNull(),
    /** Times in a row that it could not be reached. */
    failures: integer('failures').notNull().default(0),
    lastRangAt: timestamp('last_rang_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('push_subscriptions_endpoint_key').on(table.endpointHash), index('push_subscriptions_user_idx').on(table.userId)],
);

/** Who we are for the browsers' message services: one pair of keys, made here the first time it is needed. Changing it would silence every phone. */
export const pushIdentity = pgTable('push_identity', {
  id: integer('id').primaryKey().default(1),
  publicKey: text('public_key').notNull(),
  privateSealed: text('private_sealed').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
