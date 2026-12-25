import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { TODAY_RULES } from '@/config/business-rules';
import { resetServerEnvCache } from '@/config/env';
import { closeDb, db } from '@/server/db/client';
import { locations, notifications, tickets, todayEars, todayNotices, userProfiles, users } from '@/server/db/schema';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { register } from '@/server/domains/identity/service';
import { reply } from '@/server/domains/roxi/writing/reply';
import { talk } from '@/server/domains/roxi/writing/talk';
import { setBlocked } from '@/server/domains/safety/blocks';
import { report } from '@/server/domains/safety/reports';
import { closeToday, earsOf, listToday, publishToday, setEar, todayUpkeep, type NewNotice } from '@/server/domains/today/service';
import { resetTransactionalData } from '../helpers/database';

/** "Hoy cerca de ti" (docs/TODAY.md). */
const context = { networkHash: null, addressHash: 'today-test', deviceFingerprint: null, userAgent: 'vitest' };
/** Ten in the morning in Managua. */
const NOW = new Date('2026-12-26T16:00:00Z');
const HOUR = 3_600_000;
const later = (hours: number) => new Date(NOW.getTime() + hours * HOUR);
const placeId = async (code: string) => (await db().select({ id: locations.id }).from(locations).where(eq(locations.code, code)))[0]!.id;
const MANAGUA = 'ca.ni.mn.managua';

async function member(name: string, more: { phone?: string | null; status?: 'active' | 'pending_verification' } = {}): Promise<string> {
  const { userId } = await register(db(), { email: `today-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context);
  const profile = { locationId: await placeId(MANAGUA), whatsappE164: more.phone === undefined ? '+50588880000' : more.phone };
  await db().insert(userProfiles).values({ userId, ...profile }).onConflictDoUpdate({ target: userProfiles.userId, set: profile });
  await db().update(users).set({ status: more.status ?? 'active' }).where(eq(users.id, userId));
  await db().delete(notifications);
  return userId;
}
const put = async (userId: string, more: Partial<NewNotice> = {}, now = NOW) => { const locationId = more.locationId ?? (await placeId(MANAGUA)); return db().transaction((tx) => publishToday(tx, userId, { kind: 'work', title: 'Cargar una mudanza', amountMinor: 40_000, untilAt: later(4), ...more, locationId }, now)); };
const hears = async (userId: string, kind: 'work' | 'food' = 'work', code = MANAGUA) => { const locationId = await placeId(code); await db().transaction((tx) => setEar(tx, userId, { kind, locationId, on: true })); };
const news = async (userId: string) => (await db().select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.category, 'today')))).map(({ type, params, href }) => ({ type, params, href }));

beforeEach(async () => { process.env.ROXI_KEY = 'today-test-key-with-more-than-32-letters-01'; resetServerEnvCache(); await db().delete(todayNotices); await db().delete(todayEars); await resetTransactionalData(); });
afterAll(async () => { delete process.env.ROXI_KEY; resetServerEnvCache(); await closeDb(); });

describe('a notice for today', () => {
  it('rings for those who asked to be told of that, there, and for nobody else', async () => {
    const [ana, luis, rosa, eva] = [await member('Ana'), await member('Luis'), await member('Rosa'), await member('Eva')];
    await hears(luis); await hears(rosa, 'food'); await hears(eva, 'work', 'ca.ni.le.leon'); await hears(ana);
    const { id, told } = await put(ana);
    expect(told).toBe(1);
    expect(await news(luis)).toEqual([{ type: 'today.work', href: `/hoy#${id}`, params: { title: 'Cargar una mudanza', amount: 'C$400', place: 'Managua', hour: '2:00 pm' } }]);
    for (const other of [ana, rosa, eva]) expect(await news(other)).toEqual([]);
  });
  it('is seen until its hour, with the telephone only for whoever has an account', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    await put(ana, { corner: 'Frente al parque' });
    expect(await listToday(db(), { viewerId: luis, now: NOW })).toMatchObject([{ title: 'Cargar una mudanza', corner: 'Frente al parque', own: false, phone: '+50588880000', author: { name: 'Ana', verified: false } }]);
    expect(await listToday(db(), { viewerId: null, now: NOW })).toMatchObject([{ phone: null }]);
    expect(await listToday(db(), { viewerId: ana, now: NOW })).toMatchObject([{ own: true }]);
    expect(await listToday(db(), { viewerId: luis, now: NOW, kind: 'food' })).toEqual([]);
    expect(await listToday(db(), { viewerId: luis, now: NOW, placeCode: 'ca.ni' })).toHaveLength(1);
    expect(await listToday(db(), { viewerId: luis, now: NOW, placeCode: 'ca.ni.le.leon' })).toEqual([]);
    expect(await listToday(db(), { viewerId: luis, now: later(4) })).toEqual([]);
  });
  it('is taken down by its author, and by nobody else', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { id } = await put(ana);
    await expect(db().transaction((tx) => closeToday(tx, luis, id))).rejects.toMatchObject({ code: 'not_found' });
    await db().transaction((tx) => closeToday(tx, ana, id));
    expect(await listToday(db(), { viewerId: luis, now: NOW })).toEqual([]);
  });
  it('needs a real account, a telephone, a payment, a town and an hour of today', async () => {
    const ana = await member('Ana');
    await expect(put(await member('Nueva', { status: 'pending_verification' }))).rejects.toMatchObject({ messageKey: 'today.error.verify_email' });
    await expect(put(await member('Sin', { phone: null }))).rejects.toMatchObject({ messageKey: 'today.error.phone' });
    await expect(put(ana, { amountMinor: null })).rejects.toMatchObject({ messageKey: 'today.error.amount_work' });
    await expect(put(ana, { locationId: await placeId('ca.ni') })).rejects.toMatchObject({ messageKey: 'today.error.place' });
    for (const untilAt of [null, later(-1), later(TODAY_RULES.longestHours + 1)]) await expect(put(ana, { untilAt })).rejects.toMatchObject({ messageKey: 'today.error.until' });
    await expect(put(ana, { kind: 'loan' })).rejects.toMatchObject({ messageKey: 'today.error.kind' });
  });
  it('is not put up when it asks for money, for a code or has a link', async () => {
    const ana = await member('Ana');
    for (const detail of ['Primero deposita 200 para apartar tu cupo', 'Mándame el código que te llegó', 'Más datos en bit.ly/trabajo-ya', 'Entra a www.ganadinero.com']) await expect(put(ana, { detail }), detail).rejects.toMatchObject({ messageKey: 'today.error.scam' });
    expect(await db().select().from(todayNotices)).toEqual([]);
  });
  it('has a limit for each person', async () => {
    const ana = await member('Ana');
    for (let i = 0; i < TODAY_RULES.openPerMember; i += 1) await put(ana, { title: `Aviso ${i + 1}` });
    await expect(put(ana)).rejects.toMatchObject({ messageKey: 'today.error.many' });
    await put(ana, { untilAt: later(9) }, later(5));
  });
});

