import 'server-only';
import { and, asc, desc, eq, gt, isNull, ne, or, sql, type SQL } from 'drizzle-orm';
import { db, type Executor } from '@/server/db/client';
import {
  users,
  locations,
  reputationScores,
  userProfiles,
  wantedRequests as requests,
  tradeQuotes as quotes,
} from '@/server/db/schema';
import { REPUTATION_RULES } from '@/config/business-rules';
import { apart } from '@/server/domains/safety/blocks';
import { formatYayId } from '@/server/domains/identity/yay-id';
import { statusKeyFor } from '@/server/domains/trust/shield';
import { siteUrl } from '@/server/seo';
import { seal } from '@/server/auth/sealed';
import { fail, id } from './rules';
import { active, liveAccount, shareClaims, shareURL } from './service';

const quoteFields = {
  q: quotes,
  name: users.displayName,
  yay: users.yayId,
  phone: userProfiles.whatsappE164,
  verified: users.identityVerifiedAt,
  score: reputationScores.score,
  trust: users.trustState,
};
async function readQuotes(ex: Executor, actor: string | null, where: SQL, take: number) {
  const rows = await ex
    .select(quoteFields)
    .from(quotes)
    .innerJoin(users, eq(users.id, quotes.sellerId))
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .leftJoin(reputationScores, eq(reputationScores.userId, users.id))
    .where(
      and(
        where,
        liveAccount,
        actor ? apart(actor, quotes.sellerId) : undefined,
        actor ? apart(actor, quotes.buyerId) : undefined,
      ),
    )
    .orderBy(desc(quotes.updatedAt), asc(quotes.id))
    .limit(take);
  return rows.map(({ q, name, yay, verified, score, phone, trust }) => {
    const seller = q.sellerId === actor;
    const expired = ['pending', 'changes'].includes(q.state) && q.expiresAt.getTime() <= Date.now();
    const canContact = !seller && ['accepted', 'scheduled', 'delivered', 'confirmed'].includes(q.state);
    const rating = score ?? REPUTATION_RULES.initialScore;
    return {
      id: q.id,
      requestId: q.requestId,
      seller,
      state: q.state,
      expired,
      title: q.title,
      description: q.description,
      feedback: q.feedback,
      currency: q.currency,
      lines: q.lines,
      totalMinor: q.totalMinor,
      revision: q.revision,
      delivery: q.delivery,
      expiresAt: q.expiresAt.toISOString(),
      scheduledAt: q.scheduledAt?.toISOString() ?? null,
      updatedAt: q.updatedAt.toISOString(),
      name,
      yay: formatYayId(yay),
      verified: !!verified,
      score: rating,
      trust: statusKeyFor({ status: 'active', trustState: trust, score: rating }),
      share: seller && !expired ? shareURL(q) : null,
      whatsapp:
        canContact && phone
          ? 'https://wa.me/' +
            phone.replace(/\D/g, '') +
            '?text=' +
            encodeURIComponent('Hola, te escribo por el pedido ' + q.title + ' en Yavaya.')
          : null,
      photos: q.photos.map(
        (mediaId) => siteUrl() + '/api/trade/photo?key=' + seal('trade-photo', { mediaId, id: q.id, revision: q.revision }, 3600),
      ),
    };
  });
}
export async function guestQuote(viewer: string | null, token: string) {
  const claims = shareClaims(token);
  const [row] = await readQuotes(
    db(),
    viewer,
    and(
      eq(quotes.id, claims.id),
      isNull(quotes.requestId),
      eq(quotes.revision, claims.revision),
      ne(quotes.state, 'withdrawn'),
      ne(quotes.state, 'declined'),
      or(
        isNull(quotes.buyerId),
        viewer ? eq(quotes.buyerId, viewer) : undefined,
        viewer ? eq(quotes.sellerId, viewer) : undefined,
      ),
    )!,
    1,
  );
  if (!row || row.expired) fail('access');
  return row;
}
export type QuoteView = Awaited<ReturnType<typeof guestQuote>>;
export async function tradeBoard(actor: string, params: URLSearchParams) {
  const ex = db();
  await active(ex, actor);
  const now = new Date(),
    focus = id.safeParse(params.get('focus')).data;
  const town = id.safeParse(params.get('town')).data;
  const category = params.get('category')?.slice(0, 32);
  const offset = Math.min(10000, Math.max(0, Math.floor(Number(params.get('offset')) || 0)));
  const text = params.get('q')?.slice(0, 64).trim();
  const fields = {
    id: requests.id,
    title: requests.title,
    details: requests.details,
    currency: requests.currency,
    budgetMinor: requests.budgetMinor,
    category: requests.category,
    town: locations.name,
    placeCode: locations.code,
    expiresAt: requests.expiresAt,
    closedAt: requests.closedAt,
  };
  const rows = (where: SQL, skip = 0) =>
    ex
      .select(fields)
      .from(requests)
      .innerJoin(locations, eq(requests.locationId, locations.id))
      .innerJoin(users, eq(requests.buyerId, users.id))
      .where(and(where, liveAccount, apart(actor, requests.buyerId)))
      .orderBy(desc(requests.createdAt), asc(requests.id))
      .limit(41)
      .offset(skip);
  const mine = or(eq(quotes.sellerId, actor), eq(quotes.buyerId, actor))!;
  const [page, personal, latest, selected, [profile]] = await Promise.all([
    rows(
      and(
        ne(requests.buyerId, actor),
        gt(requests.expiresAt, now),
        isNull(requests.closedAt),
        town ? eq(requests.locationId, town) : undefined,
        category ? sql`${requests.category}::text=${category}` : undefined,
        text ? sql`strpos(lower(${requests.title} || ' ' || ${requests.details}),lower(${text}))>0` : undefined,
      )!,
      offset,
    ),
    rows(eq(requests.buyerId, actor)),
    readQuotes(ex, actor, mine, 100),
    focus ? readQuotes(ex, actor, and(mine, eq(quotes.id, focus))!, 1) : [],
    ex
      .select({ phone: userProfiles.whatsappE164, town: userProfiles.locationId })
      .from(userProfiles)
      .where(eq(userProfiles.userId, actor)),
  ]);
  function format(list: typeof page, own: boolean) {
    return list.map((r) => ({
      ...r,
      own,
      expiresAt: r.expiresAt.toISOString(),
      closedAt: r.closedAt?.toISOString() ?? null,
      open: !r.closedAt && r.expiresAt > now,
    }));
  }
  return {
    offers: [...selected, ...latest.filter((q) => !selected.some((s) => s.id === q.id))],
    hasPhone: !!profile?.phone,
    locationId: profile?.town ?? null,
    requests: [...format(personal, true), ...format(page.slice(0, 40), false)],
    more: page.length > 40,
  };
}
export type BoardView = Awaited<ReturnType<typeof tradeBoard>>;
