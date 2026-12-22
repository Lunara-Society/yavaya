import 'server-only';
import { and, eq, inArray, or } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { sunriseWatchers, users } from '@/server/db/schema';
import { notify } from '@/server/domains/notifications/service';

/** What every piece of news about a sun shares: the switch it falls under, and where it leads. */
export const SUNRISE_NEWS = { category: 'sunrise', href: '/salud/buenos-dias' } as const;

/** Written into the news itself: whether its reader asked to be written to as well. Later there may be no row left to ask. */
export const mailMark = (byEmail: boolean): { mail: number } => ({ mail: byEmail ? 1 : 0 });

/**
 * Two people who no longer want to know of each other, or a member who is
 * leaving Yavaya: every sun between them goes (docs/SUNRISE.md). Whoever could
 * see one is told that they no longer can, and never why: from then on hearing
 * nothing means nothing, and they have to know it.
 *
 * On its own, away from the service, because blocks and account deletion call it
 * and the service itself asks about blocks.
 */
export async function closeSunrisesOf(tx: Executor, userId: string, withUserId?: string): Promise<void> {
  const seen = (owner: string, watcher: string) => and(eq(sunriseWatchers.ownerUserId, owner), eq(sunriseWatchers.watcherUserId, watcher));
  const gone = await tx
    .delete(sunriseWatchers)
    .where(withUserId ? or(seen(userId, withUserId), seen(withUserId, userId)) : eq(sunriseWatchers.ownerUserId, userId))
    .returning({ id: sunriseWatchers.id, ownerUserId: sunriseWatchers.ownerUserId, watcherUserId: sunriseWatchers.watcherUserId, byEmail: sunriseWatchers.byEmail });
  if (gone.length === 0) return;
  const owners = await tx.select({ id: users.id, name: users.displayName }).from(users).where(inArray(users.id, gone.map((pair) => pair.ownerUserId)));
  const nameOf = new Map(owners.map((owner) => [owner.id, owner.name]));
  await notify(
    tx,
    gone.map((pair) => ({
      ...SUNRISE_NEWS,
      userId: pair.watcherUserId,
      type: 'sunrise.ended',
      titleKey: 'sunrise.notify.ended',
      bodyKey: 'sunrise.notify.ended_body',
      params: { name: nameOf.get(pair.ownerUserId)!, ...mailMark(pair.byEmail) },
      dedupeKey: `sunrise-ended:${pair.id}`,
    })),
  );
}
