import { bigint, char, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './identity';
import { locations } from './geography';
import { listingCategoryEnum } from './enums';

const instant = (name: string) => timestamp(name, { withTimezone: true });
const member = (name: string) => uuid(name).references(() => users.id, { onDelete: 'cascade' });
const money = (name: string) => bigint(name, { mode: 'number' });

/** Explicitly published requests. A private saved search is never a request. */
export const wantedRequests = pgTable(
  'wanted_requests',
  {
    id: uuid('id').primaryKey(),
    buyerId: member('buyer_id').notNull(),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id),
    title: text('title').notNull(),
    details: text('details').notNull(),
    category: listingCategoryEnum('category').notNull(),
    currency: char('currency', { length: 3 }).notNull(),
    budgetMinor: money('budget_minor'),
    createdAt: instant('created_at').notNull().defaultNow(),
    expiresAt: instant('expires_at').notNull(),
    closedAt: instant('closed_at'),
  },
  (table) => [
    index('wanted_board').on(table.locationId, table.category, table.createdAt),
    index('wanted_owner').on(table.buyerId, table.createdAt),
    index('wanted_current').on(table.createdAt),
  ],
);

export type QuoteLine = { kind: 'product' | 'material' | 'labor'; name: string; quantity: number; unitMinor: number };
export type QuoteState = 'pending' | 'changes' | 'accepted' | 'scheduled' | 'delivered' | 'confirmed' | 'declined' | 'withdrawn';

/** A response to a request and an independent quote share one lifecycle.
 * Linked responses are private to the two accounts. Only independent quotes can issue guest links. */
export const tradeQuotes = pgTable(
  'trade_quotes',
  {
    id: uuid('id').primaryKey(),
    sellerId: member('seller_id').notNull(),
    buyerId: member('buyer_id'),
    requestId: uuid('request_id').references(() => wantedRequests.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    currency: char('currency', { length: 3 }).notNull(),
    lines: jsonb('lines').$type<QuoteLine[]>().notNull(),
    totalMinor: money('total_minor').notNull(),
    delivery: text('delivery').notNull(),
    photos: jsonb('photos').$type<string[]>().notNull().default([]),
    revision: integer('revision').notNull().default(1),
    state: text('state').$type<QuoteState>().notNull().default('pending'),
    feedback: text('feedback').notNull().default(''),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at').notNull().defaultNow(),
    expiresAt: instant('expires_at').notNull(),
    acceptedAt: instant('accepted_at'),
    scheduledAt: instant('scheduled_at'),
    confirmedAt: instant('confirmed_at'),
  },
  (table) => [
    uniqueIndex('one_offer_per_seller').on(table.requestId, table.sellerId),
    index('quote_seller').on(table.sellerId, table.updatedAt),
    index('quote_buyer').on(table.buyerId, table.updatedAt),
    index('quote_sales').on(table.sellerId, table.confirmedAt),
  ],
);

/** One interaction per Managua day, kind, item and visitor. No phone, IP or referrer. */
export const tradeEvents = pgTable(
  'trade_events',
  {
    sellerId: member('seller_id').notNull(),
    subject: uuid('subject').notNull(),
    kind: text('kind').$type<'profile' | 'view' | 'whatsapp'>().notNull(),
    day: text('day').notNull(),
    visitor: text('visitor').notNull(),
  },
  (table) => [
    uniqueIndex('trade_event_once').on(table.sellerId, table.day, table.subject, table.kind, table.visitor),
    index('trade_event_window').on(table.day),
  ],
);
