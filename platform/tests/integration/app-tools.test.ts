import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { appCounts, appFailures, locations, mercaditoDeals, mercaditoListings, notifications, userRoles, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { storeImages } from '@/server/domains/media/service';
import { useMediaStorageForTests } from '@/server/domains/media/storage';
import { listingInputSchema } from '@/server/domains/mercadito/rules';
import { browseListings, closeListing, getListing, openListingCount, publishListing, readBehalf } from '@/server/domains/mercadito/service';
import { closeDeal, dealCount, dealsToRate, openDeal, rateDeal } from '@/server/domains/mercadito/deals';
import { liveCuts, sendSignal } from '@/server/domains/barrio/service';
import { founderOf, townLights } from '@/server/domains/geography/lights';
import { appHealth, purgeAppHealth, readHealth, recordHealth } from '@/server/domains/ops/app-health';
import { setBlocked } from '@/server/domains/safety/blocks';
import { report } from '@/server/domains/safety/reports';
import { MemoryStorage } from '../helpers/memory-storage';
import { resetTransactionalData } from '../helpers/database';

/**
 * What the app's new tools stand on: live cuts told by neighbours, listings
 * published for a neighbour, deals confirmed in person, the towns that are
 * lit, the app's own counts, and blocks and reports reaching everywhere.
 */

const context = { networkHash: null, addressHash: 'app-tools-test', deviceFingerprint: null, userAgent: 'vitest' };
const MANAGUA = 'ca.ni.mn.managua';
const storage = new MemoryStorage();
let managuaId = '';

async function member(name: string) {
  const { userId } = await register(
    db(),
    { email: `tools-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true },
    context,
  );
  await db().update(users).set({ status: 'active', createdAt: new Date(Date.now() - 30 * 86_400_000) }).where(eq(users.id, userId));
  return userId;
}

let shade = 0;
async function publish(sellerUserId: string, behalf: { name: string; phone: string | null } | null = null, title = 'Hamaca tejida a mano') {
  shade += 1;
  const photo = await sharp({ create: { width: 60 + shade, height: 48, channels: 3, background: { r: (shade * 37) % 255, g: (shade * 91) % 255, b: 120 } } }).jpeg().toBuffer();
  const images = await storeImages({ ownerUserId: sellerUserId, purpose: 'listing_photo', files: [photo] });
  const listingId = crypto.randomUUID();
  const input = listingInputSchema.parse({ title, description: 'Grande y nueva, de algodón.', price: '900', currency: 'NIO', category: 'home', condition: 'new', locationId: managuaId });
  await db().transaction((tx) => publishListing(tx, { listingId, sellerUserId, input, images, behalf }));
  return listingId;
}

beforeAll(async () => {
  useMediaStorageForTests(storage);
  const [place] = await db().select({ id: locations.id }).from(locations).where(eq(locations.code, MANAGUA)).limit(1);
  managuaId = place!.id;
});
beforeEach(async () => {
  await resetTransactionalData();
});
afterAll(async () => {
  useMediaStorageForTests(null);
  await closeDb();
});

describe('cortes en vivo', () => {
  const say = (userId: string, state: string, placeCode = MANAGUA) => db().transaction((tx) => sendSignal(tx, userId, { service: 'power', state, placeCode }));

  it('adds up what neighbours last said, and ends by itself when more say it is back', async () => {
    const [ana, beto, cora] = [await member('Ana'), await member('Beto'), await member('Cora')];
    await say(ana, 'out');
    expect(await liveCuts(db(), { viewerId: ana, locale: 'es' })).toMatchObject([{ service: 'power', placeCode: MANAGUA, out: 1, back: 0, confirmed: false, mine: 'out' }]);
    await say(ana, 'out');
    await say(beto, 'out');
    await say(cora, 'out');
    expect(await liveCuts(db(), { viewerId: null, locale: 'es' })).toMatchObject([{ out: 3, confirmed: true, mine: null }]);
    await say(ana, 'back');
    await say(beto, 'back');
    expect(await liveCuts(db(), { viewerId: null, locale: 'es' })).toEqual([]);
  });

  it('refuses a service or a town that does not exist', async () => {
    const ana = await member('Ana');
    await expect(say(ana, 'maybe')).rejects.toMatchObject({ messageKey: 'barrio.error.signal' });
    await expect(say(ana, 'out', 'ca.zz.nowhere')).rejects.toMatchObject({ messageKey: 'barrio.error.town' });
  });
});

describe('padrino del barrio', () => {
  it('shows the neighbour’s name, sends buyers to their number and leaves the helper’s own allowance alone', async () => {
    const helper = await member('Marta');
    await expect(readBehalf(db(), helper, { name: 'Don Chepe', phone: '8777 6666', consent: false, locationId: managuaId })).rejects.toMatchObject({ messageKey: 'mercadito.error.behalf_consent' });
    const behalf = await readBehalf(db(), helper, { name: 'Don Chepe', phone: '8777 6666', consent: true, locationId: managuaId });
    expect(behalf).toEqual({ name: 'Don Chepe', phone: '50587776666' });
    const id = await publish(helper, behalf);
    const listing = await getListing(db(), id, 'es');
    expect(listing).toMatchObject({ behalfName: 'Don Chepe', seller: { whatsappE164: expect.stringContaining('50587776666'), phoneVerified: false } });
    expect(await openListingCount(db(), helper)).toBe(0);
    const [row] = await db().select().from(mercaditoListings).where(eq(mercaditoListings.id, id));
    expect(JSON.stringify(row)).not.toContain('87776666');
    await db().transaction((tx) => closeListing(tx, { listingId: id, sellerUserId: helper, outcome: 'sold' }));
  });
});

describe('trato hecho', () => {
  it('counts a deal scanned in person once, and each side’s word once', async () => {
    const [seller, buyer] = [await member('Rosa'), await member('Luis')];
    const listing = await publish(seller);
    const { token } = await db().transaction((tx) => openDeal(tx, seller, listing));
    await expect(db().transaction((tx) => closeDeal(tx, seller, token))).rejects.toMatchObject({ messageKey: 'deal.error.own' });
    const deal = await db().transaction((tx) => closeDeal(tx, buyer, token));
    expect(deal).toMatchObject({ seller: 'Rosa', title: 'Hamaca tejida a mano' });
    // Scanned twice by the same phone: the same answer, still one deal.
    expect((await db().transaction((tx) => closeDeal(tx, buyer, token))).id).toBe(deal.id);
    expect(await dealsToRate(db(), buyer)).toMatchObject([{ id: deal.id, other: 'Rosa', role: 'buyer' }]);
    await db().transaction((tx) => rateDeal(tx, buyer, { dealId: deal.id, good: true }));
    await expect(db().transaction((tx) => rateDeal(tx, buyer, { dealId: deal.id, good: false }))).rejects.toMatchObject({ messageKey: 'deal.error.said' });
    expect(await dealCount(db(), seller)).toEqual({ done: 1, good: 1 });
    expect(await dealCount(db(), buyer)).toEqual({ done: 1, good: 0 });
    const again = await db().transaction((tx) => openDeal(tx, seller, listing));
    await expect(db().transaction((tx) => closeDeal(tx, buyer, again.token))).rejects.toMatchObject({ messageKey: 'deal.error.again' });
    expect((await db().select({ type: notifications.type }).from(notifications).where(eq(notifications.userId, seller))).map((row) => row.type)).toContain('deal.done');
  });

  it('refuses an old code, a code replaced by a newer one, and somebody else’s listing', async () => {
    const [seller, buyer] = [await member('Rosa'), await member('Luis')];
    const listing = await publish(seller);
    await expect(db().transaction((tx) => openDeal(tx, buyer, listing))).rejects.toMatchObject({ code: 'not_found' });
    const first = await db().transaction((tx) => openDeal(tx, seller, listing));
    const second = await db().transaction((tx) => openDeal(tx, seller, listing));
    await expect(db().transaction((tx) => closeDeal(tx, buyer, first.token))).rejects.toMatchObject({ messageKey: 'deal.error.code' });
    await db().update(mercaditoDeals).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(mercaditoDeals.listingId, listing));
    await expect(db().transaction((tx) => closeDeal(tx, buyer, second.token))).rejects.toMatchObject({ messageKey: 'deal.error.code' });
  });
});

describe('encendé tu pueblo', () => {
  it('lights a town with its first real post and numbers its founders', async () => {
    expect(await townLights(db(), 'es')).toEqual([]);
    const [rosa, luis] = [await member('Rosa'), await member('Luis')];
    await publish(rosa);
    await publish(luis, null, 'Mesa de madera de cedro');
    expect(await townLights(db(), 'es')).toMatchObject([{ code: MANAGUA, posts: 2, founders: 2 }]);
    expect(await founderOf(db(), rosa, 'es')).toEqual([{ town: 'Managua', number: 1 }]);
    expect(await founderOf(db(), luis, 'es')).toEqual([{ town: 'Managua', number: 2 }]);
  });
});

describe('la salud de la app', () => {
  it('keeps only known names, adds up per day and never repeats a failure', async () => {
    const message = readHealth({ version: '1.0.0+9', counts: { open: 3, 'sell.done': 1, stolen: 9, 'hub.open': -4 }, failures: [{ message: 'TypeError: x is undefined', place: 'Hub' }, { message: '', place: '' }] });
    expect(message.counts).toEqual([{ name: 'open', n: 3 }, { name: 'sell.done', n: 1 }]);
    await recordHealth(db(), message);
    await recordHealth(db(), message);
    expect((await db().select().from(appCounts)).find((row) => row.name === 'open')?.n).toBe(6);
    expect(await db().select({ n: appFailures.n }).from(appFailures)).toEqual([{ n: 2 }]);

    const mod = await member('Moderadora');
    await expect(appHealth(db(), { userId: mod, status: 'active' })).rejects.toMatchObject({ code: 'forbidden' });
    await db().insert(userRoles).values({ userId: mod, roleKey: 'moderator' });
    const seen = await appHealth(db(), { userId: mod, status: 'active' });
    expect(seen.counts.find((row) => row.name === 'open')).toEqual({ name: 'open', n: 6 });
    expect(await purgeAppHealth(db(), new Date(Date.now() + 90 * 86_400_000))).toBe(3);
    expect(readHealth('nonsense')).toEqual({ version: 'unknown', counts: [], failures: [] });
  });
});

describe('bloquear y reportar', () => {
  it('takes both people’s listings out of each other’s sight', async () => {
    const [rosa, luis] = [await member('Rosa'), await member('Luis')];
    await publish(rosa);
    const seen = async (viewerId: string | null) => (await browseListings(db(), { locale: 'es', viewerId })).items.length;
    expect(await seen(luis)).toBe(1);
    await db().transaction((tx) => setBlocked(tx, { userId: luis, otherUserId: rosa, on: true }));
    expect([await seen(luis), await seen(rosa), await seen(null)]).toEqual([0, 1, 1]);
    await db().transaction((tx) => setBlocked(tx, { userId: luis, otherUserId: rosa, on: false }));
    expect(await seen(luis)).toBe(1);
    await expect(db().transaction((tx) => setBlocked(tx, { userId: luis, otherUserId: luis, on: true }))).rejects.toMatchObject({ messageKey: 'safety.error.block_self' });
  });

  it('sends each report to the queue that handles it, and keeps what Roxi said', async () => {
    const [rosa, luis] = [await member('Rosa'), await member('Luis')];
    const listing = await publish(rosa);
    const [row] = await db().select({ yayId: users.yayId }).from(users).where(eq(users.id, rosa));
    const send = (input: object) => db().transaction((tx) => report(tx, luis, { kind: '', id: '', reason: 'scam', note: '', ...input }));
    expect((await send({ kind: 'listing', id: listing })).ticketCode).toMatch(/^TCK-/);
    expect((await send({ kind: 'member', id: row!.yayId })).ticketCode).toMatch(/^TCK-/);
    expect((await send({ kind: 'roxi', quote: 'Tomate dos pastillas más', reason: 'danger' })).duplicate).toBe(false);
    await expect(send({ kind: 'roxi' })).rejects.toMatchObject({ messageKey: 'safety.error.report' });
    await expect(send({ kind: 'nothing' })).rejects.toMatchObject({ messageKey: 'safety.error.report' });
  });
});
