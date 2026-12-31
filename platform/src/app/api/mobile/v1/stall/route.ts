import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users } from '@/server/db/schema';
import { errors } from '@/server/errors';
import { siteUrl } from '@/server/seo';
import { formatYayId } from '@/server/domains/identity/yay-id';
import { founderOf } from '@/server/domains/geography/lights';
import { dealCount } from '@/server/domains/mercadito/deals';
import { sellerListings } from '@/server/domains/mercadito/service';
import { OPEN_STATUSES } from '@/server/domains/mercadito/rules';
import { money } from '../money';
import { track } from '@/server/domains/trade/results';
import { forAnyone } from '../member';
import { memberByYayId } from '@/server/domains/safety/blocks';

export const dynamic = 'force-dynamic';

/**
 * "Mi Puesto": a seller's stall as anyone may see it, the same public facts
 * as their page on the website. `?id=` is a YAY ID; without it, the member's own.
 */
export const GET = forAnyone(async ({ request, userId, locale }) => {
  const asked = new URL(request.url).searchParams.get('id');
  const ownerId = asked ? (await memberByYayId(db(), asked))?.id : userId;
  if (!ownerId) throw asked ? errors.notFound('user') : errors.unauthenticated();
  const [owner] = await db().select({ name: users.displayName, yayId: users.yayId, since: users.createdAt, phoneVerifiedAt: users.phoneVerifiedAt, status: users.status }).from(users).where(eq(users.id, ownerId)).limit(1);
  if (!owner || (owner.status !== 'active' && ownerId !== userId)) throw errors.notFound('user');
  const [deals, founder, listings] = await Promise.all([dealCount(db(), ownerId), founderOf(db(), ownerId, locale), sellerListings(db(), ownerId, locale, { publicOnly: true })]);
  // A failed counter must never prevent a member from opening a stall.
  if (userId && userId !== ownerId) await track(userId, { kind: 'profile', subject: ownerId }).catch(() => undefined);
  const yayId = formatYayId(owner.yayId);
  const base = siteUrl();
  return {
    own: ownerId === userId,
    name: owner.name,
    yayId,
    since: owner.since.toISOString(),
    phoneVerified: owner.phoneVerifiedAt !== null,
    url: `${base}/members/${yayId}`,
    card: `/members/${yayId}/tarjeta`,
    deals,
    founder,
    items: listings
      .filter((item) => (OPEN_STATUSES as readonly string[]).includes(item.status))
      .map((item) => ({ id: item.id, title: item.title, price: money(item.priceMinor, item.currencyCode, locale), image: item.coverMediaId ? `${base}/media/${item.coverMediaId}` : null, reserved: item.status === 'reserved', town: item.placeName })),
  };
});
