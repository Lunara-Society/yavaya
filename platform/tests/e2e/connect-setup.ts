import 'dotenv/config';
import { eq, sql } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { mercaditoListings, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';

/**
 * A member with one listing, for connect.cjs, in a LOCAL database only.
 *
 *   npx tsx --conditions=react-server tests/e2e/connect-setup.ts > /tmp/connect.json
 */
const PASSWORD = 'a-sufficiently-long-passphrase';

async function main() {
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('connect-setup only runs against a local database.');
  const email = `e2e-connect-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const { userId } = await register(db(), { email, password: PASSWORD, displayName: 'Marta Prueba', locale: 'es', acceptedTerms: true }, { networkHash: null, addressHash: `e2e-${crypto.randomUUID()}`, deviceFingerprint: null, userAgent: 'e2e' });
  await db().update(users).set({ status: 'active', emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  await db().insert(mercaditoListings).values({ id: crypto.randomUUID(), sellerUserId: userId, title: 'Bicicleta de prueba', description: 'Una bicicleta que solo existe en esta prueba.', priceMinor: 150_000, currencyCode: 'NIO', category: 'sports', condition: 'used', status: 'published', locationId: sql`(select id from locations where level = 'city' limit 1)` });
  console.log(JSON.stringify({ email, password: PASSWORD }));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
