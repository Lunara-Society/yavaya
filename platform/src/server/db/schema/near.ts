import { sql } from 'drizzle-orm';
import { doublePrecision, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './identity';

/**
 * "Mi gente" (docs/NEAR.md): the people who are told that somebody arrived, that they have not said so, or that they are
 * well after an earthquake. It never keeps where anybody is, nor where they went: a journey is gone the day after it ends.
 */

/** The link that somebody gives to their people, and the last time that they said they were well. */
export const nearLinks = pgTable('near_links', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull().unique(),
  /** Sealed with ROXI_KEY, so that they can send it again. */
  codeSealed: text('code_sealed').notNull(),
  okAt: timestamp('ok_at', { withTimezone: true }),
  /** When they were asked after something happened near them, and what it was (`near_events`). */
  askedAt: timestamp('asked_at', { withTimezone: true }),
  askedAbout: text('asked_about'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** One person who is told about another. They came in by the link that the first one gave them; either of the two can end it. */
export const nearPeople = pgTable(
  'near_people',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    personUserId: uuid('person_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('near_people_pair_key').on(table.ownerUserId, table.personUserId), index('near_people_person_idx').on(table.personUserId)],
);

export const nearJourneys = pgTable(
  'near_journeys',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Where to, in their words, sealed. */
    placeSealed: text('place_sealed').notNull(),
    dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
    /** 'going' | 'late' | 'arrived' | 'stopped' */
    state: text('state').notNull().default('going'),
    /** When they were asked whether they had arrived, and when their people were told that they had not said so. */
    askedAt: timestamp('asked_at', { withTimezone: true }),
    toldAt: timestamp('told_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  // Nobody is on two roads at once, whatever two telephones say.
  (table) => [uniqueIndex('near_journeys_one_open_key').on(table.userId).where(sql`closed_at is null`), index('near_journeys_due_idx').on(table.dueAt)],
);

/** Something that shook a place, from the public feed of an institute: only the strong ones, only to know who to ask. */
export const nearEvents = pgTable('near_events', {
  /** The id of whoever measured it: the same one is never asked about twice. */
  id: text('id').primaryKey(),
  /** In tenths: 58 is 5.8. */
  magnitude: integer('magnitude').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  km: integer('km').notNull(),
  asked: integer('asked').notNull().default(0),
  happenedAt: timestamp('happened_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
