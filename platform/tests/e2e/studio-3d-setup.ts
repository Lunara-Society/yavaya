import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { setPass } from '@/server/domains/studio-3d/pass';

/**
 * A member with a pass to the 3D studio and one without, for studio-3d.cjs, in
 * a LOCAL database only.
 *
 *   npx tsx --conditions=react-server tests/e2e/studio-3d-setup.ts > /tmp/studio-3d.json
 */
const PASSWORD = 'a-sufficiently-long-passphrase';
async function person(displayName: string) {
  const email = `e2e-studio-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const { userId } = await register(db(), { email, password: PASSWORD, displayName, locale: 'es', acceptedTerms: true }, { networkHash: null, addressHash: `e2e-${crypto.randomUUID()}`, deviceFingerprint: null, userAgent: 'e2e' });
  await db().update(users).set({ status: 'active', emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  return { email, userId };
}
async function main() {
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('studio-3d-setup only runs against a local database.');
  const [inside, outside] = [await person('Marta Prueba'), await person('Otra Persona')];
  await db().transaction((tx) => setPass(tx, { userId: inside.userId, subscriptionId: 'sub_e2estudio3d', periodStart: new Date(), periodEnd: new Date(Date.now() + 30 * 86_400_000) }));
  console.log(JSON.stringify({ password: PASSWORD, inside: inside.email, outside: outside.email }));
}
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
