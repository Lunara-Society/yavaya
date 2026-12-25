import { createDecipheriv, createECDH, hkdfSync } from 'node:crypto';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { resetServerEnvCache } from '@/config/env';
import { ALERT_RULES } from '@/config/business-rules';
import { closeDb, db } from '@/server/db/client';
import { notificationPreferences, notifications, pushIdentity, pushSubscriptions, roxiItems, roxiSubscriptions, sessions, userProfiles, users, locations } from '@/server/db/schema';
import { createSession, revokeSession } from '@/server/auth/session';
import { answerAlert, publicKey, ringsHere, ringWaiting, savePhone } from '@/server/domains/alerts/service';
import { newKeys } from '@/server/domains/alerts/web-push';
import { register } from '@/server/domains/identity/service';
import { notify } from '@/server/domains/notifications/service';
import { addItem, deliverDueReminders, listItems, nextDue } from '@/server/domains/roxi/items';
import { resetTransactionalData } from '../helpers/database';

/** Alerts on a member's own telephone (docs/ALERTS.md): from the hour of a reminder to what the telephone shows. */
const context = { networkHash: null, addressHash: 'alerts-test', deviceFingerprint: null, userAgent: 'vitest' };
/** 10:00 and 23:00 in Managua. */
const [MORNING, NIGHT] = [new Date('2026-12-28T16:00:00Z'), new Date('2026-12-29T05:00:00Z')];
const before = (at: Date, minutes: number) => new Date(at.getTime() - minutes * 60_000);

type Shown = { title: string; body: string; url: string; silent?: boolean; actions?: Array<{ action: string }>; id?: string };
/** A telephone of ours: it opens what it is sent, as a browser does. */
function telephone() {
  const mine = newKeys();
  const auth = Buffer.alloc(16, 7);
  const shown: Shown[] = [];
  const how: Array<Record<string, string>> = [];
  const phone = { endpoint: `https://fcm.googleapis.com/fcm/send/${crypto.randomUUID()}`, p256dh: mine.publicKey, auth: auth.toString('base64url') };
  const call = (async (_: string, sent: RequestInit) => {
    const body = Buffer.from(sent.body as Uint8Array);
    const [salt, theirs, sealed] = [body.subarray(0, 16), body.subarray(21, 86), body.subarray(86)];
    const pair = createECDH('prime256v1');
    pair.setPrivateKey(Buffer.from(mine.privateKey, 'base64url'));
    const shared = Buffer.from(hkdfSync('sha256', pair.computeSecret(theirs), auth, Buffer.concat([Buffer.from('WebPush: info\0'), Buffer.from(mine.publicKey, 'base64url'), theirs]), 32));
    const opened = createDecipheriv('aes-128-gcm', Buffer.from(hkdfSync('sha256', shared, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16)), Buffer.from(hkdfSync('sha256', shared, salt, Buffer.from('Content-Encoding: nonce\0'), 12)));
    opened.setAuthTag(sealed.subarray(-16));
    shown.push(JSON.parse(Buffer.concat([opened.update(sealed.subarray(0, -16)), opened.final()]).subarray(0, -1).toString()) as Shown);
    how.push(sent.headers as Record<string, string>);
    return new Response(null, { status: 201 });
  }) as unknown as typeof fetch;
  return { phone, call, shown, how };
}

