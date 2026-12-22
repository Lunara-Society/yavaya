import type { MessageKey } from '@/i18n';
import { db } from '@/server/db/client';
import { listNotifications, markAllRead, openNotification, unreadCount } from '@/server/domains/notifications/service';
import { forMember, textOf } from '../member';

export const dynamic = 'force-dynamic';

const LIST = 40;

/**
 * The member's alerts, in their language. The app asks for them when it opens
 * and, with the member's permission, from time to time while it is closed
 * (app-next/src/alerts), and shows the new ones on the phone.
 */
export const GET = forMember(async ({ userId, t }) => {
  const [items, unread] = await Promise.all([listNotifications(db(), userId, LIST), unreadCount(db(), userId)]);
  return {
    unread,
    items: items.map((item) => ({
      id: item.id,
      title: t(item.titleKey as MessageKey, item.params),
      body: item.bodyKey ? t(item.bodyKey as MessageKey, item.params) : null,
      category: item.category,
      path: item.href,
      read: item.read,
      at: item.createdAt.toISOString(),
    })),
  };
});

/** { id } opens one; { all: true } reads them all. */
export const POST = forMember(async ({ userId, body }) => {
  if (body.all === true) return markAllRead(db(), userId);
  return { path: await openNotification(db(), { userId, id: textOf(body.id) }) };
});
