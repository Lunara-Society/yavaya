/**
 * People for trying the app's own endpoints and pages by hand or from a
 * browser: Carmen, who needs company; Lucía, who keeps it; and a moderator.
 * Prints their session tokens as JSON. Only ever run against a test database.
 */
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { userRoles, users } from '@/server/db/schema';
import { createSession } from '@/server/auth/session';
import { register } from '@/server/domains/identity/service';

const context = { networkHash: null, addressHash: 'app-setup', deviceFingerprint: null, userAgent: 'app-setup' };

async function person(displayName: string) {
  const { userId } = await register(db(), { email: `app-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName, locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  const { token } = await createSession(db(), { userId });
  return { userId, token };
}

async function main() {
  if (!process.env.DATABASE_URL?.includes('test')) throw new Error('test database only');
  const [carmen, lucia, mod] = [await person('Carmen Ruiz'), await person('Lucía Morales'), await person('Moderadora')];
  await db().insert(userRoles).values({ userId: mod.userId, roleKey: 'moderator' });
  console.log(JSON.stringify({ carmen: carmen.token, lucia: lucia.token, mod: mod.token }));
  await closeDb();
}
void main();
