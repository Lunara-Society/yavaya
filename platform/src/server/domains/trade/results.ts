import 'server-only';
import { and, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/server/db/client';
import {
  locations,
  users,
  userProfiles,
  tradeEvents as events,
  tradeQuotes as quotes,
  wantedRequests as wants,
  goOrders,
  goStores,
  mercaditoListings as listings,
  mercaditoDeals as deals,
} from '@/server/db/schema';
import { signalHash } from '@/server/security/crypto';
import { apart } from '@/server/domains/safety/blocks';
import { consumeRateLimit } from '@/server/security/rate-limit';
import { active, liveAccount } from './service';
import { DAY, dayInManagua, id } from './rules';

const eventInput = z.object({ kind: z.enum(['view', 'whatsapp', 'profile']), subject: id, visitor: id.optional() });
export async function track(actor: string | null, raw: unknown, anonymousKey?: string) {
  const parsed = eventInput.safeParse(raw);
  if (!parsed.success) return;
  const { kind, subject, visitor } = parsed.data;
  if (!actor && (!visitor || !anonymousKey || kind === 'whatsapp')) return;
  const ex = db(),
    day = dayInManagua(new Date());
  if (actor) await active(ex, actor);
  if (
    !(await consumeRateLimit(ex, { bucket: 'trade_interaction', limit: 180, windowSeconds: 600 }, actor || anonymousKey!)).allowed
  )
    return;
  const [owner] =
    kind === 'profile'
      ? await ex
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.id, subject), liveAccount, actor ? apart(actor, users.id) : undefined))
      : await ex
          .select({ id: users.id })
          .from(listings)
          .innerJoin(users, eq(users.id, listings.sellerUserId))
          .where(
            and(
              eq(listings.id, subject),
              liveAccount,
              actor ? apart(actor, users.id) : undefined,
              sql`not exists (select 1 from demo_content d where d.subject_type='mercadito_listing' and d.subject_id=${listings.id}::text)`,
              inArray(listings.status, kind === 'view' ? ['reserved', 'published', 'sold'] : ['reserved', 'published']),
            ),
          );
  if (!owner || actor === owner.id) return;
  await ex
    .insert(events)
    .values({
      kind,
      subject,
      day,
      sellerId: owner.id,
      visitor: signalHash('trade-day', day + ':' + owner.id + ':' + subject + ':' + kind + ':' + (actor ?? 'guest:' + visitor)),
    })
    .onConflictDoNothing();
}

