import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { register } from '@/server/domains/identity/service';

/**
 * The founder and another administrator, for film-studio.cjs, in a LOCAL
 * database only. The first one's email goes into PRIMARY_ADMIN_EMAIL.
 *
 *   npx tsx --conditions=react-server tests/e2e/film-studio-setup.ts > /tmp/film-studio.json
 */
const PASSWORD = 'a-sufficiently-long-passphrase';

async function person(name: string) {
  const email = `e2e-film-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const { userId } = await register(db(), { email, password: PASSWORD, displayName: name, locale: 'es', acceptedTerms: true }, { networkHash: null, addressHash: `e2e-${crypto.randomUUID()}`, deviceFingerprint: null, userAgent: 'e2e' });
  await db().update(users).set({ status: 'active', emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  await db().transaction((tx) => grantRole(tx, { userId, roleKey: 'admin', grantedBy: null }));
  return { email };
}

async function main() {
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('film-studio-setup only runs against a local database.');
  console.log(JSON.stringify({ password: PASSWORD, founder: await person('Fundador'), other: await person('Otra Persona') }));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
