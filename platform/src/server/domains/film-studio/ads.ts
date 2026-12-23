import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { FILM_STUDIO_RULES } from '@/config/business-rules';
import { AD_MAKES, AD_PHOTOS_MAX, AD_SECONDS, AD_STYLE_KEYS, adPrompt, creditsFor, FILM_SALES, makeKey, type AdMakeKey, type AdSeconds, type AdStyle } from '@/config/film-plans';
import { pathOf } from '@/config/film-studio';
import type { Database, Executor } from '@/server/db/client';
import { filmJobs, media } from '@/server/db/schema';
import { DomainError, errors, isDomainError } from '@/server/errors';
import type { AuthContext } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { OPEN_STATUSES } from '@/server/domains/mercadito/rules';
import { getListing } from '@/server/domains/mercadito/service';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { isFounder } from './access';
import { giveBack, payForFilm, purse } from './credits';
import { estimate, lend, type Fetcher } from './higgsfield';
import { store } from './library';
import { confirm, films, MOVING, payloadFor, ready, send, told, type Film } from './service';

/**
 * A video ad from one's own listing (docs/STUDIO-PLANS.md). This is what
 * Yavaya sells, and not the model: the member chooses a listing and a scene,
 * and the photos, the script and the shape are ours to put together. Nobody
 * but the founder writes to the model directly.
 */
export type Maker = { userId: string; founder: boolean };

/** Who may be here at all. While nothing is sold, the founder; for everybody else the page does not exist. */
export async function maker(executor: Executor, who: AuthContext | null): Promise<Maker | null> {
  if (!who) return null;
  if (await isFounder(executor, who)) return { userId: who.userId, founder: true };
  return FILM_SALES.open ? { userId: who.userId, founder: false } : null;
}

/** What went wrong at the provider is the founder's to know. A member is told what it means for them: not now, and nothing was charged. */
async function forMember<T>(founder: boolean, act: () => Promise<T>): Promise<T> {
  try {
    return await act();
  } catch (error) {
    if (founder || !isDomainError(error) || !error.messageKey.startsWith('film.')) throw error;
    console.error('ads.provider', error.messageKey);
    throw new DomainError('conflict', 'ads.error.not_now');
  }
}

/** A little over, for sums of fractions of a cent are not exact. */
const dearer = (usd: number, seconds: number, usdPerSecond: number) => usd > seconds * usdPerSecond + 0.000_1;

export type AdRequest = { listingId: string; style: AdStyle; seconds: AdSeconds; make: AdMakeKey };
export function adRequest(raw: { listingId: unknown; style: unknown; seconds: unknown; make: unknown }): AdRequest {
  const style = AD_STYLE_KEYS.find((key) => key === raw.style);
  const seconds = AD_SECONDS.find((one) => one === Number(raw.seconds));
  const make = makeKey(raw.make);
  if (!style || !seconds || !make || typeof raw.listingId !== 'string' || !raw.listingId) throw errors.validation('ads.error.choose');
  return { listingId: raw.listingId, style, seconds, make };
}

/** What it would cost. Nothing is made: the photos are lent to the provider, which deletes them on its own. */
export async function quoteAd(database: Database, who: Maker, request: AdRequest, fetcher: Fetcher = fetch): Promise<string> {
  if (!(await purse(database, who.userId)).agreedAt) throw errors.validation('ads.error.agree');
  const listing = await getListing(database, request.listingId, 'es');
  if (!listing || listing.seller.userId !== who.userId || !(OPEN_STATUSES as readonly string[]).includes(listing.status)) throw errors.notFound('listing');
  const ids = listing.photos.slice(0, AD_PHOTOS_MAX).map(({ mediaId }) => mediaId);
  if (!ids.length) throw errors.validation('ads.error.no_photos');
  const limit = await consumeRateLimit(database, RATE_LIMITS.filmAd, who.userId);
  if (!limit.allowed) throw new DomainError('rate_limited', 'ads.error.busy');
  return forMember(who.founder, async () => {
    const line = await ready(database, fetcher);
    const storage = store();
    const rows = await database.select({ id: media.id, key: media.storageKey, type: media.contentType }).from(media).where(and(inArray(media.id, ids), eq(media.status, 'active')));
    const lent = [];
    for (const id of ids) {
      const photo = rows.find((row) => row.id === id);
      const body = photo ? await storage.get(photo.key) : null;
      if (!photo || !body) throw errors.notFound('listing');
      lent.push({ asset: { kind: 'image' as const }, url: await lend(body, photo.type, line) });
    }
    const prompt = adPrompt(request.style, listing.title);
    const { engine, resolution, usdPerSecond } = AD_MAKES[request.make];
    const film = { mode: 'image' as const, seconds: request.seconds, aspect: '9:16' as const };
    const payload = { ...payloadFor(film, prompt, null, lent), resolution };
    const usd = await estimate(pathOf({ engine, mode: film.mode }), payload, line).catch(told);
    // On credits, a film is made only for what the credits were priced for (config/film-plans.ts).
    if (!who.founder && dearer(usd, request.seconds, usdPerSecond)) throw errors.conflict('film.error.price_changed');
    const batchId = randomUUID();
    await database.insert(filmJobs).values({ ownerUserId: who.userId, engine, ...film, prompt, inputs: ids.map((id) => ({ id, kind: 'image', title: listing.title })), payload, batchId, priceUsd: usd.toFixed(4), credits: who.founder ? null : creditsFor(request.seconds, request.make), listingId: listing.id });
    return batchId;
  });
}

