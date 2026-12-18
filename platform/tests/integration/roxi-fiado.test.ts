import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { locations, roxiFiadoPeople, userProfiles, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { businessSummary } from '@/server/domains/roxi/business';
import { addPerson, fiadoBook, fiadoPerson, forgetPerson, normalizePhone, recordFiado, voidFiado } from '@/server/domains/roxi/fiado';
import { resetTransactionalData } from '../helpers/database';

/**
 * La libreta del fiado (docs/roxi/ROADMAP.md, item 3): who owes the member
 * and how much, summed by the database per person; names sealed; nothing
 * readable by another member; a retried tap recorded once.
 */

const context = { networkHash: null, addressHash: 'roxi-fiado-test', deviceFingerprint: null, userAgent: 'vitest' };

async function member(placeCode: string | null = 'ca.ni.mn.managua') {
  const { userId } = await register(
    db(),
    { email: `fiado-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Doña Rosa', locale: 'es', acceptedTerms: true },
    context,
  );
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  if (placeCode) {
    const [place] = await db().select({ id: locations.id }).from(locations).where(eq(locations.code, placeCode)).limit(1);
    await db().update(userProfiles).set({ locationId: place!.id }).where(eq(userProfiles.userId, userId));
  }
  return userId;
}

const entry = () => crypto.randomUUID();

beforeEach(async () => {
  await resetTransactionalData();
});

afterAll(async () => {
  await closeDb();
});

describe('libreta del fiado', () => {
  it('adds the country prefix to a local number and keeps international ones', () => {
    expect(normalizePhone('8888-7777', '+505')).toBe('50588887777');
    expect(normalizePhone('+504 9999 8888', '+505')).toBe('50499998888');
    expect(normalizePhone('00504 9999 8888', '+505')).toBe('50499998888');
    expect(normalizePhone('', '+505')).toBe('');
    expect(normalizePhone('123', '+505')).toBeNull();
  });

  it('sums what each person owes, in the member\u2019s currency, and the business summary agrees', async () => {
    const userId = await member();
    const { id: julio } = await addPerson(db(), userId, { name: '  Don   Julio ', phone: '8888 7777' });
    const { id: ana } = await addPerson(db(), userId, { name: 'Ana', phone: '' });
    await recordFiado(db(), userId, { personId: julio, kind: 'owed_to_me', amount: '1.800', note: 'arroz y aceite', entryId: entry() });
    await recordFiado(db(), userId, { personId: julio, kind: 'paid_to_me', amount: 500, entryId: entry() });
    await recordFiado(db(), userId, { personId: ana, kind: 'owed_to_me', amount: 120, entryId: entry() });

    const book = await fiadoBook(db(), userId);
    expect(book.currency).toBe('NIO');
    expect(book.people.map((p) => [p.name, p.phone, p.balances])).toEqual([
      ['Don Julio', '50588887777', [{ currency: 'NIO', amount: 1300 }]],
      ['Ana', null, [{ currency: 'NIO', amount: 120 }]],
    ]);
    expect(book.owed).toEqual([{ currency: 'NIO', amount: 1420 }]);

    const [today] = book.people.map((p) => p.lastDay);
    const [summary] = await businessSummary(db(), userId, { from: today!, to: today! });
    expect(summary!.owedToMe).toBe(1420);
  });

  it('seals the name and phone in the database', async () => {
    const userId = await member();
    await addPerson(db(), userId, { name: 'Don Julio', phone: '88887777' });
    const [row] = await db().select().from(roxiFiadoPeople).where(eq(roxiFiadoPeople.userId, userId));
    expect(row!.nameSealed).not.toContain('Julio');
    expect(row!.phoneSealed).not.toContain('8888');
  });

  it('records a retried tap once and lets a mistake be crossed out', async () => {
    const userId = await member();
    const { id } = await addPerson(db(), userId, { name: 'Ana', phone: '' });
    const tap = entry();
    const first = await recordFiado(db(), userId, { personId: id, kind: 'owed_to_me', amount: 200, entryId: tap });
    const again = await recordFiado(db(), userId, { personId: id, kind: 'owed_to_me', amount: 200, entryId: tap });
    expect(again.id).toBe(first.id);
    expect((await fiadoBook(db(), userId)).owed).toEqual([{ currency: 'NIO', amount: 200 }]);

    await voidFiado(db(), userId, { personId: id, entryId: tap });
    const page = await fiadoPerson(db(), userId, id);
    expect(page.lines).toHaveLength(1);
    expect(page.lines[0]!.voided).toBe(true);
    expect(page.person.balances).toEqual([]);
  });

  it('keeps one member\u2019s book closed to another', async () => {
    const owner = await member();
    const stranger = await member();
    const { id } = await addPerson(db(), owner, { name: 'Ana', phone: '' });
    await expect(fiadoPerson(db(), stranger, id)).rejects.toMatchObject({ code: 'not_found' });
    await expect(recordFiado(db(), stranger, { personId: id, kind: 'owed_to_me', amount: 50, entryId: entry() })).rejects.toMatchObject({ code: 'not_found' });
    await expect(forgetPerson(db(), stranger, id)).rejects.toMatchObject({ code: 'not_found' });
    expect((await fiadoBook(db(), stranger)).people).toEqual([]);
  });

  it('asks for a place before writing a debt, and forgets a person with everything about them', async () => {
    const nowhere = await member(null);
    const { id: someone } = await addPerson(db(), nowhere, { name: 'Ana', phone: '' });
    await expect(recordFiado(db(), nowhere, { personId: someone, kind: 'owed_to_me', amount: 50, entryId: entry() })).rejects.toMatchObject({ code: 'validation_failed' });

    const userId = await member();
    const { id } = await addPerson(db(), userId, { name: 'Ana', phone: '' });
    await recordFiado(db(), userId, { personId: id, kind: 'owed_to_me', amount: 75, entryId: entry() });
    await forgetPerson(db(), userId, id);
    const book = await fiadoBook(db(), userId);
    expect(book.people).toEqual([]);
    expect(book.owed).toEqual([]);
  });
});