describe('the neighbours', () => {
  it('are not told by somebody they blocked, nor see them', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    await hears(luis);
    await db().transaction((tx) => setBlocked(tx, { userId: luis, otherUserId: ana, on: true }));
    expect((await put(ana)).told).toBe(0);
    expect(await listToday(db(), { viewerId: luis, now: NOW })).toEqual([]);
  });
  it('stop being told when they say so, and not of too much in a day', async () => {
    const [luis, locationId] = [await member('Luis'), await placeId(MANAGUA)];
    await hears(luis); await hears(luis);
    expect(await earsOf(db(), luis)).toMatchObject([{ kind: 'work', place: 'Managua' }]);
    let rang = 0;
    for (let i = 0; i < Math.ceil((TODAY_RULES.toldPerNeighbour + 2) / TODAY_RULES.openPerMember); i += 1) { const one = await member(`Vecina ${i}`); for (let n = 0; n < TODAY_RULES.openPerMember; n += 1) rang += (await put(one, { title: `Aviso ${n + 1}` })).told; }
    expect(rang).toBe(TODAY_RULES.toldPerNeighbour);
    await db().transaction((tx) => setEar(tx, luis, { kind: 'work', locationId, on: false }));
    expect(await earsOf(db(), luis)).toEqual([]);
  });
});

describe('afterwards', () => {
  it('nothing is left two days after its hour, unless somebody is looking at a report of it', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const [{ id }] = [await put(ana), await put(ana, { title: 'Pintar una puerta' })];
    await db().transaction((tx) => report(tx, luis, { kind: 'today', id, reason: 'scam', note: 'Pide dinero' }));
    expect(await todayUpkeep(db(), later(4 + TODAY_RULES.keepHours - 1))).toEqual({ erased: 0 });
    expect(await todayUpkeep(db(), later(4 + TODAY_RULES.keepHours + 1))).toEqual({ erased: 1 });
    await db().update(tickets).set({ status: 'resolved' });
    expect(await todayUpkeep(db(), later(4 + TODAY_RULES.keepHours + 1))).toEqual({ erased: 1 });
  });
});

describe('when they leave Yavaya', () => {
  it('goes with them, except what somebody reported, which is taken down', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    await hears(ana);
    const [{ id }] = [await put(ana), await put(ana, { title: 'Pintar una puerta' })];
    await db().transaction((tx) => report(tx, luis, { kind: 'today', id, reason: 'scam', note: '' }));
    await db().transaction((tx) => deleteOwnAccount(tx, { userId: ana }));
    expect(await db().select({ id: todayNotices.id, state: todayNotices.state }).from(todayNotices)).toEqual([{ id, state: 'removed' }]);
    expect(await db().select().from(todayEars)).toEqual([]);
  });
});

describe('in the conversation with Roxi', () => {
  const write = (userId: string | null, text: string) => reply(db(), talk([text], { locale: 'es', today: NOW, place: 'web' }), { locale: 'es', place: 'web', now: NOW, timeZone: 'America/Managua', ...(userId ? { member: { userId, sessionId: crypto.randomUUID() } } : {}) });
  it('prepares the notice and puts nothing up', async () => {
    const said = await write(await member('Ana'), 'necesito a alguien para cargar una mudanza hoy, pago 400');
    expect(said.lines).toEqual(['Te preparé el aviso. Míralo, y si está bien lo pones tú:', '«Cargar una mudanza»']);
    expect(said.links[0]!.href).toBe('/hoy#k=work&t=Cargar+una+mudanza&p=400');
    expect(await db().select().from(todayNotices)).toEqual([]);
  });
  it('says what there is, and when there is nothing', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    expect((await write(luis, '¿hay chambas para hoy?')).lines[0]).toBe('Ahora mismo no hay chambas para hoy en Managua.');
    await put(ana);
    const said = await write(luis, '¿hay chambas para hoy?');
    expect(said.found).toMatchObject([{ title: 'Cargar una mudanza', detail: 'C$400 · Managua · Hasta las 2:00 pm' }]);
  });
});