async function member(created = before(MORNING, 600)) {
  const { userId } = await register(db(), { email: `alerts-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Vecina', locale: 'es', acceptedTerms: true }, context);
  const [managua] = await db().select().from(locations).where(eq(locations.code, 'ca.ni.mn.managua')).limit(1);
  await db().update(userProfiles).set({ locationId: managua!.id }).where(eq(userProfiles.userId, userId));
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  await db().delete(notifications).where(eq(notifications.userId, userId));
  await createSession(db(), { userId, ipHash: null, userAgent: null } as unknown as Parameters<typeof createSession>[1]);
  const [session] = await db().select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, userId));
  const mobile = telephone();
  const saved = await savePhone(db(), { userId, sessionId: session!.id }, mobile.phone, 'es', { call: mobile.call });
  await db().update(pushSubscriptions).set({ createdAt: created }).where(eq(pushSubscriptions.userId, userId));
  return { userId, sessionId: session!.id, ...mobile, saved };
}
async function news(userId: string, at: Date, more: Partial<Parameters<typeof notify>[1][number]> = {}) {
  await notify(db(), [{ userId, category: 'community', type: 'community.reply', titleKey: 'roxi.notify.watch', bodyKey: 'roxi.notify.watch_body', params: { title: 'Refrigeradora en Masaya' }, href: '/mercadito', ...more }]);
  await db().update(notifications).set({ createdAt: at }).where(eq(notifications.userId, userId));
}

beforeEach(async () => { await resetTransactionalData(); await db().delete(pushSubscriptions); await db().delete(pushIdentity); });
afterEach(() => { vi.unstubAllEnvs(); resetServerEnvCache(); });
afterAll(async () => { await closeDb(); });

describe('a telephone that rings', () => {
  it('rings at once when they say yes, and our keys are made one time', async () => {
    const mobile = await member();
    expect(mobile.saved).toBe('rang');
    expect(mobile.shown[0]?.title).toBe('Listo. Así te voy a avisar.');
    const [one, two] = await Promise.all([publicKey(db()), publicKey(db())]);
    expect(one).toBe(two);
    const [row] = await db().select().from(pushSubscriptions);
    // Whoever reads the table cannot ring anybody.
    expect(JSON.stringify(row)).not.toContain(mobile.phone.endpoint);
    expect(await savePhone(db(), mobile, { ...mobile.phone, endpoint: 'https://postgres.railway.internal/x' }, 'es')).toBe('refused');
  });

  it('says the reminder at its hour, with its own words, once', async () => {
    const mobile = await member();
    await addItem(db(), mobile.userId, { kind: 'reminder', body: { title: 'Pagar la luz' }, dueAt: MORNING });
    expect(await deliverDueReminders(db(), before(MORNING, 1))).toEqual({ sent: 0 });
    expect(await deliverDueReminders(db(), MORNING)).toEqual({ sent: 1 });
    await db().update(notifications).set({ createdAt: MORNING }).where(eq(notifications.userId, mobile.userId));
    // The notice that is stored does not say it.
    expect(JSON.stringify(await db().select().from(notifications))).not.toContain('Pagar la luz');
    const both = await Promise.all([ringWaiting(db(), MORNING, mobile.call), ringWaiting(db(), MORNING, mobile.call)]);
    expect(both.map(({ rang }) => rang).sort()).toEqual([0, 1]);
    const said = mobile.shown[1]!;
    expect(said).toMatchObject({ title: 'Pagar la luz', actions: [{ action: 'done' }, { action: 'later' }] });
    expect(said.body).toMatch(/Roxi te lo recuerda · 10:00/);
    expect(said.silent).toBeUndefined();
    expect(mobile.how[1]).toMatchObject({ urgency: 'high', ttl: String(ALERT_RULES.keepHours.now * 3600) });
    expect(await ringWaiting(db(), MORNING, mobile.call)).toEqual({ rang: 0, members: 0 });
  });

  it('puts it off ten minutes, and one that repeats keeps its hours', async () => {
    const mobile = await member();
    await db().insert(roxiSubscriptions).values({ userId: mobile.userId, plan: 'pro', status: 'active', periodStart: before(MORNING, 999), periodEnd: new Date('2027-12-01'), providerSubscriptionId: 'x' } as never).catch(() => undefined);
    await addItem(db(), mobile.userId, { kind: 'reminder', body: { title: 'Pagar la luz' }, dueAt: MORNING });
    const [item] = await db().select().from(roxiItems);
    await deliverDueReminders(db(), MORNING);
    const [notice] = await db().select().from(notifications).where(eq(notifications.userId, mobile.userId));
    const at = Date.now();
    expect(await answerAlert(db(), mobile.userId, notice!.id, 'later')).toBe(true);
    const [later] = await listItems(db(), mobile.userId, 'reminder');
    expect(later).toMatchObject({ id: item!.id, done: false });
    expect(Math.round((later!.dueAt!.getTime() - at) / 60_000)).toBe(ALERT_RULES.laterMinutes);
    await db().update(roxiItems).set({ repeat: 'daily', dueAt: MORNING });
    expect(await answerAlert(db(), mobile.userId, notice!.id, 'later')).toBe(true);
    expect((await listItems(db(), mobile.userId, 'reminder')).map(({ repeat }) => repeat).sort()).toEqual(['daily', 'none']);
    // Nobody answers for somebody else.
    expect(await answerAlert(db(), (await member()).userId, notice!.id, 'done')).toBe(false);
  });

  it('does not say on the screen what is private, nor that somebody is alone', async () => {
    const mobile = await member();
    await addItem(db(), mobile.userId, { kind: 'reminder', body: { title: 'Cita con la doctora' }, dueAt: MORNING, private: true });
    await deliverDueReminders(db(), MORNING);
    await notify(db(), [{ userId: mobile.userId, category: 'districts', type: 'company.offer', titleKey: 'roxi.notify.watch' }]);
    await db().update(notifications).set({ createdAt: MORNING }).where(eq(notifications.userId, mobile.userId));
    await ringWaiting(db(), MORNING, mobile.call);
    expect(mobile.shown.slice(1).map(({ title }) => title).sort()).toEqual(['Tienes un aviso en Yavaya', 'Tienes un recordatorio de Roxi']);
  });

  it('is quiet at night, except for what they asked for', async () => {
    const mobile = await member();
    await news(mobile.userId, NIGHT);
    await ringWaiting(db(), NIGHT, mobile.call);
    expect(mobile.shown[1]).toMatchObject({ title: 'Apareció algo que esperabas', body: 'Refrigeradora en Masaya', silent: true });
    await addItem(db(), mobile.userId, { kind: 'reminder', body: { title: 'Apagar la olla' }, dueAt: NIGHT });
    await deliverDueReminders(db(), NIGHT);
    await db().update(notifications).set({ createdAt: NIGHT }).where(eq(notifications.userId, mobile.userId));
    await ringWaiting(db(), NIGHT, mobile.call);
    expect(mobile.shown[2]).toMatchObject({ title: 'Apagar la olla' });
    expect(mobile.shown[2]?.silent).toBeUndefined();
  });

  it('says many as one, and nothing old, read, switched off or from before the telephone', async () => {
    const mobile = await member();
    for (let i = 0; i < 6; i += 1) await notify(db(), [{ userId: mobile.userId, category: 'mercadito', type: 'board.alert_match', titleKey: 'roxi.notify.watch' }]);
    await db().update(notifications).set({ createdAt: MORNING }).where(eq(notifications.userId, mobile.userId));
    await ringWaiting(db(), MORNING, mobile.call);
    expect(mobile.shown.slice(1).map(({ title }) => title)).toEqual(['Y 5 avisos más en Yavaya', 'Apareció algo que esperabas']);

    const quiet = async (change: () => Promise<unknown>) => { await db().delete(notifications); await news(mobile.userId, MORNING); await change(); const n = mobile.shown.length; await ringWaiting(db(), MORNING, mobile.call); return mobile.shown.length - n; };
    expect(await quiet(async () => undefined)).toBe(1);
    expect(await quiet(async () => db().update(notifications).set({ createdAt: before(MORNING, ALERT_RULES.lateHours * 60 + 1) }))).toBe(0);
    expect(await quiet(async () => db().update(notifications).set({ readAt: MORNING }))).toBe(0);
    expect(await quiet(async () => db().update(pushSubscriptions).set({ createdAt: new Date(MORNING.getTime() + 1000) }))).toBe(0);
    await db().update(pushSubscriptions).set({ createdAt: before(MORNING, 60) });
    expect(await quiet(async () => db().insert(notificationPreferences).values({ userId: mobile.userId, category: 'community', channel: 'push', enabled: false }))).toBe(0);
  });

  it('stops after signing out there, and when somebody else uses the telephone', async () => {
    const mobile = await member();
    await revokeSession(db(), mobile.sessionId, 'signed_out' as never);
    await news(mobile.userId, MORNING);
    await ringWaiting(db(), MORNING, mobile.call);
    expect(mobile.shown).toHaveLength(1);
    expect(await db().select().from(pushSubscriptions)).toEqual([]);

    const [first, second] = [await member(), await member()];
    expect(await ringsHere(db(), first.userId, first.phone.endpoint)).toBe(true);
    expect(await ringsHere(db(), second.userId, first.phone.endpoint)).toBe(false);
    expect(await ringsHere(db(), first.userId, first.phone.endpoint)).toBe(false);
  });

  it('forgets a telephone that is gone, and tries again one that is off', async () => {
    const mobile = await member();
    await news(mobile.userId, MORNING);
    const busy = (async () => new Response(null, { status: 503 })) as unknown as typeof fetch;
    const failures = async () => (await db().select().from(pushSubscriptions))[0]?.failures;
    // A minute without the browsers' service loses nothing.
    await ringWaiting(db(), MORNING, busy);
    expect(await failures()).toBe(0);
    expect(await ringWaiting(db(), new Date(MORNING.getTime() + 20_000), mobile.call)).toMatchObject({ rang: 1 });
    await news(mobile.userId, MORNING);
    const later = new Date(MORNING.getTime() + (ALERT_RULES.retryMinutes + 1) * 60_000);
    await ringWaiting(db(), later, busy);
    expect(await failures()).toBe(1);
    expect(await ringWaiting(db(), later, mobile.call)).toEqual({ rang: 0, members: 0 });
    await news(mobile.userId, MORNING);
    await ringWaiting(db(), MORNING, (async () => new Response(null, { status: 410 })) as unknown as typeof fetch);
    expect(await db().select().from(pushSubscriptions)).toEqual([]);
  });
});

describe('reminders that come back', () => {
  it('knows the next time of each, on the clock of the member', () => {
    const at = (repeat: Parameters<typeof nextDue>[1], from = '2027-01-01T23:00:00Z') => nextDue(new Date(from), repeat, 'America/Managua')?.toISOString();
    expect([at('none'), at('h8'), at('daily'), at('weekly')]).toEqual([undefined, '2027-01-02T07:00:00.000Z', '2027-01-02T23:00:00.000Z', '2027-01-08T23:00:00.000Z']);
    // Friday at five: Monday. Thursday at eight in the evening is Friday already in London, and Friday here.
    expect(at('weekdays')).toBe('2027-01-04T23:00:00.000Z');
    expect(at('weekdays', '2027-01-08T02:00:00Z')).toBe('2027-01-09T02:00:00.000Z');
  });
  it('after a day without the server, rings once and not once for each time', async () => {
    const mobile = await member();
    await addItem(db(), mobile.userId, { kind: 'reminder', body: { title: 'Regar' }, dueAt: before(MORNING, 60 * 24 * 3) });
    await db().update(roxiItems).set({ repeat: 'h8' });
    expect(await deliverDueReminders(db(), MORNING)).toEqual({ sent: 1 });
    expect(await deliverDueReminders(db(), MORNING)).toEqual({ sent: 0 });
    const [item] = await listItems(db(), mobile.userId, 'reminder');
    expect(item!.dueAt!.getTime()).toBeGreaterThan(MORNING.getTime());
  });
});
