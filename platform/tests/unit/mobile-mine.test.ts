import { describe, expect, it } from 'vitest';
import type { ListingCard } from '@/server/domains/mercadito/service';
import { ownListing } from '@/app/api/mobile/v1/mercadito/mine/view';

const BASE = 'https://yavaya.example';
const NOW = new Date('2026-12-18T12:00:00Z');
const COOLDOWN_HOURS = 24;
const RULES = { cost: 1, cooldownHours: COOLDOWN_HOURS };
/** NIO 1.500, in centavos. */
const PRICE_MINOR = 150_000;
const HOUR_MS = 3_600_000;
const TRUST_SCORE = 500;

function card(over: Partial<ListingCard> = {}): ListingCard {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    title: 'Bicicleta',
    priceMinor: PRICE_MINOR,
    currencyCode: 'NIO',
    category: 'electronics',
    condition: 'used',
    status: 'published',
    placeName: 'Managua',
    coverMediaId: 'cover',
    publishedAt: new Date('2026-12-10T00:00:00Z'),
    renewedAt: null,
    featured: false,
    trust: { score: TRUST_SCORE, statusKey: 'trust.status.ok', emailVerified: true, identityVerified: false },
    ...over,
  } as ListingCard;
}

const own = (c: ListingCard) => ownListing(c, RULES, NOW, BASE, 'es-NI', 'label');

describe('Mis anuncios offers only what the server allows', () => {
  it('a published listing can be sold, reserved, renewed once the cooldown is over, and taken down', () => {
    const shown = own(card());
    expect(shown.actions).toEqual(['sold', 'reserve', 'renew', 'withdraw']);
    expect(shown.renewableAt).toBeNull();
    expect(shown.editPath).toBe('/mercadito/00000000-0000-4000-8000-000000000001/edit');
    expect(shown.image).toBe(`${BASE}/media/cover`);
  });

  it('inside the cooldown there is no renew button, only when it opens again', () => {
    const renewedAt = new Date(NOW.getTime() - HOUR_MS);
    const shown = own(card({ renewedAt }));
    expect(shown.actions).not.toContain('renew');
    expect(shown.renewableAt).toBe(new Date(renewedAt.getTime() + COOLDOWN_HOURS * HOUR_MS).toISOString());
  });

  it('while renewing has no price, it is never offered', () => {
    expect(ownListing(card(), { cost: null, cooldownHours: COOLDOWN_HOURS }, NOW, BASE, 'es-NI', 'label').actions).toEqual(['sold', 'reserve', 'withdraw']);
  });

  it('a reserved listing can be released, sold or taken down, never renewed', () => {
    expect(own(card({ status: 'reserved' })).actions).toEqual(['sold', 'unreserve', 'withdraw']);
  });

  it('sold, withdrawn and removed listings are history: no actions, no edit', () => {
    const shown = ['sold', 'withdrawn', 'removed'].map((status) => own(card({ status })));
    expect(shown.map((s) => s.actions)).toEqual([[], [], []]);
    expect(shown.map((s) => s.editPath)).toEqual([null, null, null]);
  });
});
