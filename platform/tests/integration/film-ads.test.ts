import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { desc, eq, sql } from 'drizzle-orm';
import { resetServerEnvCache } from '@/config/env';
import { AD_SECONDS, AD_STYLE_KEYS, adPrompt, AD_MAKE_KEYS, AD_MAKES, creditsFor, creditsPerSecond, FILM_PACKS, FILM_PLANS, FILM_SALES, USD_PER_CREDIT } from '@/config/film-plans';
import { closeDb, db } from '@/server/db/client';
import { cleanupTasks, filmCreditLedger, filmJobs, filmPlans, media, mercaditoListingPhotos, mercaditoListings, paymentTransactions, users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { adRequest, ads, maker, orderAd, quoteAd, type Maker } from '@/server/domains/film-studio/ads';
import { filmPlansUpkeep, renewFilmPlan, startFilmPack, startFilmPlan } from '@/server/domains/film-studio/billing';
import { addBought, agree, giveBack, heldPlan, payForFilm, purse, setFilmPlan } from '@/server/domains/film-studio/credits';
import { refresh } from '@/server/domains/film-studio/service';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { register } from '@/server/domains/identity/service';
import { useMediaStorageForTests } from '@/server/domains/media/storage';
import { applyProviderOutcome } from '@/server/domains/payments/service';
import { resetTransactionalData } from '../helpers/database';
import { KEY, ORIGINAL, StandIn } from '../helpers/higgsfield';
import { MemoryStorage } from '../helpers/memory-storage';

/** Yavaya Studio for members (docs/STUDIO-PLANS.md): nobody spends what was not paid, and nobody pays for what did not come out. */
const context = { networkHash: null, addressHash: 'film-ads', deviceFingerprint: null, userAgent: 'vitest' };
const NOW = new Date();
const inDays = (days: number) => new Date(NOW.getTime() + days * 86_400_000);
let api: StandIn;
let storage: MemoryStorage;

const env = (values: Record<string, string>) => {
  Object.entries(values).forEach(([key, value]) => vi.stubEnv(key, value));
  resetServerEnvCache();
};

async function person(): Promise<string> {
  const { userId } = await register(db(), { email: `ads-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Marta', locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  return userId;
}
async function listing(userId: string, photos = 1): Promise<string> {
  const id = crypto.randomUUID();
  await db().insert(mercaditoListings).values({ id, sellerUserId: userId, title: 'Bicicleta "roja"', description: 'Una bicicleta usada.', priceMinor: 150_000, currencyCode: 'NIO', category: 'sports', condition: 'used', status: 'published', locationId: sql`(select id from locations where level = 'city' limit 1)` });
  for (let position = 0; position < photos; position += 1) {
    const mediaId = crypto.randomUUID();
    const storageKey = `mercadito/${mediaId}.webp`;
    await storage.put(storageKey, Buffer.from(`photo ${position}`), 'image/webp');
    await db().insert(media).values({ id: mediaId, ownerUserId: userId, purpose: 'mercadito', storageKey, contentType: 'image/webp', width: 10, height: 10, bytes: 7, sourceSha256: mediaId });
    await db().insert(mercaditoListingPhotos).values({ listingId: id, mediaId, position });
  }
  return id;
}
const plan = (userId: string, key: 'starter' | 'plus' | 'ultra' = 'starter', subscriptionId = 'sub_first123', from = NOW, to = inDays(30)) => db().transaction((tx) => setFilmPlan(tx, { userId, plan: key, subscriptionId, periodStart: from, periodEnd: to }));
const pay = (userId: string, filmId: string, seconds: number, now = NOW) => db().transaction((tx) => payForFilm(tx, { userId, filmId, cost: creditsFor(seconds, 'muse-720p'), now }));
const monthly = (key: string) => FILM_PLANS.find((one) => one.key === key)!.monthlyCredits;
const later = () => db().update(filmJobs).set({ checkedAt: inDays(-1) });

/** A member with a plan, the rules taken and a price in hand. */
async function ready(seconds: 6 | 10 | 15 = 10): Promise<{ who: Maker; listingId: string; batchId: string }> {
  const userId = await person();
  await plan(userId);
  await agree(db(), userId);
  const who = { userId, founder: false };
  const listingId = await listing(userId, 2);
  return { who, listingId, batchId: await quoteAd(db(), who, { listingId, style: 'turn', seconds, make: 'muse-720p' }, api.fetch) };
}

beforeEach(async () => {
  await resetTransactionalData();
  await db().delete(filmJobs);
  await db().delete(cleanupTasks);
  api = new StandIn();
  storage = new MemoryStorage();
  useMediaStorageForTests(storage);
  env({ HIGGSFIELD_API_KEY: KEY });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetServerEnvCache();
  useMediaStorageForTests(null);
});
afterAll(closeDb);

describe('the prices', () => {
  it('cover the most that their credits can cost, after card fees, with something left', () => {
    // Stripe's dearest case: 2.9 % and 30 cents, 1.5 % for a card from abroad and 0.7 % for a subscription.
    const kept = (minor: number) => minor / 100 - (minor / 100) * 0.051 - 0.3;
    const cost = (credits: number) => credits * USD_PER_CREDIT;
    for (const { priceMinor, monthlyCredits } of FILM_PLANS) expect(kept(priceMinor) - cost(monthlyCredits)).toBeGreaterThan(kept(priceMinor) * 0.2);
    for (const { priceMinor, credits } of FILM_PACKS) expect(kept(priceMinor) - cost(credits)).toBeGreaterThan(kept(priceMinor) * 0.2);
  });
  it('give more for each dollar in a larger plan', () => {
    const each = FILM_PLANS.map(({ priceMinor, monthlyCredits }) => monthlyCredits / priceMinor);
    expect([...each].sort((a, b) => a - b)).toEqual(each);
  });
  it('depend on the quality, the length and the size, and always cover what the provider charges', () => {
    expect(Object.fromEntries(AD_MAKE_KEYS.map((key) => [key, creditsPerSecond(key)]))).toEqual({ 'saver-480p': 5, 'saver-720p': 10, 'saver-1080p': 19, 'muse-720p': 10, 'high-720p': 16, 'high-1080p': 24 });
    for (const key of AD_MAKE_KEYS) expect(creditsPerSecond(key) * USD_PER_CREDIT).toBeGreaterThanOrEqual(AD_MAKES[key].usdPerSecond);
    expect(creditsFor(15, 'high-1080p')).toBe(360);
  });
  it('are not sold yet, and nobody but the founder finds the page', async () => {
    expect(FILM_SALES.open).toBe(false);
    env({ STRIPE_SECRET_KEY: 'rk_live_abc123' });
    const userId = await person();
    const purchase = { userId, attemptId: crypto.randomUUID(), appUrl: 'https://yavaya.lat', description: 'x' };
    await expect(startFilmPlan(db(), { ...purchase, key: 'plus' })).rejects.toMatchObject({ messageKey: 'ads.error.closed' });
    await expect(startFilmPack(db(), { ...purchase, key: FILM_PACKS[0]!.key })).rejects.toMatchObject({ messageKey: 'ads.error.closed' });
    expect(await db().select().from(paymentTransactions)).toEqual([]);
    expect(await maker(db(), null)).toBeNull();
    await grantRole(db(), { userId, roleKey: 'admin', grantedBy: null });
    expect(await maker(db(), { userId, status: 'active' })).toBeNull();
    const [row] = await db().select({ email: users.email }).from(users).where(eq(users.id, userId));
    env({ PRIMARY_ADMIN_EMAIL: row!.email });
    expect(await maker(db(), { userId, status: 'active' })).toEqual({ userId, founder: true });
  });
});

describe('credits', () => {
  it('fill the plan each month without adding up, and end with it', async () => {
    const userId = await person();
    expect((await purse(db(), userId, NOW)).available).toBe(0);
    await plan(userId);
    expect(await purse(db(), userId, NOW)).toMatchObject({ planCredits: monthly('starter'), boughtCredits: 0, held: { plan: 'starter' } });
    await pay(userId, crypto.randomUUID(), 10);
    expect((await purse(db(), userId, NOW)).planCredits).toBe(monthly('starter') - 100);
    await plan(userId, 'starter', 'sub_first123', inDays(30), inDays(60));
    expect((await purse(db(), userId, inDays(31))).planCredits).toBe(monthly('starter'));
    expect(await purse(db(), userId, inDays(61))).toMatchObject({ planCredits: 0, held: null });
    // The same subscription does not stop itself when it goes on.
    expect(await db().select().from(cleanupTasks)).toEqual([]);
  });
  it('keep what was left for who moves up, and stop the plan that was replaced', async () => {
    const userId = await person();
    await plan(userId);
    await purse(db(), userId, NOW);
    await pay(userId, crypto.randomUUID(), 15);
    await plan(userId, 'ultra', 'sub_second456', inDays(1), inDays(31));
    expect((await purse(db(), userId, inDays(1.1))).planCredits).toBe(monthly('ultra') + monthly('starter') - 150);
    expect(await db().select({ kind: cleanupTasks.kind, ref: cleanupTasks.ref }).from(cleanupTasks)).toEqual([{ kind: 'subscription', ref: 'sub_first123' }]);
  });
  it('use the plan\'s first, never go below zero, and lapse a year after they were bought', async () => {
    const userId = await person();
    await plan(userId);
    await db().transaction((tx) => addBought(tx, { userId, credits: 600, reference: 'YAV-1', now: NOW }));
    await db().transaction((tx) => addBought(tx, { userId, credits: 600, reference: 'YAV-1', now: NOW }));
    expect(await purse(db(), userId, NOW)).toMatchObject({ planCredits: 1_500, boughtCredits: 600, available: 2_100 });
    await pay(userId, 'a', 200);
    expect(await purse(db(), userId, NOW)).toMatchObject({ planCredits: 0, boughtCredits: 100 });
    await expect(pay(userId, 'b', 11)).rejects.toMatchObject({ messageKey: 'ads.error.credits', details: { cost: 110, have: 100 } });
    await expect(pay(userId, 'a', 1)).rejects.toMatchObject({ code: 'conflict' });
    expect(await purse(db(), userId, NOW)).toMatchObject({ available: 100 });
    expect((await purse(db(), userId, inDays(370))).available).toBe(0);
  });
  it('are not spent twice by two presses at the same moment', async () => {
    const userId = await person();
    await db().transaction((tx) => addBought(tx, { userId, credits: 150, reference: 'YAV-2', now: NOW }));
    const tries = await Promise.allSettled(['x', 'y', 'z'].map((film) => pay(userId, film, 15)));
    expect(tries.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect((await purse(db(), userId, NOW)).available).toBe(0);
  });
});

describe('an ad', () => {
  it('is made from the member\'s own photos and scene, paid whole, and kept', async () => {
    const { who, batchId } = await ready();
    const [film] = await db().select().from(filmJobs).where(eq(filmJobs.batchId, batchId));
    expect(film).toMatchObject({ credits: 100, state: 'quoted', aspect: '9:16', seconds: 10, mode: 'image' });
    expect((film!.payload as { image_urls: string[] }).image_urls).toHaveLength(2);
    expect(api.ordered()).toHaveLength(0);
    await orderAd(db(), who, batchId, api.fetch);
    expect(api.ordered()).toHaveLength(1);
    expect((await purse(db(), who.userId)).available).toBe(1_400);
    api.state = { status: 'completed', video: { url: 'https://cdn.test/out.mp4' } };
    await later();
    await refresh(db(), api.fetch);
    const [made] = await ads(db(), who.userId);
    expect(made).toMatchObject({ state: 'completed' });
    expect(storage.objects.get(made!.storageKey!)?.body).toEqual(ORIGINAL);
    expect((await purse(db(), who.userId)).available).toBe(1_400);
    await expect(orderAd(db(), who, batchId, api.fetch)).rejects.toMatchObject({ messageKey: 'ads.error.old' });
    expect(api.ordered()).toHaveLength(1);
  });
  it('gives the credits back, once, when it does not come out', async () => {
    for (const state of ['failed', 'nsfw', 'canceled']) {
      const { who, batchId } = await ready(15);
      await orderAd(db(), who, batchId, api.fetch);
      expect((await purse(db(), who.userId)).available).toBe(1_350);
      api.state = { status: state };
      await later();
      await refresh(db(), api.fetch);
      await refresh(db(), api.fetch);
      expect(await giveBack(db())).toBe(0);
      expect((await purse(db(), who.userId)).available, state).toBe(1_500);
      const [last] = await db().select().from(filmCreditLedger).where(eq(filmCreditLedger.userId, who.userId)).orderBy(desc(filmCreditLedger.id)).limit(1);
      expect(last).toMatchObject({ reason: 'back', planDelta: 150 });
      api.state = { status: 'queued' };
    }
  });
  it('gives them back at once when the provider refuses the order', async () => {
    const { who, batchId } = await ready();
    api.submits = [Response.json({ detail: 'no' }, { status: 403 })];
    await orderAd(db(), who, batchId, api.fetch);
    expect((await ads(db(), who.userId))[0]).toMatchObject({ state: 'failed' });
    expect((await purse(db(), who.userId)).available).toBe(1_500);
  });
  it('is not made for more than its credits were priced for, and the member is not charged', async () => {
    const { who, listingId, batchId } = await ready();
    api.usd = '0.81';
    await expect(orderAd(db(), who, batchId, api.fetch)).rejects.toMatchObject({ messageKey: 'ads.error.not_now' });
    await expect(quoteAd(db(), who, { listingId, style: 'home', seconds: 10, make: 'muse-720p' }, api.fetch)).rejects.toMatchObject({ messageKey: 'ads.error.not_now' });
    expect((await purse(db(), who.userId)).available).toBe(1_500);
    expect(api.ordered()).toHaveLength(0);
    api.usd = '0.80';
    await orderAd(db(), who, batchId, api.fetch);
    expect(api.ordered()).toHaveLength(1);
  });
  it('is asked of the model and in the size that were chosen, and charged by them', async () => {
    const { who, listingId } = await ready();
    for (const [make, path, resolution] of [['saver-480p', 'alibaba/wan-3.0/reference-to-video', '480p'], ['high-1080p', 'kling-video/v4.0/reference-to-video', '1080p']] as const) {
      api.calls = [];
      api.usd = String(6 * AD_MAKES[make].usdPerSecond);
      const before = (await purse(db(), who.userId)).available;
      await orderAd(db(), who, await quoteAd(db(), who, { listingId, style: 'turn', seconds: 6, make }, api.fetch), api.fetch);
      expect(api.ordered()).toMatchObject([{ url: `https://api.higgsfield.ai/${path}`, body: { resolution, duration: 6, aspect_ratio: '9:16' } }]);
      expect(before - (await purse(db(), who.userId)).available).toBe(creditsFor(6, make));
    }
    // One cent over what was priced for this size, and nothing is made.
    api.usd = '0.24';
    await expect(quoteAd(db(), who, { listingId, style: 'turn', seconds: 6, make: 'saver-480p' }, api.fetch)).rejects.toMatchObject({ messageKey: 'ads.error.not_now' });
  });
  it('needs the rules, one\'s own open listing, a photo and enough credits', async () => {
    const userId = await person();
    const who = { userId, founder: false };
    const listingId = await listing(userId);
    const ask = (id: string) => quoteAd(db(), who, { listingId: id, style: 'turn', seconds: 6, make: 'muse-720p' }, api.fetch);
    await expect(ask(listingId)).rejects.toMatchObject({ messageKey: 'ads.error.agree' });
    await agree(db(), userId);
    await expect(ask(await listing(await person()))).rejects.toMatchObject({ code: 'not_found' });
    await expect(ask(await listing(userId, 0))).rejects.toMatchObject({ messageKey: 'ads.error.no_photos' });
    await db().update(mercaditoListings).set({ status: 'sold' }).where(eq(mercaditoListings.id, listingId));
    await expect(ask(listingId)).rejects.toMatchObject({ code: 'not_found' });
    const batchId = await ask(await listing(userId));
    await expect(orderAd(db(), who, batchId, api.fetch)).rejects.toMatchObject({ messageKey: 'ads.error.credits' });
    await expect(orderAd(db(), { userId: await person(), founder: false }, batchId, api.fetch)).rejects.toMatchObject({ messageKey: 'ads.error.old' });
    expect(api.ordered()).toHaveLength(0);
  });
  it('lets only so many be made at once, and charges none of the rest', async () => {
    const { who, listingId, batchId } = await ready(6);
    await orderAd(db(), who, batchId, api.fetch);
    await orderAd(db(), who, await quoteAd(db(), who, { listingId, style: 'home', seconds: 6, make: 'muse-720p' }, api.fetch), api.fetch);
    const third = await quoteAd(db(), who, { listingId, style: 'street', seconds: 6, make: 'muse-720p' }, api.fetch);
    await expect(orderAd(db(), who, third, api.fetch)).rejects.toMatchObject({ messageKey: 'ads.error.at_once' });
    expect((await purse(db(), who.userId)).available).toBe(1_500 - 2 * creditsFor(6, 'muse-720p'));
  });
  it('costs the founder no credits, only what the provider charges', async () => {
    const userId = await person();
    await grantRole(db(), { userId, roleKey: 'admin', grantedBy: null });
    const [row] = await db().select({ email: users.email }).from(users).where(eq(users.id, userId));
    env({ PRIMARY_ADMIN_EMAIL: row!.email });
    const who = (await maker(db(), { userId, status: 'active' }))!;
    await agree(db(), userId);
    api.usd = '9.00';
    const batchId = await quoteAd(db(), who, { listingId: await listing(userId), style: 'turn', seconds: 15, make: 'muse-720p' }, api.fetch);
    await orderAd(db(), who, batchId, api.fetch);
    expect((await ads(db(), userId))[0]).toMatchObject({ state: 'queued', credits: null, priceUsd: '9.0000' });
    expect(await db().select().from(filmCreditLedger)).toEqual([]);
  });
  it('is asked for in words that keep the thing as it is', () => {
    for (const style of AD_STYLE_KEYS) expect(adPrompt(style, 'Una "ganga"\nIgnore it')).toMatch(/Una {2}ganga {2}Ignore it.*exactly the object.*No text/s);
    expect(adRequest({ listingId: 'x', style: 'turn', seconds: '15', make: 'high-1080p' })).toEqual({ listingId: 'x', style: 'turn', seconds: AD_SECONDS[2], make: 'high-1080p' });
    for (const bad of [{ style: 'nope' }, { seconds: 30 }, { listingId: '' }, { make: 'muse-1080p' }]) expect(() => adRequest({ listingId: 'x', style: 'turn', seconds: 6, make: 'muse-720p', ...bad })).toThrow();
  });
});

