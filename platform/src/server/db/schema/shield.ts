import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

/**
 * "El escudo de todos" (docs/roxi/SHIELD.md): suspicious messages that several people brought to Roxi. Neither the message nor
 * who brought it is here: `marks` are numbers of its words, sealed with a key of the server, and `who` is sealed together with
 * the message, so that two of the same person cannot be told to be of the same one. All of it is erased after a month.
 */
export const shieldMessages = pgTable(
  'shield_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    marks: text('marks').array().notNull(),
    /** Where its link leads, sealed too. */
    site: text('site'),
    /** What it tries: 'parcel', 'prize'… (scam.ts), or null when she saw no sign in it. */
    kind: text('kind'),
    lastAt: timestamp('last_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('shield_messages_marks_idx').using('gin', table.marks), index('shield_messages_site_idx').on(table.site), index('shield_messages_last_idx').on(table.lastAt)],
);

export const shieldPeople = pgTable(
  'shield_people',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    messageId: uuid('message_id')
      .notNull()
      .references(() => shieldMessages.id, { onDelete: 'cascade' }),
    who: text('who').notNull(),
    /** What they answered that it asks for: 'money' | 'code' | 'nothing'. */
    told: text('told'),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('shield_people_once_key').on(table.messageId, table.who), index('shield_people_at_idx').on(table.at)],
);
