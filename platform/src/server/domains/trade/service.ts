import 'server-only';
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { db, type Executor, type Transaction } from '@/server/db/client';
import { users, userProfiles, wantedRequests as requests, tradeQuotes as quotes, type QuoteState } from '@/server/db/schema';
import { seal, unseal } from '@/server/auth/sealed';
import { siteUrl } from '@/server/seo';
import { consumeRateLimit } from '@/server/security/rate-limit';
import { areBlocked } from '@/server/domains/safety/blocks';
import { notify } from '@/server/domains/notifications/service';
import { placeById } from '@/server/domains/geography/places';
import { discardStored, insertMediaRows, markRemoved, storeImages, type StoredImage } from '@/server/domains/media/service';
import { DAY, fail, parseCommand, terms, type Decision, type Input } from './rules';

type Quote = typeof quotes.$inferSelect;
const openStates: QuoteState[] = ['pending', 'changes'];
export const liveAccount = sql`${users.status}='active' and not exists (select 1 from demo_content d where d.subject_type='user' and d.subject_id=${users.id}::text)`;
export async function active(ex: Executor, actor: string) {
  const [account] = await ex
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, actor), liveAccount));
  if (!account) fail('access');
}
async function guardPair(ex: Executor, a: string, b: string) {
  if (a === b || (await areBlocked(ex, a, b))) fail('access');
}
export function shareURL(q: Quote) {
  // No guest link at all for responses to members' requests.
  if (q.requestId || q.state === 'withdrawn' || q.state === 'declined') return null;
  // Leave time to confirm delivery, without extending access on every view or status change.
  const expiry = Date.parse(q.delivery + 'T00:00:00-06:00') + 31 * DAY;
  if (expiry <= Date.now()) return null;
  const token = seal('trade-share', { id: q.id, revision: q.revision }, Math.floor(expiry / 1000), 0);
  return siteUrl() + '/cotiza/' + token;
}
export function shareClaims(token?: string) {
  const data = unseal<{ id: string; revision: number }>('trade-share', token);
  if (!data) fail('access');
  return data;
}
async function news(tx: Transaction, recipient: string | null, key: string, id: string) {
  if (!recipient) return;
  await notify(tx, [
    {
      userId: recipient,
      category: 'mercadito',
      type: 'trade_' + key,
      titleKey: 'trade.' + key,
      subjectId: id,
      href: '/cotizaciones?focus=' + id,
    },
  ]);
}
async function lockRequest(tx: Transaction, id: string, now: Date) {
  const [r] = await tx.select().from(requests).where(eq(requests.id, id)).for('update');
  if (!r) fail('access');
  if (r.closedAt || r.expiresAt <= now) fail('expired');
  return r;
}
async function close(tx: Transaction, id: string, now: Date, winner?: string) {
  await tx.update(requests).set({ closedAt: now }).where(eq(requests.id, id));
  await tx
    .update(quotes)
    .set({ state: 'declined', updatedAt: now })
    .where(and(eq(quotes.requestId, id), inArray(quotes.state, openStates), winner ? ne(quotes.id, winner) : undefined));
}
async function publish(tx: Transaction, actor: string, p: Extract<Input, { action: 'publish' }>, now: Date) {
  const town = await placeById(tx, p.locationId);
  if (
    !town ||
    !['city', 'town', 'village', 'neighborhood'].includes(town.level) ||
    (p.currency !== 'USD' && p.currency !== town.currencyCode)
  )
    fail('town');
  const [saved] = await tx
    .insert(requests)
    .values({
      id: p.id,
      buyerId: actor,
      locationId: p.locationId,
      title: p.title,
      details: p.details,
      category: p.category,
      budgetMinor: p.budget || null,
      currency: p.currency,
      expiresAt: new Date(now.getTime() + p.days * DAY),
    })
    .onConflictDoNothing()
    .returning({ id: requests.id });
  if (!saved) fail('stale');
}
async function propose(tx: Transaction, actor: string, p: Extract<Input, { action: 'quote' }>, images: StoredImage[], now: Date) {
  const offer = terms(p, now);
  const [profile] = await tx
    .select({ phone: userProfiles.whatsappE164 })
    .from(userProfiles)
    .where(eq(userProfiles.userId, actor));
  if (!profile?.phone) fail('seller');
  const request = p.requestId ? await lockRequest(tx, p.requestId, now) : null;
  if (request) {
    await active(tx, request.buyerId);
    await guardPair(tx, actor, request.buyerId);
    if (request.currency !== p.currency) fail('invalid');
    if (offer.expiresAt > request.expiresAt) offer.expiresAt = request.expiresAt;
  }
  await insertMediaRows(tx, { ownerUserId: actor, purpose: 'trade_quote', images });
  const photos = images.map((m) => m.id);
  if (p.revision) {
    const [previous] = await tx.select().from(quotes).where(eq(quotes.id, p.id)).for('update');
    if (!previous || previous.sellerId !== actor || previous.requestId !== (p.requestId ?? null)) fail('access');
    if (previous.state !== 'changes' || previous.revision !== p.revision) fail('stale');
    if (previous.expiresAt <= now) fail('expired');
    if (previous.buyerId) await active(tx, previous.buyerId);
    if (previous.buyerId) await guardPair(tx, actor, previous.buyerId);
    const replace = photos.length > 0 || p.removePhotos;
    if (replace && previous.photos.length) await markRemoved(tx, previous.photos);
    await tx
      .update(quotes)
      .set({
        ...offer,
        photos: replace ? photos : previous.photos,
        state: 'pending',
        revision: p.revision + 1,
        updatedAt: now,
        feedback: '',
      })
      .where(eq(quotes.id, p.id));
    await news(tx, previous.buyerId, 'revise', p.id);
  } else {
    const [saved] = await tx
      .insert(quotes)
      .values({ id: p.id, ...offer, requestId: request?.id, buyerId: request?.buyerId, photos, sellerId: actor })
      .onConflictDoNothing()
      .returning({ id: quotes.id });
    if (!saved) fail('stale');
    await news(tx, request?.buyerId ?? null, 'offer', p.id);
  }
}
async function decide(tx: Transaction, actor: string | null, p: Decision, now: Date) {
  // All offers on a request lock the same parent first. Two simultaneous accepts cannot win.
  const [source] = await tx.select({ requestId: quotes.requestId }).from(quotes).where(eq(quotes.id, p.id));
  if (!source) fail('access');
  if (source.requestId && ['accept', 'decline', 'negotiate'].includes(p.action)) await lockRequest(tx, source.requestId, now);
  const [q] = await tx.select().from(quotes).where(eq(quotes.id, p.id)).for('update');
  if (!q) fail('access');
  if (p.token) {
    const claims = shareClaims(p.token);
    if (q.requestId || claims.id !== q.id || claims.revision !== q.revision) fail('access');
  }
  const seller = ['withdraw', 'schedule', 'deliver'].includes(p.action);
  if (seller) {
    if (actor !== q.sellerId || p.token) fail('access');
  } else {
    if (actor === q.sellerId || (q.buyerId ? actor !== q.buyerId : !p.token)) fail('access');
    await active(tx, q.sellerId);
  }
  const customer = q.buyerId ?? (!seller ? actor : null);
  if (customer) {
    if (seller) await active(tx, customer);
    await guardPair(tx, customer, q.sellerId);
  }
  if (q.revision !== p.revision) fail('stale');
  if (openStates.includes(q.state) && q.expiresAt <= now) fail('expired');
  const patch: Partial<Quote> = { updatedAt: now };
  switch (p.action) {
    case 'accept':
      if (q.state !== 'pending') fail('stale');
      if (q.requestId) await close(tx, q.requestId, now, q.id);
      Object.assign(patch, { state: 'accepted', acceptedAt: now, buyerId: customer });
      break;
    case 'negotiate':
      if (q.state !== 'pending') fail('stale');
      Object.assign(patch, { state: 'changes', feedback: p.feedback, buyerId: customer });
      break;
    case 'decline':
      if (!openStates.includes(q.state)) fail('stale');
      patch.state = 'declined';
      break;
    case 'withdraw':
      if (!openStates.includes(q.state)) fail('stale');
      patch.state = 'withdrawn';
      break;
    case 'schedule': {
      if (q.state !== 'accepted') fail('stale');
      const when = p.when ? new Date(p.when) : null;
      if (!when || when <= now || when.getTime() >= Date.parse(q.delivery + 'T00:00:00-06:00') + DAY) fail('date');
      patch.state = 'scheduled';
      patch.scheduledAt = when;
      break;
    }
    case 'deliver':
      if (q.state !== 'scheduled' && q.state !== 'accepted') fail('stale');
      patch.state = 'delivered';
      break;
    case 'confirm':
      // A guest can negotiate and accept. Only a separate account can confirm receipt.
      if (!actor) fail('access');
      if (q.state !== 'delivered') fail('stale');
      Object.assign(patch, { state: 'confirmed', confirmedAt: now, buyerId: actor });
      break;
  }
  await tx.update(quotes).set(patch).where(eq(quotes.id, q.id));
  await news(tx, seller ? q.buyerId : q.sellerId, p.action === 'negotiate' ? 'change' : p.action, q.id);
}

