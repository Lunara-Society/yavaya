import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './identity';

/**
 * A member's own AI at Yavaya (docs/CONNECT.md): the keys they made, and the
 * assistants they let in. No secret is here, only what each one hashes to.
 */

/** A key a member made for a program of theirs. */
export const connectKeys = pgTable(
  'connect_keys',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    keyHash: text('key_hash').notNull().unique(),
    /** How it ends, so that its owner can tell which one it is. */
    ending: text('ending').notNull(),
    scopes: text('scopes').array().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    /** Of a teacher's key (docs/roxi/SCHOOL.md): from here on it opens nothing. A member's has no end. */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [index('connect_keys_user_idx').on(table.userId)],
);

/** An assistant that introduced itself (RFC 7591). It is nobody yet: a member has to let it in. */
export const connectClients = pgTable('connect_clients', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  redirectUris: jsonb('redirect_uris').$type<string[]>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** One member let one assistant in. */
export const connectGrants = pgTable(
  'connect_grants',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    clientId: text('client_id')
      .notNull()
      .references(() => connectClients.id, { onDelete: 'cascade' }),
    /** claude, chatgpt or computer: told from where the answer goes, never from the name it gave itself. */
    host: text('host').notNull(),
    scopes: text('scopes').array().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    /** Empty until the assistant came to collect it. */
    connectedAt: timestamp('connected_at', { withTimezone: true }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [index('connect_grants_user_idx').on(table.userId), index('connect_grants_client_idx').on(table.clientId)],
);

/** What an assistant holds: the one-time code, a pass for an hour, and what renews it. */
export const connectTokens = pgTable(
  'connect_tokens',
  {
    hash: text('hash').primaryKey(),
    grantId: uuid('grant_id')
      .notNull()
      .references(() => connectGrants.id, { onDelete: 'cascade' }),
    /** code, access or refresh. */
    kind: text('kind').notNull(),
    /** Of a code only: where it was sent and the PKCE challenge it answers to. */
    redirectUri: text('redirect_uri'),
    challenge: text('challenge'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
  },
  (table) => [index('connect_tokens_grant_idx').on(table.grantId), index('connect_tokens_expiry_idx').on(table.expiresAt)],
);
