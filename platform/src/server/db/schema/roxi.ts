import { boolean, bigserial, index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './identity';

/**
 * Roxi's plans, credits, connections and the things a member asks her to keep.
 *
 * Plain text columns hold the closed vocabularies (plan, status, kind) and are
 * checked in the service: these tables are Roxi's alone and change with her.
 */

/** A member's plan. No row: Free. */
export const roxiSubscriptions = pgTable('roxi_subscriptions', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  /** 'pro' | 'max'. */
  plan: text('plan').notNull(),
  /** 'active' | 'canceling' (runs to period end) | 'ended'. */
  status: text('status').notNull(),
  /** 'payment' (Stripe) or 'admin' (an administrator trying the plan; never billed). */
  source: text('source').notNull(),
  providerSubscriptionId: text('provider_subscription_id'),
  /** A Pro subscription replaced by an upgrade to Max, still to be cancelled at Stripe (upkeep does it). */
  replacedSubscriptionId: text('replaced_subscription_id'),
  periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
  periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Credit balances: a cache of the ledger below, updated in the same
 * transaction as every entry. Plan credits may go below zero (a conversation
 * is never cut off mid-sentence); purchased credits never do.
 */
export const roxiCreditAccounts = pgTable('roxi_credit_accounts', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  planCredits: integer('plan_credits').notNull().default(0),
  /** Which grant the plan credits belong to ("free:2026-11", "pro:sub_…:1733000000"); a new key resets them. */
  planPeriodKey: text('plan_period_key').notNull().default(''),
  purchasedCredits: integer('purchased_credits').notNull().default(0),
  purchasedExpiresAt: timestamp('purchased_expires_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Every credit movement. `(user, reason, reference)` is unique: the same conversation or payment is never counted twice. */
export const roxiCreditLedger = pgTable(
  'roxi_credit_ledger',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Signed: grants positive, use negative. */
    planDelta: integer('plan_delta').notNull().default(0),
    purchasedDelta: integer('purchased_delta').notNull().default(0),
    /** 'grant' | 'reset' | 'purchase' | 'conversation' | 'connector' | 'expiry' | 'carry'. */
    reason: text('reason').notNull(),
    reference: text('reference').notNull(),
    planAfter: integer('plan_after').notNull(),
    purchasedAfter: integer('purchased_after').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('roxi_credit_ledger_once').on(table.userId, table.reason, table.reference), index('roxi_credit_ledger_user_idx').on(table.userId, table.createdAt)],
);

/** One conversation opened through /api/roxi/start, metered from ElevenLabs once it has ended. */
export const roxiConversations = pgTable(
  'roxi_conversations',
  {
    conversationId: text('conversation_id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** 'open' | 'metered' | 'unmetered' (ElevenLabs never reported it). */
    status: text('status').notNull().default('open'),
    costUsd: numeric('cost_usd', { precision: 12, scale: 6 }),
    credits: integer('credits'),
    durationSeconds: integer('duration_seconds'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    meteredAt: timestamp('metered_at', { withTimezone: true }),
    /** The member asked Roxi to forget everything: the written conversation is to be deleted at ElevenLabs too. */
    eraseRequestedAt: timestamp('erase_requested_at', { withTimezone: true }),
    /** ElevenLabs confirmed it is gone (or had already deleted it). */
    erasedAt: timestamp('erased_at', { withTimezone: true }),
  },
  (table) => [index('roxi_conversations_open_idx').on(table.status, table.startedAt), index('roxi_conversations_user_idx').on(table.userId, table.startedAt)],
);

/** A tool the member connected to Roxi: their Google account, an MCP server, an API. */
export const roxiConnections = pgTable(
  'roxi_connections',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** 'google' | 'mcp' | 'api'. */
    kind: text('kind').notNull(),
    label: text('label').notNull(),
    /** Non-secret settings: the server address, the scopes granted, the Google address. */
    config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
    /** The secret (token, key, refresh token), sealed with ROXI_KEY. Null when the service needs none. */
    secretSealed: text('secret_sealed'),
    /** 'active' | 'error'. */
    status: text('status').notNull().default('active'),
    lastError: text('last_error'),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('roxi_connections_user_idx').on(table.userId)],
);

/**
 * What a member asked Roxi to keep: goals, reminders, the day's tasks, good
 * moments and things to remember. The text is sealed with ROXI_KEY; only
 * what scheduling needs (kind, due time, repeat, done) is in clear.
 */
export const roxiItems = pgTable(
  'roxi_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** 'goal' | 'reminder' | 'task' | 'moment' | 'fact'. */
    kind: text('kind').notNull(),
    /** Sealed JSON: { title, detail?, … }. */
    bodySealed: text('body_sealed').notNull(),
    /**
     * Health, money, faith, or anything the member marked. In clear because
     * every list has to leave it out without opening it; what it says stays
     * sealed. Private things show only on /roxi/memory, behind the member's
     * PIN when there is one.
     */
    private: boolean('private').notNull().default(false),
    dueAt: timestamp('due_at', { withTimezone: true }),
    /** 'none' | 'weekly' | 'monthly' | 'yearly'. */
    repeat: text('repeat').notNull().default('none'),
    /** For a task: the local day it belongs to (YYYY-MM-DD). */
    day: text('day'),
    doneAt: timestamp('done_at', { withTimezone: true }),
    notifiedAt: timestamp('notified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('roxi_items_user_idx').on(table.userId, table.kind), index('roxi_items_due_idx').on(table.dueAt)],
);

/** A member's shopping list (docs/roxi/LIST.md): one each, sealed, the same on all of their telephones. `version` tells whether somebody wrote on it in the meantime. */
export const roxiLists = pgTable('roxi_lists', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  bodySealed: text('body_sealed').notNull(),
  version: integer('version').notNull().default(1),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * What the member allowed Roxi to remember (docs/roxi/MEMORY.md), and the PIN
 * on their private things. No row: nobody has been asked, and Roxi asks each
 * time. Two permissions, because health, money and faith need their own
 * express yes; each keeps when it was given and which wording was on screen.
 */
export const roxiMemorySettings = pgTable('roxi_memory_settings', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  /** Keep what the member tells her without asking each time. */
  general: boolean('general').notNull().default(false),
  generalAt: timestamp('general_at', { withTimezone: true }),
  /** The same for health, money and faith. Never on without the general one. */
  sensitive: boolean('sensitive').notNull().default(false),
  sensitiveAt: timestamp('sensitive_at', { withTimezone: true }),
  /** The version of the text the member answered (ROXI_MEMORY_RULES.wording). */
  wording: text('wording').notNull(),
  /** scrypt, like a password. Null: no PIN. */
  pinHash: text('pin_hash'),
  /** The one sign-in that opened the private things, and until when. */
  openSessionId: uuid('open_session_id'),
  openUntil: timestamp('open_until', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * The people in a member's "libreta del fiado" (docs/roxi/ROADMAP.md, item 3):
 * the neighbours who buy on credit. Their name and phone are the member's
 * notes about someone else, so both are sealed with ROXI_KEY; only the member
 * who wrote them can read them. Debts are entries in the business ledger that
 * point here, so "who owes me and how much" groups by this id. An id rather
 * than a keyed hash of the name: it survives a key rotation, and the row holds
 * the phone the reminder goes to.
 */
export const roxiFiadoPeople = pgTable(
  'roxi_fiado_people',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    nameSealed: text('name_sealed').notNull(),
    /** Sealed digits with the country prefix (e.g. 50588887777), for a WhatsApp reminder the member sends. */
    phoneSealed: text('phone_sealed'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('roxi_fiado_people_user_idx').on(table.userId)],
);

/**
 * "Encuentro seguro" (docs/roxi/ROADMAP.md, item 4): the one person a member
 * chose to tell when they go to meet a stranger from Yavaya. The member's
 * note about someone else, so it is sealed with ROXI_KEY and read only by the
 * member. Yavaya never writes to this person: the member's own WhatsApp does,
 * when they press send.
 */
export const roxiTrustedContacts = pgTable('roxi_trusted_contacts', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  nameSealed: text('name_sealed').notNull(),
  /** Sealed digits with the country prefix (e.g. 50588887777). */
  phoneSealed: text('phone_sealed').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * The small-business ledger Roxi keeps for a member (ideas 21 and 33): sales,
 * stock bought, other expenses, and money owed either way. Amounts are in
 * clear so totals are plain arithmetic in the database, never a model's
 * guess; the note (who, what) is sealed. A correction voids an entry and
 * keeps it in the history.
 */
export const roxiBusinessEntries = pgTable(
  'roxi_business_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** 'sale' | 'stock' | 'expense' | 'owed_to_me' | 'paid_to_me' | 'i_owe' | 'i_paid'. */
    kind: text('kind').notNull(),
    amountMinor: integer('amount_minor').notNull(),
    /** For a sale, what the goods sold cost, when the member knows it. */
    costMinor: integer('cost_minor'),
    currency: text('currency').notNull(),
    occurredOn: text('occurred_on').notNull(),
    noteSealed: text('note_sealed'),
    /** For owed_to_me and paid_to_me: who, in the libreta del fiado. Forgetting the person removes their entries. */
    personId: uuid('person_id').references(() => roxiFiadoPeople.id, { onDelete: 'cascade' }),
    voidedAt: timestamp('voided_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('roxi_business_entries_user_idx').on(table.userId, table.occurredOn), index('roxi_business_entries_person_idx').on(table.personId)],
);

/**
 * A listing Roxi drafted with a member and they have not published yet
 * (docs/roxi/FLAGSHIP.md): what she wrote, and the photos they sent her.
 *
 * Kept on the server so it survives a closed tab and opens on another
 * device, and so a draft started on WhatsApp can be finished on the site.
 * One per member and form: a new draft replaces the one before.
 *
 * The id is also the id the listing will have, which is what makes
 * publishing it twice (two tabs, two devices, a retried tap) publish once.
 *
 * The words are in clear, like the listing they become; the photos are
 * private media (purpose `roxi_draft`) served only to their owner until
 * they are published. A draft goes when it is published, discarded, or
 * when `expires_at` passes (the `roxi-upkeep` job).
 */
export const roxiDrafts = pgTable(
  'roxi_drafts',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** 'mercadito_listing' today. */
    form: text('form').notNull(),
    /** The form's fields by name, as the form takes them (title, description, price, category, condition, locationId). */
    fields: jsonb('fields').$type<Record<string, string>>().notNull(),
    /** The draft's photos (media ids), in order. */
    photoIds: jsonb('photo_ids').$type<string[]>().notNull().default([]),
    /** 'web' | 'whatsapp': where the draft was made. */
    source: text('source').notNull().default('web'),
    /** When the member first opened the filled-in form from it. */
    openedAt: timestamp('opened_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [uniqueIndex('roxi_drafts_user_form_key').on(table.userId, table.form), index('roxi_drafts_expires_idx').on(table.expiresAt)],
);

/**
 * Roxi's brain (docs/roxi/BRAIN.md): the way to the free AI, given by the founder on /admin/cerebro. The key is sealed
 * with ROXI_KEY and never read back to the page. The account's number is no secret, but it is nobody else's business:
 * it is only shown shortened. One row for the whole of Yavaya.
 */
export const roxiMind = pgTable('roxi_mind', {
  ownerUserId: uuid('owner_user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  accountId: text('account_id').notNull(),
  keySealed: text('key_sealed').notNull(),
  /** Off: she answers as before, and nothing leaves Yavaya. */
  open: boolean('open').notNull().default(true),
  savedAt: timestamp('saved_at', { withTimezone: true }).notNull().defaultNow(),
});

/** What the brain has used of each day's free allowance (UTC, like the provider's). Numbers only: never who asked nor what. */
export const roxiMindDays = pgTable('roxi_mind_days', {
  day: text('day').primaryKey(),
  /** Reserved before asking and corrected after, so two questions at once can never go past the stop together. */
  neurons: integer('neurons').notNull().default(0),
  answers: integer('answers').notNull().default(0),
  failures: integer('failures').notNull().default(0),
});

/**
 * What a teacher taught Roxi (docs/roxi/SCHOOL.md): answers and recipes that are for everybody, and a list of what the
 * teacher can do. Nothing here is about a person, and nothing is said to anybody before the founder published it.
 */
export const roxiLessons = pgTable(
  'roxi_lessons',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull().unique(),
    /** answer, recipe or ability. */
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    /** The lesson as it was checked (school/lesson.ts). */
    body: jsonb('body').notNull(),
    /** ready: it passed. look: somebody has to look at what `look` says. on: she uses it. noted: an ability, only to be read. */
    state: text('state').notNull(),
    look: text('look').array().notNull().default([]),
    /** How many times she used it. Never who, nor what they wrote. */
    uses: integer('uses').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
  },
  (table) => [index('roxi_lessons_state_idx').on(table.state)],
);

/** What basic things cost, by official sources (docs/roxi/PRICES.md): one row for each thing, place and month. Nothing here comes from members. */
export const foodPrices = pgTable(
  'food_prices',
  {
    country: text('country').notNull(),
    food: text('food').notNull(),
    kind: text('kind').notNull(),
    /** 'country', or the city as the source writes it. */
    place: text('place').notNull(),
    month: text('month').notNull(),
    unit: text('unit').notNull(),
    /** In cents. */
    amount: integer('amount').notNull(),
    currency: text('currency').notNull(),
    source: text('source').notNull(),
    origin: text('origin').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.country, table.food, table.kind, table.place, table.month] }), index('food_prices_country_month_idx').on(table.country, table.month)],
);
/** When each source was last asked, and how it went: so that one that does not answer is not asked again every fifteen minutes. */
export const foodPriceSources = pgTable('food_price_sources', {
  source: text('source').primaryKey(),
  checkedAt: timestamp('checked_at', { withTimezone: true }).notNull(),
  ok: boolean('ok').notNull(),
  note: text('note').notNull(),
});