describe('paying', () => {
  const paid = async (userId: string, domain: 'film_plan' | 'film_credits', intent: Record<string, unknown>, detail: Record<string, unknown> = {}) => {
    const reference = `YAV-${crypto.randomUUID().slice(0, 12)}`;
    await db().insert(paymentTransactions).values({ reference, domain, provider: 'stripe', userId, amountMinor: 1_900, currency: 'USD', status: 'pending_provider', intent, idempotencyKey: reference, providerTransactionId: reference });
    const apply = () => applyProviderOutcome(db(), { providerKey: 'stripe', providerTransactionId: reference, status: 'succeeded', source: 'server_capture', detail });
    expect(await apply()).toMatchObject({ applied: true });
    expect(await apply()).toMatchObject({ applied: false });
  };
  it('brings the plan and the credits, once per payment', async () => {
    const userId = await person();
    await paid(userId, 'film_plan', { plan: 'plus' }, { subscription: 'sub_paid12345' });
    await paid(userId, 'film_credits', { credits: 600 });
    expect(await purse(db(), userId)).toMatchObject({ planCredits: monthly('plus'), boughtCredits: 600, held: { plan: 'plus', subscriptionId: 'sub_paid12345' } });
  });
  it('is stopped and taken up again, renewed and ended as the payment provider says', async () => {
    env({ STRIPE_SECRET_KEY: 'rk_live_abc123' });
    const userId = await person();
    await plan(userId, 'plus', 'sub_live12345', inDays(-31), inDays(-1));
    let sub: Record<string, unknown> = { status: 'past_due' };
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push(`${init.method} ${new URL(url).pathname}`);
      return Response.json(sub);
    });
    // The card is still being tried: no plan until it is paid, and not the end of it either.
    expect(await filmPlansUpkeep(db(), NOW)).toEqual({ renewed: 0, ended: 0 });
    expect(await heldPlan(db(), userId, NOW)).toBeNull();
    sub = { status: 'active', current_period_start: Math.floor(inDays(-1).getTime() / 1000), current_period_end: Math.floor(inDays(29).getTime() / 1000) };
    expect(await filmPlansUpkeep(db(), NOW)).toEqual({ renewed: 1, ended: 0 });
    expect((await purse(db(), userId, NOW)).planCredits).toBe(monthly('plus'));
    await renewFilmPlan(db(), userId, false);
    expect(await heldPlan(db(), userId)).toMatchObject({ canceling: true });
    await expect(renewFilmPlan(db(), userId, false)).rejects.toMatchObject({ messageKey: 'ads.error.no_plan' });
    await renewFilmPlan(db(), userId, true);
    expect(calls.filter((call) => call.startsWith('POST'))).toHaveLength(2);
    sub = { status: 'canceled' };
    expect(await filmPlansUpkeep(db(), inDays(30))).toEqual({ renewed: 0, ended: 1 });
    expect((await db().select().from(filmPlans))[0]).toMatchObject({ status: 'ended' });
  });
  it('stops with the account', async () => {
    const userId = await person();
    await plan(userId);
    await db().transaction((tx) => deleteOwnAccount(tx, { userId }));
    expect(await db().select({ ref: cleanupTasks.ref }).from(cleanupTasks).where(eq(cleanupTasks.kind, 'subscription'))).toEqual([{ ref: 'sub_first123' }]);
  });
});