export async function results(actor: string, params: URLSearchParams, now = new Date()) {
  const ex = db();
  await active(ex, actor);
  const days = params.get('days') === '7' ? 7 : params.get('days') === '90' ? 90 : 30;
  const start = dayInManagua(new Date(now.getTime() - (days - 1) * DAY));
  const from = new Date(start + 'T00:00:00-06:00'),
    prior = new Date(from.getTime() - days * DAY);
  const [profile] = await ex.select({ place: userProfiles.locationId }).from(userProfiles).where(eq(userProfiles.userId, actor));
  const town = id.safeParse(params.get('town')).data || profile?.place;
  const [activity, [accepted], sales, orders, demand, products, [met], locality] = await Promise.all([
    ex
      .select({ kind: events.kind, count: sql<number>`count(*)::int` })
      .from(events)
      .where(and(eq(events.sellerId, actor), gte(events.day, start)))
      .groupBy(events.kind),
    ex
      .select({ n: sql<number>`count(*)::int` })
      .from(quotes)
      .where(and(eq(quotes.sellerId, actor), gte(quotes.acceptedAt, from))),
    ex
      .select({ currency: quotes.currency, total: quotes.totalMinor, customer: quotes.buyerId, lines: quotes.lines })
      .from(quotes)
      .where(and(eq(quotes.sellerId, actor), eq(quotes.state, 'confirmed'), gte(quotes.confirmedAt, from))),
    ex
      .select({
        currency: goOrders.currency,
        total: goOrders.subtotalMinor,
        customer: goOrders.customerUserId,
        lines: goOrders.lines,
      })
      .from(goOrders)
      .innerJoin(goStores, eq(goStores.id, goOrders.storeId))
      .where(
        and(
          eq(goStores.ownerUserId, actor),
          eq(goOrders.status, 'delivered'),
          gte(goOrders.deliveredAt, from),
          ne(goOrders.customerUserId, actor),
          sql`not exists (select 1 from demo_content d where d.subject_id in (${goOrders.id}::text,${goStores.id}::text,${goOrders.customerUserId}::text))`,
        ),
      ),
    // Only opt-in public requests, never search history. Suppress small groups.
    ex
      .select({
        category: wants.category,
        current: sql<number>`count(*) filter(where ${wants.createdAt} >= ${from.toISOString()})::int`,
        previous: sql<
          number | null
        >`case when count(distinct ${wants.buyerId}) filter(where ${wants.createdAt} < ${from.toISOString()}) >= 3 then count(*) filter(where ${wants.createdAt} < ${from.toISOString()})::int end`,
      })
      .from(wants)
      .innerJoin(users, eq(users.id, wants.buyerId))
      .where(
        and(
          gte(wants.createdAt, prior),
          ne(wants.buyerId, actor),
          liveAccount,
          apart(actor, wants.buyerId),
          town ? eq(wants.locationId, town) : undefined,
        ),
      )
      .groupBy(wants.category)
      .having(sql`count(distinct ${wants.buyerId}) filter(where ${wants.createdAt} >= ${from.toISOString()})>=3`),
    ex
      .select({
        title: listings.title,
        views: sql<number>`count(*) filter(where ${events.kind}='view')::int`,
        clicks: sql<number>`count(*) filter(where ${events.kind}='whatsapp')::int`,
      })
      .from(events)
      .innerJoin(listings, eq(listings.id, events.subject))
      .where(and(eq(events.sellerId, actor), gte(events.day, start)))
      .groupBy(listings.id)
      .orderBy(sql`count(*) filter(where ${events.kind}='whatsapp') desc,count(*) desc`)
      .limit(5),
    ex
      .select({ n: sql<number>`count(*)::int` })
      .from(deals)
      .where(and(eq(deals.sellerUserId, actor), gte(deals.doneAt, from))),
    town ? ex.select({ name: locations.name }).from(locations).where(eq(locations.id, town)) : [],
  ]);
  const counts = new Map(activity.map((a) => [a.kind, a.count]));
  const totals = new Map<string, number>(),
    buyers = new Map<string, number>(),
    units = new Map<string, number>();
  for (const sale of [...sales, ...orders]) {
    totals.set(sale.currency, (totals.get(sale.currency) ?? 0) + sale.total);
    if (sale.customer) buyers.set(sale.customer, (buyers.get(sale.customer) ?? 0) + 1);
    for (const l of sale.lines) {
      const name = l.name.trim().toLocaleLowerCase('es');
      units.set(name, (units.get(name) ?? 0) + l.quantity);
    }
  }
  return {
    days,
    start,
    profile: counts.get('profile') ?? 0,
    views: counts.get('view') ?? 0,
    whatsapp: counts.get('whatsapp') ?? 0,
    accepted: accepted?.n ?? 0,
    sales: sales.length + orders.length,
    quotes: sales.length,
    orders: orders.length,
    meetings: met?.n ?? 0,
    revenue: [...totals].map(([currency, minor]) => ({ currency, minor })),
    repeat: [...buyers.values()].filter((n) => n > 1).length,
    top: [...units]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, quantity]) => ({ name, quantity })),
    products,
    town: locality[0]?.name ?? null,
    demand: demand.sort((a, b) => b.current - a.current),
  };
}
export type Results = Awaited<ReturnType<typeof results>>;