export async function tradeCommand(actor: string | null, raw: unknown, files: Buffer[] = []) {
  const p = parseCommand(raw);
  if (!actor && (!('token' in p) || !p.token)) fail('access');
  if (files.length && (p.action !== 'quote' || files.length > 3)) fail('photos');
  const ex = db();
  if (actor) {
    await active(ex, actor);
    const limit = p.action === 'publish' ? 10 : p.action === 'quote' ? 35 : 120;
    if (!(await consumeRateLimit(ex, { bucket: 'trade_' + p.action, limit, windowSeconds: 3600 }, actor)).allowed) fail('limit');
  }
  const images = actor && files.length ? await storeImages({ ownerUserId: actor, purpose: 'trade_quote', files }) : [];
  try {
    await ex.transaction(async (tx) => {
      const now = new Date();
      switch (p.action) {
        case 'publish':
          return publish(tx, actor!, p, now);
        case 'close': {
          const r = await lockRequest(tx, p.id, now);
          if (r.buyerId !== actor) fail('access');
          return close(tx, p.id, now);
        }
        case 'quote':
          return propose(tx, actor!, p, images, now);
        default:
          return decide(tx, actor, p, now);
      }
    });
    return { id: p.id };
  } catch (e) {
    if (images.length) await discardStored(images);
    throw e;
  }
}
