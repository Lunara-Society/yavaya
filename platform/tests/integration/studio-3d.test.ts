import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { resetServerEnvCache } from '@/config/env';
import { FILM_SALES } from '@/config/film-plans';
import { STUDIO_3D } from '@/config/studio-3d';
import { closeDb, db } from '@/server/db/client';
import { cleanupTasks, paymentTransactions, studioPasses, users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { maker } from '@/server/domains/film-studio/ads';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { register } from '@/server/domains/identity/service';
import { applyProviderOutcome } from '@/server/domains/payments/service';
import { passUpkeep, renewPass, startPass } from '@/server/domains/studio-3d/billing';
import { heldPass, setPass, studioAccess } from '@/server/domains/studio-3d/pass';
import { resetTransactionalData } from '../helpers/database';

/** Our own 3D studio (docs/STUDIO-3D.md): five dollars a month opens it, and opens nothing else. */
const NOW = new Date();
const inDays = (days: number) => new Date(NOW.getTime() + days * 86_400_000);
const context = { networkHash: null, addressHash: 'studio-3d', deviceFingerprint: null, userAgent: 'vitest' };
const env = (values: Record<string, string>) => {
  Object.entries(values).forEach(([key, value]) => vi.stubEnv(key, value));
  resetServerEnvCache();
};
async function person(email = `studio-${crypto.randomUUID()}@example.com`): Promise<string> {
  const { userId } = await register(db(), { email, password: 'a-sufficiently-long-passphrase', displayName: 'Marta', locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  return userId;
}
const active = (userId: string) => ({ userId, status: 'active' as const });
const pass = (userId: string, subscriptionId = 'sub_first123', from = NOW, to = inDays(30)) => db().transaction((tx) => setPass(tx, { userId, subscriptionId, periodStart: from, periodEnd: to }));

/** Stripe, as far as this needs it. */
function stripe(subscription: Record<string, unknown> = {}) {
  const calls: { method: string; path: string; body: string }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = String(url).split('/v1')[1]!;
    calls.push({ method: init.method!, path, body: String(init.body ?? '') });
    const answer = path.startsWith('/checkout') ? { id: 'cs_live_studio3d0001', url: 'https://checkout.stripe.com/c/pay/cs_live_studio3d0001' } : { id: 'sub_first123', status: 'active', ...subscription };
    return new Response(JSON.stringify(answer), { status: 200, headers: { 'content-type': 'application/json' } });
  });
  return calls;
}
const buy = (userId: string, attemptId = crypto.randomUUID()) => startPass(db(), { userId, attemptId, appUrl: 'https://yavaya.test', description: 'Yavaya Estudio 3D, un mes' });

beforeEach(async () => {
  await resetTransactionalData();
  await db().delete(studioPasses);
  await db().delete(cleanupTasks);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetServerEnvCache();
});
afterAll(closeDb);

describe('who gets in', () => {
  it('is nobody without a pass, and whoever has one until it ends', async () => {
    const userId = await person();
    expect(await studioAccess(db(), null)).toEqual({ kind: 'none' });
    expect(await studioAccess(db(), active(userId))).toEqual({ kind: 'none' });
    await pass(userId);
    expect(await studioAccess(db(), active(userId))).toMatchObject({ kind: 'pass', pass: { canceling: false } });
    expect(await studioAccess(db(), { userId, status: 'suspended' })).toEqual({ kind: 'none' });
    expect(await studioAccess(db(), active(userId), inDays(31))).toEqual({ kind: 'none' });
  });

  it('is the team for nothing, while they are on it', async () => {
    const [helper, founder] = [await person(), await person('owner-studio@example.com')];
    await db().transaction((tx) => grantRole(tx, { userId: helper, roleKey: 'support', grantedBy: null }));
    expect(await studioAccess(db(), active(helper))).toEqual({ kind: 'house' });
    env({ PRIMARY_ADMIN_EMAIL: 'owner-studio@example.com' });
    await db().transaction((tx) => grantRole(tx, { userId: founder, roleKey: 'admin', grantedBy: null }));
    expect(await studioAccess(db(), active(founder))).toEqual({ kind: 'house' });
  });

  it('does not open Muse, nor anything else that is made outside', async () => {
    const userId = await person();
    await pass(userId);
    expect(FILM_SALES.open).toBe(false);
    expect(await maker(db(), active(userId))).toBeNull();
  });
});

describe('paying', () => {
  it('asks for five dollars a month, and lets in only when the provider says that it was paid', async () => {
    env({ STRIPE_SECRET_KEY: 'sk_live_notreal0000000000000000' });
    const calls = stripe();
    const userId = await person();
    expect(await buy(userId)).toBe('https://checkout.stripe.com/c/pay/cs_live_studio3d0001');
    const asked = decodeURIComponent(calls[0]!.body);
    expect(STUDIO_3D).toMatchObject({ priceMinor: 500, currency: 'USD' });
    expect(asked).toContain('[unit_amount]=500');
    expect(asked).toContain('[currency]=usd');
    expect(asked).toContain('[recurring][interval]=month');
    expect(await heldPass(db(), userId)).toBeNull();
    const [row] = await db().select().from(paymentTransactions).where(eq(paymentTransactions.userId, userId));
    const paid = () => applyProviderOutcome(db(), { providerKey: 'stripe', providerTransactionId: row!.providerTransactionId!, status: 'succeeded', source: 'server_capture', detail: { subscription: 'sub_first123' } });
    expect(await paid()).toMatchObject({ applied: true });
    expect(await paid()).toMatchObject({ applied: false });
    expect(await studioAccess(db(), active(userId))).toMatchObject({ kind: 'pass' });
    await expect(buy(userId)).rejects.toMatchObject({ messageKey: 'studio3d.error.already' });
  });

  it('is not sold with test cards, nor without a provider', async () => {
    const userId = await person();
    await expect(buy(userId)).rejects.toMatchObject({ messageKey: 'studio3d.error.closed' });
    env({ STRIPE_SECRET_KEY: 'sk_test_notreal0000000000000000' });
    stripe();
    await expect(buy(userId)).rejects.toMatchObject({ code: 'integration_unconfigured' });
  });

  it('stops when they ask, keeps what was paid, and can go on again', async () => {
    env({ STRIPE_SECRET_KEY: 'sk_live_notreal0000000000000000' });
    const calls = stripe();
    const userId = await person();
    await expect(renewPass(db(), userId, false)).rejects.toMatchObject({ messageKey: 'studio3d.error.no_pass' });
    await pass(userId);
    await renewPass(db(), userId, false);
    expect(calls.at(-1)).toMatchObject({ method: 'POST', path: '/subscriptions/sub_first123', body: 'cancel_at_period_end=true' });
    expect(await studioAccess(db(), active(userId))).toMatchObject({ kind: 'pass', pass: { canceling: true } });
    await renewPass(db(), userId, true);
    expect(await heldPass(db(), userId)).toMatchObject({ canceling: false });
  });

  it('learns of each renewal, and of the end', async () => {
    env({ STRIPE_SECRET_KEY: 'sk_live_notreal0000000000000000' });
    const userId = await person();
    await pass(userId, 'sub_first123', inDays(-31), inDays(-1));
    const seconds = (date: Date) => Math.floor(date.getTime() / 1000);
    stripe({ current_period_start: seconds(inDays(-1)), current_period_end: seconds(inDays(29)) });
    expect(await passUpkeep(db())).toEqual({ renewed: 1, ended: 0 });
    expect(await heldPass(db(), userId)).not.toBeNull();
    await pass(userId, 'sub_first123', inDays(-31), inDays(-1));
    stripe({ status: 'canceled' });
    expect(await passUpkeep(db())).toEqual({ renewed: 0, ended: 1 });
    expect(await heldPass(db(), userId)).toBeNull();
  });

  it('never charges twice: a second pass stops the first, and a deleted account stops its own', async () => {
    const userId = await person();
    await pass(userId, 'sub_first123');
    await pass(userId, 'sub_second12');
    expect((await db().select().from(cleanupTasks)).map(({ kind, ref }) => [kind, ref])).toEqual([['subscription', 'sub_first123']]);
    await db().delete(cleanupTasks);
    await db().transaction((tx) => deleteOwnAccount(tx, { userId }));
    expect((await db().select().from(cleanupTasks)).map(({ ref }) => ref)).toContain('sub_second12');
  });
});