const quoted = (batchId: string, userId: string) => and(eq(filmJobs.batchId, batchId), eq(filmJobs.ownerUserId, userId), eq(filmJobs.state, 'quoted'), isNotNull(filmJobs.listingId));

/** A price that was asked for and waits for a yes. */
export async function offered(executor: Executor, who: Maker, batchId: string): Promise<Film | null> {
  const [film] = await executor.select().from(filmJobs).where(quoted(batchId, who.userId)).limit(1);
  return film && film.createdAt.getTime() > Date.now() - FILM_STUDIO_RULES.quoteMinutes * 60_000 ? film : null;
}

/** The quality and size that a price was given for. */
const madeWith = (film: Film) => Object.values(AD_MAKES).find((make) => make.engine === film.engine && make.resolution === (film.payload as { resolution?: string }).resolution);

/** They said yes. A member pays with credits, whole and before anything is asked for; the founder, at the provider. */
export async function orderAd(database: Database, who: Maker, batchId: string, fetcher: Fetcher = fetch): Promise<void> {
  const film = await offered(database, who, batchId);
  if (!film) throw errors.conflict('ads.error.old');
  if (who.founder) {
    await confirm(database, { userId: who.userId, status: 'active' }, { batchId, totalUsd: Number(film.priceUsd) }, fetcher);
    return;
  }
  await forMember(false, async () => {
    const line = await ready(database, fetcher);
    const now = await estimate(pathOf(film), film.payload, line).catch(told);
    const make = madeWith(film);
    if (!make || film.credits === null || dearer(now, film.seconds, make.usdPerSecond)) throw errors.conflict('film.error.price_changed');
    const claimed = await database.transaction(async (tx) => {
      // The purse is held first: two presses at once wait for each other here, and the second finds nothing to send.
      await payForFilm(tx, { userId: who.userId, filmId: film.id, cost: film.credits! });
      const [making] = await tx.select({ n: sql<number>`count(*)::int` }).from(filmJobs).where(and(eq(filmJobs.ownerUserId, who.userId), inArray(filmJobs.state, MOVING)));
      if ((making?.n ?? 0) >= FILM_STUDIO_RULES.adsAtOnce) throw errors.conflict('ads.error.at_once', { most: FILM_STUDIO_RULES.adsAtOnce });
      const [row] = await tx.update(filmJobs).set({ state: 'submitting', submittedAt: new Date(), checkedAt: new Date() }).where(quoted(batchId, who.userId)).returning();
      if (!row) throw errors.conflict('ads.error.old');
      await recordAudit(tx, { actorType: 'user', actorUserId: who.userId, action: 'film_studio.ad_ordered', subjectType: 'film', subjectId: row.id, metadata: { credits: row.credits, seconds: row.seconds, listingId: row.listingId } });
      return row;
    });
    await send(database, claimed, line);
    await giveBack(database);
  });
}

/** Their ads, the newest first. */
export async function ads(executor: Executor, userId: string): Promise<Film[]> {
  return (await films(executor, userId)).filter((film) => film.listingId !== null);
}
