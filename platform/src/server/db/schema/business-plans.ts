import { bigint, boolean, date, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './identity';

/**
 * "Planes para negocios" (docs/PLANS-BUSINESS.md): a business that Yavaya's people look after. The name of who runs it, the telephone
 * and the note of the team are sealed. Days are those of Nicaragua's calendar.
 */
export const businessClients = pgTable(
  'business_clients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Their account, when they asked from one. */
    ownerUserId: uuid('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
    /** Who of the team wrote them down. Null: they asked by themselves. */
    broughtByUserId: uuid('brought_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    /** What it sells, in their words. */
    what: text('what').notNull(),
    town: text('town').notNull(),
    personSealed: text('person_sealed'),
    phoneSealed: text('phone_sealed'),
    /** To see that the same telephone asks twice, without reading it. */
    phoneMark: text('phone_mark'),
    noteSealed: text('note_sealed'),
    /** The address of their own page, which nobody can guess. */
    codeSealed: text('code_sealed').notNull(),
    codeHash: text('code_hash').notNull(),
    /** 'asked' | 'accepted' | 'free' | 'paying' | 'ended' | 'discarded' */
    state: text('state').notNull().default('asked'),
    /** 'founder' | 'normal' | 'plus' */
    plan: text('plan').notNull().default('founder'),
    /** Fixed when they accept: a price that changes later is not theirs. */
    priceMinor: bigint('price_minor', { mode: 'number' }),
    currencyCode: text('currency_code').notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    /** Whether Yavaya may show their business in its own publicity. */
    mayShow: boolean('may_show').notNull().default(false),
    /** Their page on Yavaya, once it is published. */
    link: text('link'),
    publishedOn: date('published_on', { mode: 'string' }),
    freeUntil: date('free_until', { mode: 'string' }),
    askOn: date('ask_on', { mode: 'string' }),
    /** The day that somebody of the team asked them. */
    askedOn: date('asked_on', { mode: 'string' }),
    /** 'yes' | 'no' */
    answer: text('answer'),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    paidFrom: date('paid_from', { mode: 'string' }),
    paidUntil: date('paid_until', { mode: 'string' }),
    /** Until when their price does not go up. */
    priceUntil: date('price_until', { mode: 'string' }),
    endedOn: date('ended_on', { mode: 'string' }),
    /** The page of the payment company where they are registering their card, while it is not finished. */
    cardSession: text('card_session'),
    /** What charges them each month. It is taken away when nothing can be charged any more. */
    cardSubscription: text('card_subscription'),
    cardOn: timestamp('card_on', { withTimezone: true }),
    /** The day of the next charge. Until their page is published it moves, so that no free day is lost. */
    chargeOn: date('charge_on', { mode: 'string' }),
    /** The last charge did not go through. */
    cardTrouble: boolean('card_trouble').notNull().default(false),
    /** The e-mail that they gave with the card: for the date of the first charge, and what was charged. */
    emailSealed: text('email_sealed'),
    /** The day of the charge that they were already told of. */
    warnedFor: date('warned_for', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('business_clients_code_key').on(table.codeHash), index('business_clients_state_idx').on(table.state, table.askOn), index('business_clients_phone_idx').on(table.phoneMark)],
);

/** What was done for them: an image, a video, a change, a week among the featured. */
export const businessWork = pgTable(
  'business_work',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => businessClients.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    doneOn: date('done_on', { mode: 'string' }).notNull(),
    byUserId: uuid('by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('business_work_client_idx').on(table.clientId, table.doneOn)],
);

/** What was paid: with the card, or received by a person by hand or by transfer. This is the receipt. */
export const businessPayments = pgTable(
  'business_payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The number on the receipt. */
    number: integer('number').generatedAlwaysAsIdentity().notNull(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => businessClients.id, { onDelete: 'restrict' }),
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    currencyCode: text('currency_code').notNull(),
    /** 'card' | 'cash' | 'transfer' */
    method: text('method').notNull(),
    receivedOn: date('received_on', { mode: 'string' }).notNull(),
    coversFrom: date('covers_from', { mode: 'string' }).notNull(),
    coversUntil: date('covers_until', { mode: 'string' }).notNull(),
    receivedByUserId: uuid('received_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    /** Given back or written down by mistake. The number stays. */
    voidedAt: timestamp('voided_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('business_payments_client_idx').on(table.clientId, table.coversFrom), uniqueIndex('business_payments_number_key').on(table.number)],
);
