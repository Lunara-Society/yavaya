import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { locations, roxiTrustedContacts, userProfiles, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { clearTrustedContact, setTrustedContact, trustedContact } from '@/server/domains/roxi/safety';
import { resetTransactionalData } from '../helpers/database';

/**
 * Encuentro seguro's trusted contact: the member's own choice, sealed, with
 * the member's country code added to a local number, one per member.
 */

const context = { networkHash: null, addressHash: 'roxi-safety-test', deviceFingerprint: null, userAgent: 'vitest' };

async function member() {
  const { userId } = await register(
    db(),
    { email: `safety-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Vecina', locale: 'es', acceptedTerms: true },
    context,
  );
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  const [place] = await db().select({ id: locations.id }).from(locations).where(eq(locations.code, 'ca.ni.mn.managua')).limit(1);
  await db().update(userProfiles).set({ locationId: place!.id }).where(eq(userProfiles.userId, userId));
  return userId;
}

beforeEach(async () => {
  await resetTransactionalData();
});

afterAll(async () => {
  await closeDb();
});

describe('trusted contact', () => {
  it('saves one contact, sealed, with the country code, and replaces it when changed', async () => {
    const userId = await member();
    expect(await trustedContact(db(), userId)).toBeNull();
    await setTrustedContact(db(), userId, { name: 'Mamá', phone: '8888 7777' });
    expect(await trustedContact(db(), userId)).toEqual({ name: 'Mamá', phone: '50588887777' });

    const [row] = await db().select().from(roxiTrustedContacts).where(eq(roxiTrustedContacts.userId, userId));
    expect(row!.nameSealed).not.toContain('Mamá');
    expect(row!.phoneSealed).not.toContain('8888');

    await setTrustedContact(db(), userId, { name: 'Tía Marta', phone: '+504 9999 8888' });
    expect(await trustedContact(db(), userId)).toEqual({ name: 'Tía Marta', phone: '50499998888' });
    expect(await db().select().from(roxiTrustedContacts).where(eq(roxiTrustedContacts.userId, userId))).toHaveLength(1);
  });

  it('needs a name and a phone, and forgets the contact when asked', async () => {
    const userId = await member();
    await expect(setTrustedContact(db(), userId, { name: '', phone: '88887777' })).rejects.toMatchObject({ code: 'validation_failed' });
    await expect(setTrustedContact(db(), userId, { name: 'Mamá', phone: '' })).rejects.toMatchObject({ code: 'validation_failed' });
    await setTrustedContact(db(), userId, { name: 'Mamá', phone: '88887777' });
    await clearTrustedContact(db(), userId);
    expect(await trustedContact(db(), userId)).toBeNull();
  });

  it('is each member\u2019s own', async () => {
    const owner = await member();
    const other = await member();
    await setTrustedContact(db(), owner, { name: 'Mamá', phone: '88887777' });
    expect(await trustedContact(db(), other)).toBeNull();
  });
});
