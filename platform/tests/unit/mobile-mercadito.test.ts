import { describe, expect, it } from 'vitest';
import type { ListingDetail } from '@/server/domains/mercadito/service';
import { appListing, visibleTo } from '@/app/api/mobile/v1/mercadito/view';

const SELLER = 'seller-user';
const BUYER = 'buyer-user';
const BASE = 'https://yavaya.example';
/** ARS 1.200, in centavos. */
const PRICE_MINOR = 120_000;

function listing(over: Partial<ListingDetail> = {}, whatsapp: string | null = '+5491100000000'): ListingDetail {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    title: 'Bicicleta',
    priceMinor: PRICE_MINOR,
    currencyCode: 'ARS',
    category: 'electronics',
    condition: 'used',
    status: 'published',
    placeName: 'Rosario',
    coverMediaId: 'cover',
    publishedAt: new Date('2026-12-01T00:00:00Z'),
    renewedAt: null,
    featured: false,
    featuredUntil: null,
    description: 'Como nueva',
    flags: [],
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    locationId: 'loc',
    placeTrail: ['Argentina', 'Rosario'],
    photos: [{ mediaId: 'p1', width: 1, height: 1 }],
    seller: { userId: SELLER, yayId: 'YAY1', displayName: 'Ana', memberSince: new Date('2026-01-01T00:00:00Z'), whatsappE164: whatsapp, phoneVerified: true },
    ...over,
  } as ListingDetail;
}

const words = { category: 'Electrónica', condition: 'Usado', contactMessage: (title: string, url: string) => `Hola, ${title} ${url}` };
const view = (l: ListingDetail, userId: string | null) => appListing(l, { userId, canModerate: false }, BASE, 'es-AR', words);

describe('the app sees a listing exactly as the listing page does', () => {
  it('live and sold listings are public; others only for their seller or a moderator', () => {
    expect(visibleTo(listing(), { userId: null, canModerate: false })).toBe(true);
    expect(visibleTo(listing({ status: 'sold' }), { userId: null, canModerate: false })).toBe(true);
    const hidden = listing({ status: 'removed' });
    expect(visibleTo(hidden, { userId: null, canModerate: false })).toBe(false);
    expect(visibleTo(hidden, { userId: BUYER, canModerate: false })).toBe(false);
    expect(visibleTo(hidden, { userId: SELLER, canModerate: false })).toBe(true);
    expect(visibleTo(hidden, { userId: BUYER, canModerate: true })).toBe(true);
  });

  it('a signed-in buyer gets the seller’s WhatsApp with the listing in the message', () => {
    const shown = view(listing(), BUYER);
    expect(shown.own).toBe(false);
    // The seller's wa.me link with a prefilled text. Matches "https://wa.me/5491100000000?text=Hola";
    // rejects "https://wa.me/+5491100000000" and links without ?text=.
    // Try it: https://regex101.com/?regex=%5Ehttps%3A%5C%2F%5C%2Fwa%5C.me%5C%2F5491100000000%5C%3Ftext%3D
    const WA_WITH_TEXT = /^https:\/\/wa\.me\/5491100000000\?text=/;
    expect(shown.contact).toEqual({ kind: 'whatsapp', href: expect.stringMatching(WA_WITH_TEXT) });
    expect(decodeURIComponent((shown.contact as { href: string }).href)).toContain(`${BASE}/mercadito/${shown.id}`);
    expect(shown.photos).toEqual([`${BASE}/media/p1`]);
  });

  it('signed out: asked to sign in, never shown the number', () => {
    expect(view(listing(), null).contact).toEqual({ kind: 'sign_in' });
  });

  it('no contact on your own listing, on a sold one, or when the seller left no WhatsApp', () => {
    expect(view(listing(), SELLER)).toMatchObject({ own: true, contact: null });
    expect(view(listing({ status: 'sold' }), BUYER).contact).toBeNull();
    expect(view(listing({}, null), BUYER).contact).toBeNull();
  });
});
