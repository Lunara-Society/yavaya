import { bigint, boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { locations } from './geography';
import { users } from './identity';

/**
 * "Reserva tu turno" (docs/TURNS.md): somebody who works by appointment says when they are open, and whoever has their link
 * takes a free time, with or without an account. The name, the telephone and the note of whoever books are sealed, only the
 * shop reads them, and the row is erased a week after its day.
 */
export const turnAgendas = pgTable(
  'turn_agendas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** What goes in the link. It never changes: it may be printed on a wall. */
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    trade: text('trade').notNull(),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id),
    /** "De la gasolinera, media cuadra al sur." */
    corner: text('corner'),
    note: text('note'),
    currencyCode: text('currency_code').notNull(),
    /** Seven days from Sunday, each with its hours as minutes since midnight: [[480, 720], [780, 1020]]. */
    week: jsonb('week').$type<ReadonlyArray<ReadonlyArray<readonly [number, number]>>>().notNull(),
    /** "Voy atrasado": for how long, and on which day it was said. */
    lateMinutes: integer('late_minutes').notNull().default(0),
    lateOn: text('late_on'),
    /** After a joke or two: only whoever has an account may book. */
    membersOnly: boolean('members_only').notNull().default(false),
    /** 'open' | 'paused' | 'removed' */
    state: text('state').notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('turn_agendas_owner_key').on(table.ownerUserId), uniqueIndex('turn_agendas_slug_key').on(table.slug), index('turn_agendas_place_idx').on(table.state, table.locationId)],
);

export const turnServices = pgTable(
  'turn_services',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    agendaId: uuid('agenda_id')
      .notNull()
      .references(() => turnAgendas.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    minutes: integer('minutes').notNull(),
    /** What they say that it costs. Nothing is paid here. */
    priceMinor: bigint('price_minor', { mode: 'number' }),
    position: integer('position').notNull(),
  },
  (table) => [index('turn_services_agenda_idx').on(table.agendaId, table.position)],
);

export const turnBookings = pgTable(
  'turn_bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    agendaId: uuid('agenda_id')
      .notNull()
      .references(() => turnAgendas.id, { onDelete: 'cascade' }),
    /** 'turn' | 'block': a time that the shop closed, for lunch or for the day. */
    kind: text('kind').notNull().default('turn'),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    /** As it was when they booked: the shop may change its list. */
    service: text('service'),
    priceMinor: bigint('price_minor', { mode: 'number' }),
    whoSealed: text('who_sealed'),
    phoneSealed: text('phone_sealed'),
    askSealed: text('ask_sealed'),
    /** The telephone, as a mark that cannot be read: to count how many turns one has, and to refuse one. */
    phoneMark: text('phone_mark'),
    customerUserId: uuid('customer_user_id').references(() => users.id, { onDelete: 'set null' }),
    /** 'customer' | 'shop': who wrote it down. */
    by: text('by').notNull().default('customer'),
    /** The slip of paper: whoever has its code sees this turn, and may give it back. */
    codeHash: text('code_hash'),
    codeSealed: text('code_sealed'),
    /** 'booked' | 'came' | 'missed' | 'cancelled' (by the shop) | 'dropped' (by whoever booked) */
    state: text('state').notNull().default('booked'),
    toldDayAt: timestamp('told_day_at', { withTimezone: true }),
    toldSoonAt: timestamp('told_soon_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('turn_bookings_day_idx').on(table.agendaId, table.startsAt),
    uniqueIndex('turn_bookings_code_key').on(table.codeHash),
    index('turn_bookings_phone_idx').on(table.phoneMark, table.startsAt),
    index('turn_bookings_customer_idx').on(table.customerUserId, table.startsAt),
  ],
);

/** Telephones that this shop takes no more turns from. */
export const turnRefusals = pgTable(
  'turn_refusals',
  {
    agendaId: uuid('agenda_id')
      .notNull()
      .references(() => turnAgendas.id, { onDelete: 'cascade' }),
    phoneMark: text('phone_mark').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.agendaId, table.phoneMark] })],
);
