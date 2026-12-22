import { index, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid, boolean } from 'drizzle-orm/pg-core';
import { users } from './identity';
import { locations } from './geography';

/**
 * "No vas solo" (docs/COMPANY.md). A request holds, in clear, only what the
 * public list shows: what kind of company, which town, when, and which kinds
 * of help. Everything that could tell whose health it is (the hospital, the
 * name, the note, the phone, the code) is one sealed text, opened for the
 * person who asked and the companion they chose.
 */
export const companyRequests = pgTable(
  'company_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requesterUserId: uuid('requester_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** `me`, or `someone` they are arranging it for: a mother, a neighbour, from here or from abroad. */
    forWhom: text('for_whom').notNull(),
    kind: text('kind').notNull(),
    needs: text('needs').array().notNull().default([]),
    prefers: text('prefers').notNull().default('any'),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id, { onDelete: 'restrict' }),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    hours: smallint('hours').notNull(),
    /** Whether the person can give something for it. The amount is theirs to agree, outside Yavaya. */
    canPay: boolean('can_pay').notNull().default(false),
    detailsSealed: text('details_sealed').notNull(),
    status: text('status').notNull().default('open'),
    companionUserId: uuid('companion_user_id').references(() => users.id, { onDelete: 'set null' }),
    /** The family's link, stored only as a hash: the link itself is sealed with the details. */
    followHash: text('follow_hash').notNull(),
    lastUpdate: text('last_update'),
    lastUpdateAt: timestamp('last_update_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    matchedAt: timestamp('matched_at', { withTimezone: true }),
    hereAt: timestamp('here_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (table) => [
    index('company_requests_open_idx').on(table.status, table.startsAt),
    index('company_requests_requester_idx').on(table.requesterUserId, table.createdAt),
    index('company_requests_companion_idx').on(table.companionUserId, table.createdAt),
    uniqueIndex('company_requests_follow_key').on(table.followHash),
  ],
);

/** Someone willing to go. One row per member; `active` is their own switch. */
export const companyCompanions = pgTable(
  'company_companions',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    active: boolean('active').notNull().default(true),
    kinds: text('kinds').array().notNull(),
    skills: text('skills').array().notNull().default([]),
    gender: text('gender'),
    pay: text('pay').notNull(),
    priceText: text('price_text'),
    about: text('about'),
    /** Where they can go: this place and everything inside it. */
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id, { onDelete: 'restrict' }),
    /** Sealed: given to a person only when that person chooses them. */
    phoneSealed: text('phone_sealed').notNull(),
    /** A moderator decided this member cannot keep company any more. Only a moderator can undo it. */
    barredAt: timestamp('barred_at', { withTimezone: true }),
    pledgedAt: timestamp('pledged_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('company_companions_place_idx').on(table.locationId, table.active)],
);

/** A companion saying "I can go". The person who asked chooses one. */
export const companyOffers = pgTable(
  'company_offers',
  {
    requestId: uuid('request_id')
      .notNull()
      .references(() => companyRequests.id, { onDelete: 'cascade' }),
    companionUserId: uuid('companion_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.requestId, table.companionUserId] }), index('company_offers_companion_idx').on(table.companionUserId, table.createdAt)],
);

/** "Gracias": one per side when it is over. The only praise there is, and only from someone who was there. */
export const companyThanks = pgTable(
  'company_thanks',
  {
    requestId: uuid('request_id')
      .notNull()
      .references(() => companyRequests.id, { onDelete: 'cascade' }),
    fromUserId: uuid('from_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    toUserId: uuid('to_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.requestId, table.fromUserId] }), index('company_thanks_to_idx').on(table.toUserId)],
);

/**
 * A member who does not want to meet another anywhere in Yavaya: each stops
 * seeing what the other publishes, and neither can offer to or choose the
 * other. Mirador keeps its own older list as well (mirador.ts).
 */
export const userBlocks = pgTable(
  'user_blocks',
  {
    blockerUserId: uuid('blocker_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    blockedUserId: uuid('blocked_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.blockerUserId, table.blockedUserId] }), index('user_blocks_blocked_idx').on(table.blockedUserId)],
);
