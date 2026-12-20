import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { auditEvents, miradorVideos, roxiFiadoPeople, sessions, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { addPerson } from '@/server/domains/roxi/fiado';
import { createSession } from '@/server/auth/session';
import { resetTransactionalData } from '../helpers/database';

/**
 * Account deletion (Google Play; CONFIGURATION.md, "Account deletion"): personal data and the
 * member's content go at once, the kept records point at a nameless row, and the email is free
 * to open a new account.
 */

const context = { networkHash: null, addressHash: 'account-deletion', deviceFingerprint: null, userAgent: 'vitest' };

async function member(email: string) {
  const { userId, yayId } = await register(db(), { email, password: 'a-sufficiently-long-passphrase', displayName: 'Marta López', locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active', phoneE164: '+50588887777' }).where(eq(users.id, userId));
  return { userId, yayId };
}

beforeEach(async () => {
  await resetTransactionalData();
});

afterAll(async () => {
  await closeDb();
});

describe('account deletion', () => {
  it('erases the person, removes their content, ends every session and keeps a nameless audit trail', async () => {
    const email = `delete-${crypto.randomUUID()}@example.com`;
    const { userId, yayId } = await member(email);
    await db().transaction((tx) => createSession(tx, { userId }));
    await db().transaction((tx) => addPerson(tx, userId, { name: 'Don Pedro', phone: null }));
    const [video] = await db()
      .insert(miradorVideos)
      .values({ creatorUserId: userId, status: 'ready', caption: 'Mi tienda', publishedAt: new Date(), originalKey: 'mirador/original.mp4', playbackKey: 'mirador/play.mp4', posterKey: 'mirador/poster.jpg' })
      .returning({ id: miradorVideos.id });

    const keys = await db().transaction((tx) => deleteOwnAccount(tx, { userId }));

    expect(keys.sort()).toEqual(['mirador/original.mp4', 'mirador/play.mp4', 'mirador/poster.jpg']);
    const [row] = await db().select().from(users).where(eq(users.id, userId));
    expect(row!.status).toBe('deactivated');
    expect(row!.deactivatedAt).not.toBeNull();
    expect(row!.email).not.toContain('example.com');
    expect(row!.phoneE164).toBeNull();
    expect(row!.displayName).toBe(`YAY-${yayId}`);
    expect(row!.yayId).toBe(yayId);
    const [removed] = await db().select({ status: miradorVideos.status, reason: miradorVideos.removedReason }).from(miradorVideos).where(eq(miradorVideos.id, video!.id));
    expect(removed).toEqual({ status: 'removed', reason: 'account_deleted' });
    expect(await db().select().from(sessions).where(eq(sessions.userId, userId))).toHaveLength(0);
    expect(await db().select().from(roxiFiadoPeople).where(eq(roxiFiadoPeople.userId, userId))).toHaveLength(0);
    const audit = await db().select().from(auditEvents).where(and(eq(auditEvents.action, 'identity.account_deleted'), eq(auditEvents.subjectId, userId)));
    expect(audit).toHaveLength(1);
  });

  it('cannot delete twice, and the email can open a new account afterwards', async () => {
    const email = `again-${crypto.randomUUID()}@example.com`;
    const { userId } = await member(email);
    await db().transaction((tx) => deleteOwnAccount(tx, { userId }));

    await expect(db().transaction((tx) => deleteOwnAccount(tx, { userId }))).rejects.toMatchObject({ code: 'not_found' });
    const { userId: fresh } = await member(email);
    expect(fresh).not.toBe(userId);
  });
});
