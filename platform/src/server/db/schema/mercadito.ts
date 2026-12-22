import {
  bigint,
  boolean,
  char,
  index,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './identity';
import { locations } from './geography';
import { media } from './media';
import { listingCategoryEnum, listingConditionEnum, listingStatusEnum } from './enums';

/**
 * Mercadito listings.
 *
 * `id` is chosen by the publish form before submission, not by the database.
 * A retried submission therefore names the same listing, and the token charge
 * keyed on it cannot be taken twice.
 */
export const mercaditoListings = pgTable(
  'mercadito_listings',
  {
    id: uuid('id').primaryKey(),
    sellerUserId: uuid('seller_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    /** Minor units (cents). Every launch-market currency has two decimals. */
    priceMinor: bigint('price_minor', { mode: 'number' }).notNull(),
    currencyCode: char('currency_code', { length: 3 }).notNull(),
    category: listingCategoryEnum('category').notNull(),
    condition: listingConditionEnum('condition').notNull(),
    /** A city (or deeper) row. Never a free-text place name. */
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id, { onDelete: 'restrict' }),
    status: listingStatusEnum('status').notNull().default('published'),
    /**
     * Automatic screening results, for moderators only: `duplicate_photo`,
     * `repeated_listing`. A flag never hides a listing by itself.
     */
    flags: jsonb('flags').$type<string[]>().notNull().default([]),
    publishedAt: timestamp('published_at', { withTimezone: true }).notNull().defaultNow(),
    /**
     * Paid placement: until this moment the listing sorts first and carries a
     * "Destacado" label, so buyers always know which places were bought.
     */
    featuredUntil: timestamp('featured_until', { withTimezone: true }),
    /**
     * When the seller last renewed the listing (paid, back to the top of the newest).
     * Kept apart from publishedAt so a renewal neither changes the date shown
     * nor counts as "new" for saved searches, whose members already saw it.
     */
    renewedAt: timestamp('renewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    removedBy: uuid('removed_by').references(() => users.id, { onDelete: 'set null' }),
    /**
     * "Padrino del barrio": published by the member for a neighbour who does
     * not use a phone for this, with that neighbour's permission. The name is
     * public, as they agreed; their number, when they left one, is sealed and
     * is the one a buyer writes to. Null for everything a member sells themselves.
     */
    behalfName: text('behalf_name'),
    behalfPhoneSealed: text('behalf_phone_sealed'),
    behalfConsentAt: timestamp('behalf_consent_at', { withTimezone: true }),
  },
  (table) => [
    index('mercadito_listings_browse_idx').on(table.status, table.publishedAt),
    index('mercadito_listings_seller_idx').on(table.sellerUserId, table.createdAt),
    index('mercadito_listings_category_idx').on(table.category, table.status),
    index('mercadito_listings_location_idx').on(table.locationId),
    index('mercadito_listings_featured_idx').on(table.featuredUntil),
  ],
);

export const mercaditoListingPhotos = pgTable(
  'mercadito_listing_photos',
  {
    listingId: uuid('listing_id')
      .notNull()
      .references(() => mercaditoListings.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    position: smallint('position').notNull(),
  },
  (table) => [
    uniqueIndex('mercadito_listing_photos_media_key').on(table.mediaId),
    uniqueIndex('mercadito_listing_photos_position_key').on(table.listingId, table.position),
  ],
);

/**
 * A member's saved Mercadito search. `lastSeenAt` is when they last opened
 * it, so "3 new" means three listings really published since then.
 */
export const mercaditoSavedSearches = pgTable(
  'mercadito_saved_searches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    query: text('query'),
    category: listingCategoryEnum('category'),
    placeCode: text('place_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('mercadito_saved_searches_user_idx').on(table.userId, table.createdAt)],
);

/**
 * "Trato hecho": the seller shows a code, the buyer scans it standing there,
 * and Yavaya knows two people really met over this listing. Only then can
 * each say whether it went well, so the count on a profile cannot be bought
 * or written by a friend from home.
 */
export const mercaditoDeals = pgTable(
  'mercadito_deals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    listingId: uuid('listing_id')
      .notNull()
      .references(() => mercaditoListings.id, { onDelete: 'cascade' }),
    sellerUserId: uuid('seller_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    buyerUserId: uuid('buyer_user_id').references(() => users.id, { onDelete: 'cascade' }),
    /** The scanned code, stored only as a hash, and useless after `expiresAt` or once used. */
    tokenHash: text('token_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    doneAt: timestamp('done_at', { withTimezone: true }),
    /** Each side's word on how it went: true for good. Null until they say. */
    sellerSays: boolean('seller_says'),
    buyerSays: boolean('buyer_says'),
  },
  (table) => [
    uniqueIndex('mercadito_deals_token_key').on(table.tokenHash),
    /** The same two people and the same thing count once. */
    uniqueIndex('mercadito_deals_once_key').on(table.listingId, table.buyerUserId),
    index('mercadito_deals_seller_idx').on(table.sellerUserId, table.doneAt),
    index('mercadito_deals_buyer_idx').on(table.buyerUserId, table.doneAt),
  ],
);
