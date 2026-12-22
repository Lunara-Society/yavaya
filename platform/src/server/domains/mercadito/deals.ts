import 'server-only';
import { and, eq, gt, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Executor } from '@/server/db/client';
import { mercaditoDeals, mercaditoListings, users } from '@/server/db/schema';
import { DEAL_RULES } from '@/config/business-rules';
import { DomainError, errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { areBlocked } from '@/server/domains/safety/blocks';
import { notify } from '@/server/domains/notifications/service';
import { formatYayId } from '@/server/domains/identity/yay-id';
import { RATE_LIMITS, consumeRateLimit } from '@/server/security/rate-limit';
import { generateToken, sha256 } from '@/server/security/crypto';
import { OPEN_STATUSES } from './rules';

/**
 * "Trato hecho": the seller shows a code on their phone, the buyer scans it
 * standing in front of them, and Yavaya knows two people really met over
 * this listing. Each can then say, once, whether it went well.
 *
 * No money passes through here, and nothing is guaranteed: it is a count of
 * meetings and of good words, which cannot be written from home.
 */

const MINUTE_MS = 60_000;
/** What `generateToken` writes: URL-safe letters and digits. Matches "aZ9_-x"; rejects "a b" and "../". Try it: https://regex101.com/?regex=%5E%5BA-Za-z0-9_-%5D%7B16%2C80%7D%24 */
const TOKEN = /^[A-Za-z0-9_-]{16,80}$/;

export type OpenedDeal = { token: string; expiresAt: string; title: string };

/** A code for the person in front of the seller. Older unused codes for the same thing stop working. */
export async function openDeal(tx: Executor, sellerId: string, listingId: string): Promise<OpenedDeal> {
  const [listing] = await tx
    .select({ id: mercaditoListings.id, title: mercaditoListings.title, status: mercaditoListings.status })
    .from(mercaditoListings)
    .where(and(sql`${mercaditoListings.id}::text = ${listingId}`, eq(mercaditoListings.sellerUserId, sellerId)))
    .limit(1);
  if (!listing) throw errors.notFound('mercadito_listing');
  if (!(OPEN_STATUSES as readonly string[]).includes(listing.status)) throw errors.conflict('deal.error.closed');
  await tx.delete(mercaditoDeals).where(and(eq(mercaditoDeals.listingId, listing.id), isNull(mercaditoDeals.doneAt)));
  const token = generateToken(24);
  const expiresAt = new Date(Date.now() + DEAL_RULES.codeMinutes * MINUTE_MS);
  await tx.insert(mercaditoDeals).values({ listingId: listing.id, sellerUserId: sellerId, tokenHash: sha256(token), expiresAt });
  return { token, expiresAt: expiresAt.toISOString(), title: listing.title };
}

/** Counted outside the transaction it protects, so a refused try still counts. */
export async function countDealTry(executor: Executor, userId: string, what: 'open' | 'scan'): Promise<void> {
  const rate = await consumeRateLimit(executor, what === 'open' ? RATE_LIMITS.dealCode : RATE_LIMITS.dealScan, userId);
  if (!rate.allowed) throw new DomainError('rate_limited', 'deal.error.wait');
}

/** The buyer scanned it: the deal is done. */
export async function closeDeal(tx: Executor, buyerId: string, token: unknown): Promise<{ id: string; title: string; seller: string }> {
  if (typeof token !== 'string' || !TOKEN.test(token)) throw errors.validation('deal.error.code');
  const [deal] = await tx.select().from(mercaditoDeals).where(eq(mercaditoDeals.tokenHash, sha256(token))).for('update').limit(1);
  if (!deal || (deal.doneAt === null && deal.expiresAt.getTime() < Date.now())) throw errors.validation('deal.error.code');
  if (deal.sellerUserId === buyerId) throw errors.validation('deal.error.own');
  if (deal.doneAt && deal.buyerUserId !== buyerId) throw errors.validation('deal.error.code');
  const [facts] = await tx
    .select({ title: mercaditoListings.title, seller: users.displayName, status: users.status })
    .from(mercaditoListings)
    .innerJoin(users, eq(users.id, mercaditoListings.sellerUserId))
    .where(eq(mercaditoListings.id, deal.listingId))
    .limit(1);
  if (!facts || (await areBlocked(tx, deal.sellerUserId, buyerId))) throw errors.validation('deal.error.code');
  const answer = { id: deal.id, title: facts.title, seller: facts.seller };
  // The same phone scanning twice gets the same answer.
  if (deal.doneAt) return answer;
  const [buyer] = await tx.select({ name: users.displayName, status: users.status }).from(users).where(eq(users.id, buyerId)).limit(1);
  if (buyer?.status !== 'active') throw new DomainError('forbidden', 'deal.error.account');
  const [before] = await tx.select({ id: mercaditoDeals.id }).from(mercaditoDeals).where(and(eq(mercaditoDeals.listingId, deal.listingId), eq(mercaditoDeals.buyerUserId, buyerId))).limit(1);
  if (before) throw errors.conflict('deal.error.again');
  await tx.update(mercaditoDeals).set({ buyerUserId: buyerId, doneAt: new Date() }).where(eq(mercaditoDeals.id, deal.id));
  await recordAudit(tx, { actorType: 'user', actorUserId: buyerId, action: 'mercadito.deal_done', subjectType: 'mercadito_listing', subjectId: deal.listingId, district: 'mercadito', metadata: { deal: deal.id } });
  await notify(tx, [{ userId: deal.sellerUserId, category: 'districts', type: 'deal.done', titleKey: 'notify.deal.done', params: { name: buyer.name, title: facts.title }, href: '/mercadito/mis-anuncios', dedupeKey: `deal.done:${deal.id}`, subjectId: deal.id }]);
  return answer;
}

/** One word from each side, once: it went well, or it did not. */
export async function rateDeal(tx: Executor, userId: string, params: { dealId: string; good: unknown }): Promise<void> {
  if (typeof params.good !== 'boolean') throw errors.validation('deal.error.code');
  const [deal] = await tx.select().from(mercaditoDeals).where(and(sql`${mercaditoDeals.id}::text = ${params.dealId}`, isNotNull(mercaditoDeals.doneAt))).for('update').limit(1);
  if (!deal || (deal.sellerUserId !== userId && deal.buyerUserId !== userId)) throw errors.notFound('mercadito_deal');
  const selling = deal.sellerUserId === userId;
  if ((selling ? deal.sellerSays : deal.buyerSays) !== null) throw errors.conflict('deal.error.said');
  await tx.update(mercaditoDeals).set(selling ? { sellerSays: params.good } : { buyerSays: params.good }).where(eq(mercaditoDeals.id, deal.id));
}

export type DealCount = { done: number; good: number };

/** Real deals of one member, and how many of the other sides said it went well. */
export async function dealCount(executor: Executor, userId: string): Promise<DealCount> {
  const [row] = await executor
    .select({
      done: sql<number>`count(*)::int`,
      good: sql<number>`(count(*) filter (where (${mercaditoDeals.sellerUserId} = ${userId} and ${mercaditoDeals.buyerSays}) or (${mercaditoDeals.buyerUserId} = ${userId} and ${mercaditoDeals.sellerSays})))::int`,
    })
    .from(mercaditoDeals)
    .where(and(isNotNull(mercaditoDeals.doneAt), or(eq(mercaditoDeals.sellerUserId, userId), eq(mercaditoDeals.buyerUserId, userId))));
  return { done: Number(row?.done ?? 0), good: Number(row?.good ?? 0) };
}

export type DealToRate = { id: string; title: string; other: string; otherYayId: string; at: string; role: 'seller' | 'buyer' };

/** The deals this member has not said a word about yet, newest first. */
export async function dealsToRate(executor: Executor, userId: string): Promise<DealToRate[]> {
  const seller = alias(users, 'deal_seller');
  const buyer = alias(users, 'deal_buyer');
  const rows = await executor
    .select({ id: mercaditoDeals.id, title: mercaditoListings.title, sellerId: seller.id, sellerName: seller.displayName, sellerYayId: seller.yayId, buyerName: buyer.displayName, buyerYayId: buyer.yayId, at: mercaditoDeals.doneAt })
    .from(mercaditoDeals)
    .innerJoin(mercaditoListings, eq(mercaditoListings.id, mercaditoDeals.listingId))
    .innerJoin(seller, eq(seller.id, mercaditoDeals.sellerUserId))
    .innerJoin(buyer, eq(buyer.id, mercaditoDeals.buyerUserId))
    .where(
      and(
        gt(mercaditoDeals.doneAt, sql`now() - (${DEAL_RULES.askForDays} * interval '1 day')`),
        or(and(eq(mercaditoDeals.sellerUserId, userId), isNull(mercaditoDeals.sellerSays)), and(eq(mercaditoDeals.buyerUserId, userId), isNull(mercaditoDeals.buyerSays))),
      ),
    )
    .orderBy(sql`${mercaditoDeals.doneAt} desc`)
    .limit(DEAL_RULES.listLimit);
  return rows.map((row) => {
    const selling = row.sellerId === userId;
    return { id: row.id, title: row.title, other: selling ? row.buyerName : row.sellerName, otherYayId: formatYayId(selling ? row.buyerYayId : row.sellerYayId), at: row.at!.toISOString(), role: selling ? 'seller' : 'buyer' };
  });
}
