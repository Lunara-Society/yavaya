import 'dotenv/config';
import { eq, sql } from 'drizzle-orm';
import sharp from 'sharp';
import { closeDb, db } from '@/server/db/client';
import { mercaditoListingPhotos, mercaditoListings, users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { register } from '@/server/domains/identity/service';
import { insertMediaRows, storeImages } from '@/server/domains/media/service';

/**
 * The founder with a listing and its photo, and another administrator, for
 * film-ads.cjs, in a LOCAL database and bucket only.
 *
 *   npx tsx --conditions=react-server tests/e2e/film-ads-setup.ts > /tmp/film-ads.json
 */
const PASSWORD = 'a-sufficiently-long-passphrase';

async function person(displayName: string) {
  const email = `e2e-ads-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const { userId } = await register(db(), { email, password: PASSWORD, displayName, locale: 'es', acceptedTerms: true }, { networkHash: null, addressHash: `e2e-${crypto.randomUUID()}`, deviceFingerprint: null, userAgent: 'e2e' });
  await db().update(users).set({ status: 'active', emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  await db().transaction((tx) => grantRole(tx, { userId, roleKey: 'admin', grantedBy: null }));
  return { email, userId };
}

async function main() {
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('film-ads-setup only runs against a local database.');
  const founder = await person('Fundador');
  const photo = await sharp({ create: { width: 900, height: 900, channels: 3, background: '#a8542a' } }).composite([{ input: Buffer.from('<svg width="900" height="900"><circle cx="450" cy="450" r="260" fill="#e8c96c"/></svg>') }]).png().toBuffer();
  const stored = await storeImages({ ownerUserId: founder.userId, purpose: 'mercadito', files: [photo] });
  const id = crypto.randomUUID();
  await db().transaction(async (tx) => {
    await insertMediaRows(tx, { ownerUserId: founder.userId, purpose: 'mercadito', images: stored });
    await tx.insert(mercaditoListings).values({ id, sellerUserId: founder.userId, title: 'Lámpara de barro', description: 'Una lámpara que solo existe en esta prueba.', priceMinor: 90_000, currencyCode: 'NIO', category: 'home', condition: 'used', status: 'published', locationId: sql`(select id from locations where level = 'city' limit 1)` });
    await tx.insert(mercaditoListingPhotos).values({ listingId: id, mediaId: stored[0]!.id, position: 0 });
  });
  console.log(JSON.stringify({ password: PASSWORD, founder: founder.email, other: (await person('Otra Persona')).email }));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
