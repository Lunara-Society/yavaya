import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './identity';

/** The monthly pass to our own 3D studio (docs/STUDIO-3D.md): who pays for it, and until when it is paid. What they make is not here: it never leaves their telephone. */
export const studioPasses = pgTable(
  'studio_passes',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** active, canceling (it lasts to its end) or ended. */
    status: text('status').notNull(),
    providerSubscriptionId: text('provider_subscription_id').notNull(),
    periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
    periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('studio_passes_due_idx').on(table.status, table.periodEnd)],
);
