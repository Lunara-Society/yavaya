import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { demoContent, locations, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { boardInputSchema, createBoardPost } from '@/server/domains/boards/service';
import { weeklyRoundup } from '@/server/domains/discovery/roundup';
import { resetTransactionalData } from '../helpers/database';

/**
 * The weekly roundup against the real database: a real post is counted, a
 * registered demo account's post is not, and an empty week is empty.
 */

const context = { networkHash: null, addressHash: 'roundup-test', deviceFingerprint: null, userAgent: 'vitest' };
const DEMO_LIFETIME_MS = 86_400_000;
let placeId = '';

async function person() {
  const { userId } = await register(
    db(),
    { email: `roundup-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Vecina', locale: 'es', acceptedTerms: true },
    context,
  );
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  return userId;
}

const post = (authorUserId: string) =>
  db().transaction((tx) =>
    createBoardPost(tx, {
      authorUserId,
      input: boardInputSchema.parse({ district: 'barrio', subdistrict: 'utilities', kind: 'offer', title: 'Corte de agua mañana temprano', body: 'Cortan el agua de ocho a doce en toda la colonia, avisen a los vecinos.', priceText: '', locationId: placeId }),
    }),
  );

beforeAll(async () => {
  const [place] = await db().select({ id: locations.id }).from(locations).where(eq(locations.level, 'city')).orderBy(locations.code).limit(1);
  placeId = place!.id;
});

beforeEach(async () => {
  await resetTransactionalData();
});

afterAll(async () => {
  await closeDb();
});

describe('weekly roundup', () => {
  it('is empty when nothing happened', async () => {
    const roundup = await weeklyRoundup(db(), { locale: 'es' });
    expect(roundup.total).toBe(0);
    expect(roundup.districts).toEqual([]);
  });

  it('counts a real post and leaves out a demo account\u2019s', async () => {
    await post(await person());
    const demo = await person();
    await db().insert(demoContent).values({ subjectType: 'user', subjectId: demo, district: 'barrio', expiresAt: new Date(Date.now() + DEMO_LIFETIME_MS) });
    await post(demo);

    const roundup = await weeklyRoundup(db(), { locale: 'es' });
    expect(roundup.districts).toEqual([{ key: 'barrio', week: 1 }]);
    expect(roundup.total).toBe(1);
  });
});
