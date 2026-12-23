import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq, sql } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { auditEvents, cleanupTasks, communityPosts, miradorVideos, reports, roxiBusinessEntries, roxiFiadoPeople, roxiSubscriptions, safeSpaceMembers, sessions, twoStepRecoveryCodes, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { deleteOwnAccount, KEPT, PERSONAL_COLUMNS } from '@/server/domains/identity/deletion';
import { useMediaStorageForTests } from '@/server/domains/media/storage';
import { runCleanup } from '@/server/domains/ops/cleanup';
import { addPerson } from '@/server/domains/roxi/fiado';
import { createSession } from '@/server/auth/session';
import { resetTransactionalData } from '../helpers/database';
import { MemoryStorage } from '../helpers/memory-storage';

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
  await db().delete(cleanupTasks);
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

    expect(await db().select().from(cleanupTasks)).toHaveLength(3);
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

  it('forgets no table: every column that points at a member is removed, or kept for a reason that is written down', async () => {
    const rows = (await db().execute(sql`
      select c.conrelid::regclass::text || '.' || a.attname as name
      from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
      where c.contype = 'f' and c.confrelid = 'users'::regclass`)) as unknown as Array<{ name: string }>;
    // `…_by` is who in the team did something.
    const theirs = rows.map(({ name }) => name).filter((name) => !name.endsWith('_by'));
    const known = new Set([...PERSONAL_COLUMNS, ...Object.keys(KEPT)]);
    expect(theirs.filter((name) => !known.has(name))).toEqual([]);
    expect(Object.keys(KEPT).filter((name) => !rows.some((row) => row.name === name))).toEqual([]);
  });

  it('takes what they told the districts, and their words, except what somebody reported', async () => {
    const { userId } = await member(`words-${crypto.randomUUID()}@example.com`);
    const { userId: neighbour } = await member(`neighbour-${crypto.randomUUID()}@example.com`);
    await db().insert(safeSpaceMembers).values({ userId, kind: 'member', handle: `Flor ${userId.slice(0, 6)}` });
    await db().insert(roxiBusinessEntries).values({ userId, kind: 'sale', amountMinor: 500n, currency: 'NIO', occurredOn: '2026-12-01' } as never);
    await db().insert(twoStepRecoveryCodes).values({ userId, codeHash: crypto.randomUUID() });
    const [plain, reported] = await db().insert(communityPosts).values(['Mi casa', 'Una estafa'].map((title) => ({ authorUserId: userId, kind: 'help_request', title, body: 'Vivo junto a la iglesia' }) as never)).returning({ id: communityPosts.id });
    await db().insert(reports).values({ reporterUserId: neighbour, subjectType: 'community_post', subjectId: reported!.id, category: 'scam', description: 'x' } as never);

    await db().transaction((tx) => deleteOwnAccount(tx, { userId }));

    for (const table of [safeSpaceMembers, roxiBusinessEntries, twoStepRecoveryCodes]) expect(await db().select().from(table).where(eq(table.userId, userId))).toHaveLength(0);
    const words = async (id: string) => (await db().select({ body: communityPosts.body, status: communityPosts.status }).from(communityPosts).where(eq(communityPosts.id, id)))[0];
    expect(await words(plain!.id)).toEqual({ body: '—', status: 'removed' });
    expect(await words(reported!.id)).toEqual({ body: 'Vivo junto a la iglesia', status: 'removed' });
  });

  it('tries again until every file is gone and the plan no longer charges', async () => {
    const { userId } = await member(`files-${crypto.randomUUID()}@example.com`);
    await db().insert(miradorVideos).values({ creatorUserId: userId, status: 'ready', caption: 'Mi tienda', originalKey: 'mirador/a.mp4', posterKey: 'mirador/a.jpg' });
    await db().insert(roxiSubscriptions).values({ userId, plan: 'pro', status: 'active', source: 'payment', providerSubscriptionId: 'sub_123456789', periodStart: new Date(), periodEnd: new Date() } as never);
    await db().transaction((tx) => deleteOwnAccount(tx, { userId }));
    const storage = new MemoryStorage();
    const gone: string[] = [];
    let broken = true;
    storage.delete = async (key: string) => {
      if (broken && key.endsWith('.jpg')) throw new Error('storage is down');
      gone.push(key);
    };
    useMediaStorageForTests(storage);
    try {
      expect(await runCleanup(db())).toMatchObject({ done: 1, waiting: 2 });
      expect(gone).toEqual(['mirador/a.mp4']);
      broken = false;
      // Not at once: the other side is given time.
      expect(await runCleanup(db())).toMatchObject({ done: 0, waiting: 0 });
      await runCleanup(db(), new Date(Date.now() + 3_600_000));
      expect(gone).toEqual(['mirador/a.mp4', 'mirador/a.jpg']);
      // No payment provider here: the plan stays on the list, and after enough tries somebody is told.
      let late = 0;
      for (let day = 1; day < 8; day += 1) late = (await runCleanup(db(), new Date(Date.now() + day * 2 * 86_400_000))).late;
      expect(late).toBe(1);
      expect((await db().select().from(cleanupTasks)).map(({ kind, ref }) => `${kind} ${ref}`)).toEqual(['subscription sub_123456789']);
    } finally {
      useMediaStorageForTests(null);
    }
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
