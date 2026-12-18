import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { locations, mercaditoListings, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { priceCheck } from '@/server/domains/mercadito/service';
import { roxiPriceCheck } from '@/server/domains/roxi/service';
import { MERCADITO_RULES } from '@/config/business-rules';
import { resetTransactionalData } from '../helpers/database';

const context = { networkHash: null, addressHash: 'roxi-price-test', deviceFingerprint: null, userAgent: 'vitest' };
let managuaId: string;
let seller: string;

async function listing(title: string, priceMinor: number, extra: Partial<typeof mercaditoListings.$inferInsert> = {}) {
  await db().insert(mercaditoListings).values({ id: crypto.randomUUID(), sellerUserId: seller, title, description: title, priceMinor, currencyCode: 'NIO', category: 'sports', condition: 'used', locationId: managuaId, publishedAt: new Date(), ...extra });
}

beforeEach(async () => {
  await resetTransactionalData();
  const [managua] = await db().select().from(locations).where(eq(locations.code, 'ca.ni.mn.managua')).limit(1);
  managuaId = managua!.id;
  ({ userId: seller } = await register(db(), { email: `rp-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Vende', locale: 'es', acceptedTerms: true }, context));
  await db().update(users).set({ status: 'active' }).where(eq(users.id, seller));
});
afterAll(async () => { await closeDb(); });

describe("Roxi's fair-price check", () => {
  it('says how many it saw, and nothing more, below the minimum', async () => {
    for (let i = 0; i < MERCADITO_RULES.priceCheckMinListings - 1; i++) await listing(`Bicicleta ${i}`, 100_000);
    expect(await priceCheck(db(), { query: 'bicicleta' })).toEqual({ found: MERCADITO_RULES.priceCheckMinListings - 1, enough: false });
  });

  it('gives the middle price and the usual range of similar listings, sold ones included', async () => {
    const prices = [100_000, 120_000, 150_000, 180_000, 200_000];
    for (const [i, price] of prices.entries()) await listing(`Bicicleta de montaña ${i}`, price, i === 0 ? { status: 'sold' } : {});
    await listing('Refrigeradora', 900_000);
    await listing('Bicicleta vieja', 5_000, { publishedAt: new Date(Date.now() - (MERCADITO_RULES.priceCheckDays + 1) * 86_400_000) });
    await listing('Bicicleta retirada', 1_000, { status: 'withdrawn' });
    expect(await priceCheck(db(), { query: 'bicicleta' })).toEqual({ found: 5, enough: true, currencyCode: 'NIO', lowMinor: 120_000, medianMinor: 150_000, highMinor: 180_000 });

    const answer = await roxiPriceCheck(db(), { locale: 'es', query: 'bicicleta', place: 'Managua' });
    expect(answer.enough).toBe(true);
    expect(answer.place).toBeTruthy();
    if (answer.enough) expect(answer.median).toContain('1');
  });
});
