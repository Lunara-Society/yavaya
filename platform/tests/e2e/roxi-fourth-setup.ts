import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { foodPrices, locations, roxiMind, userProfiles, users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { register } from '@/server/domains/identity/service';

/**
 * The founder, a traveller and her sister, and the official prices of two months, for roxi-fourth.cjs, in a LOCAL database
 * only. The founder's email goes into PRIMARY_ADMIN_EMAIL.
 *
 *   npx tsx --conditions=react-server tests/e2e/roxi-fourth-setup.ts > /tmp/roxi-fourth.json
 */
const PASSWORD = 'a-sufficiently-long-passphrase';

async function person(displayName: string, founder = false) {
  const email = `e2e-fourth-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const { userId } = await register(db(), { email, password: PASSWORD, displayName, locale: 'es', acceptedTerms: true }, { networkHash: null, addressHash: `e2e-${crypto.randomUUID()}`, deviceFingerprint: null, userAgent: 'e2e' });
  await db().update(users).set({ status: 'active', emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  const [managua] = await db().select({ id: locations.id }).from(locations).where(eq(locations.code, 'ca.ni.mn.managua'));
  await db().update(userProfiles).set({ locationId: managua!.id }).where(eq(userProfiles.userId, userId));
  if (founder) await db().transaction((tx) => grantRole(tx, { userId, roleKey: 'admin', grantedBy: null }));
  return email;
}
/** The last month that ended and the one before, whatever day this runs. */
const month = (back: number) => { const now = new Date(); return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1)).toISOString().slice(0, 7); };

async function main() {
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('roxi-fourth-setup only runs against a local database.');
  await db().delete(roxiMind);
  await db().delete(foodPrices);
  const row = (country: string, food: string, unit: string, amount: number, back: number, currency = 'NIO') => ({ country, food, kind: 'shop', place: 'country', unit, amount, currency, month: month(back), source: 'inide', origin: 'INIDE' });
  await db().insert(foodPrices).values([1, 2, 3, 4].flatMap((back) => [row('ni', 'rice', 'lb', 2213 + back, back), row('ni', 'cheese', 'lb', 11_403 - back * 300, back), row('ni', 'onion', 'lb', 5428 + back * 700, back), row('ni', 'eggs', 'dozen', 8927, back), row('ni', 'laundry_soap', 'each', 2892, back), row('ni', 'basket', 'each', 2_185_595 - back * 9000, back), row('sv', 'rice', 'lb', 50, back, 'USD')]));
  console.log(JSON.stringify({ password: PASSWORD, founder: await person('Fundador', true), ana: await person('Ana Prueba'), rosa: await person('Rosa Prueba') }));
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => closeDb());
