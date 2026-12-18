import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { demoContent, locations, mercaditoListings, miradorOffers, miradorVideos, userProfiles, users } from '@/server/db/schema';
import { createTranslator } from '@/i18n';
import { register } from '@/server/domains/identity/service';
import { screenDistrict, screenReel, type ScreenVideo } from '@/server/domains/mirador/screen';
import { resetTransactionalData } from '../helpers/database';

/**
 * The home page's screen (docs/mirador/README.md, "The home screen"): real
 * members' videos only, a district's film first, and one button per video
 * that does only what the thing's own page does — WhatsApp with the message
 * written for a signed-in member, never on their own video.
 */

const context = { networkHash: null, addressHash: 'mirador-screen', deviceFingerprint: null, userAgent: 'vitest' };
const t = createTranslator('es');
const HOUR_MS = 3_600_000;
const FILMS = 8;
const WHATSAPP = '+50588887777';
let placeId = '';

async function person(name: string, whatsapp: string | null = null) {
  const { userId } = await register(db(), { email: `screen-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  if (whatsapp) await db().update(userProfiles).set({ whatsappE164: whatsapp }).where(eq(userProfiles.userId, userId));
  return userId;
}

/** A video already encoded and published (the encoding itself is mirador.test.ts's business). */
async function video(creatorUserId: string, extra: Partial<typeof miradorVideos.$inferInsert> = {}) {
  const [row] = await db()
    .insert(miradorVideos)
    .values({ creatorUserId, status: 'ready', caption: 'Del día', locationId: placeId, publishedAt: new Date(), durationMs: 15000, width: 720, height: 1280, ...extra })
    .returning({ id: miradorVideos.id });
  return row!.id;
}

async function offer(videoId: string, creatorUserId: string, kind: string, category: string, title: string) {
  await db().insert(miradorOffers).values({
    videoId, creatorUserId, kind, category, title, priceMinor: kind === 'sale' ? 8000 : null, currency: 'NIO', quantity: 6, remaining: 6,
    pickupLocationId: placeId, availableUntil: new Date(Date.now() + 6 * HOUR_MS),
  });
}

const reel = (viewerId: string | null, district: string | null = null) => screenReel(db(), { district, viewer: { userId: viewerId, placeCode: null, language: 'es' }, t });
const videosOf = (items: Awaited<ReturnType<typeof reel>>) => items.filter((item): item is ScreenVideo => item.kind === 'video');

beforeAll(async () => {
  const [city] = await db().select({ id: locations.id }).from(locations).where(eq(locations.code, 'ca.ni.mn.managua')).limit(1);
  placeId = city!.id;
});

beforeEach(async () => {
  await resetTransactionalData();
});

afterAll(async () => {
  await closeDb();
});

describe('home screen', () => {
  it('orders a cook\u2019s food in one tap, on WhatsApp for a member, never on their own video', async () => {
    const cook = await person('Doña Rosa', WHATSAPP);
    const id = await video(cook);
    await offer(id, cook, 'sale', 'food', 'Nacatamales');
    const buyer = await person('Ana');

    const [visitorView] = videosOf(await reel(null));
    expect(visitorView!.action).toMatchObject({ kind: 'order', label: 'Pedir', page: `/mirador/v/${id}`, whatsapp: null, signIn: true });

    const [memberView] = videosOf(await reel(buyer));
    expect(memberView!.action!.whatsapp).toContain('https://wa.me/50588887777?text=');
    expect(decodeURIComponent(memberView!.action!.whatsapp!)).toContain('Hola Doña Rosa, vi tu video en Yavaya y quiero pedir «Nacatamales»');

    const [ownView] = videosOf(await reel(cook));
    expect(ownView!.action).toMatchObject({ kind: 'order', whatsapp: null, signIn: false });
  });

  it('chooses the button by what the video is about', async () => {
    const helper = await person('Iglesia', WHATSAPP);
    const giver = await person('Vecino');
    const seller = await person('Pedro', WHATSAPP);
    const buyer = await person('Ana');
    await offer(await video(helper), helper, 'need', 'help', 'Comedor infantil');
    await offer(await video(giver), giver, 'free', 'clothes', 'Ropa de niño');
    const listingId = crypto.randomUUID();
    await db().insert(mercaditoListings).values({ id: listingId, sellerUserId: seller, title: 'Bicicleta', description: 'Bicicleta', priceMinor: 350000, currencyCode: 'NIO', category: 'sports', condition: 'used', locationId: placeId, publishedAt: new Date() });
    await video(seller, { district: 'mercadito', linkType: 'mercadito_listing', linkId: listingId });

    const actions = new Map(videosOf(await reel(buyer)).map((item) => [item.creator.name, item.action]));
    expect(actions.get('Iglesia')).toMatchObject({ kind: 'help', label: 'Quiero ayudar' });
    expect(actions.get('Vecino')).toMatchObject({ kind: 'want', label: 'Lo quiero', whatsapp: null });
    expect(actions.get('Pedro')).toMatchObject({ kind: 'want', label: 'Lo quiero', page: `/mercadito/${listingId}` });
    expect(decodeURIComponent(actions.get('Pedro')!.whatsapp!)).toContain('me interesa «Bicicleta»');
  });

  it('shows only real, live videos: no demo account, nothing removed', async () => {
    const real = await person('Real');
    const demo = await person('Demo');
    await db().insert(demoContent).values({ subjectType: 'user', subjectId: demo, district: 'mercadito', expiresAt: new Date(Date.now() + 24 * HOUR_MS) });
    await video(real);
    await video(demo);
    await video(real, { removedAt: new Date(), removedReason: 'creator' });
    await video(real, { status: 'processing' });
    expect(videosOf(await reel(null)).map((item) => item.creator.name)).toEqual(['Real']);
  });

  it('puts videos from the viewer’s place before newer ones from elsewhere', async () => {
    const [elsewhere] = await db().select({ id: locations.id }).from(locations).where(eq(locations.code, 'ca.hn')).limit(1);
    const near = await person('Cerca');
    const far = await person('Lejos');
    await video(near, { publishedAt: new Date(Date.now() - HOUR_MS) });
    await video(far, { locationId: elsewhere!.id });
    const items = await screenReel(db(), { district: null, viewer: { userId: null, placeCode: 'ca.ni', language: 'es' }, t });
    expect(videosOf(items).map((item) => item.creator.name)).toEqual(['Cerca', 'Lejos']);
  });

  it('puts a district\u2019s film first and keeps to that district; with none, videos then every film', async () => {
    const seller = await person('Pedro');
    const listingId = crypto.randomUUID();
    await db().insert(mercaditoListings).values({ id: listingId, sellerUserId: seller, title: 'Bicicleta', description: 'Bicicleta', priceMinor: 350000, currencyCode: 'NIO', category: 'sports', condition: 'used', locationId: placeId, publishedAt: new Date() });
    const inMercadito = await video(seller, { district: 'mercadito', linkType: 'mercadito_listing', linkId: listingId });
    await video(seller);

    const mercadito = await reel(null, 'mercadito');
    expect(mercadito[0]).toMatchObject({ kind: 'film', district: 'mercadito', title: 'Mercadito' });
    expect(mercadito.slice(1).map((item) => (item.kind === 'video' ? item.id : item.kind))).toEqual([inMercadito]);

    const all = await reel(null);
    expect(videosOf(all)).toHaveLength(2);
    expect(all.slice(-FILMS).every((item) => item.kind === 'film')).toBe(true);
    expect((await reel(null, 'hogar')).filter((item) => item.kind === 'film')).toEqual([]);
  });

  it('accepts the site\u2019s district keys and nothing else', () => {
    expect(screenDistrict('works')).toBe('work');
    expect(screenDistrict('barrio')).toBe('barrio');
    expect(screenDistrict('violeta')).toBe('violeta');
    expect(screenDistrict('admin')).toBeNull();
    expect(screenDistrict(null)).toBeNull();
  });
});
