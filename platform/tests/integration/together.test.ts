import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { TOGETHER_RULES as R } from '@/config/business-rules';
import { resetServerEnvCache } from '@/config/env';
import { closeDb, db } from '@/server/db/client';
import { locations, notifications, sharedBuyPeople, sharedBuys, tickets, todayEars, userProfiles, users } from '@/server/db/schema';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { register } from '@/server/domains/identity/service';
import { reply } from '@/server/domains/roxi/writing/reply';
import { talk } from '@/server/domains/roxi/writing/talk';
import { setBlocked } from '@/server/domains/safety/blocks';
import { report } from '@/server/domains/safety/reports';
import { earsOf, setEar } from '@/server/domains/today/service';
import { endBuy, joinBuy, leaveBuy, listBuys, SHARE, startBuy, togetherUpkeep, type Ending, type NewBuy } from '@/server/domains/together/service';
import { resetTransactionalData } from '../helpers/database';

/** "Compremos juntos" (docs/TOGETHER.md). */
/** Each one from their own house: many accounts from one address are refused. */
const context = () => ({ networkHash: null, addressHash: `together-${crypto.randomUUID()}`, deviceFingerprint: null, userAgent: 'vitest' });
/** Ten in the morning in Managua. */
const NOW = new Date('2027-01-04T16:00:00Z');
const DAY = 86_400_000;
const later = (days: number) => new Date(NOW.getTime() + days * DAY);
const placeId = async (code: string) => (await db().select({ id: locations.id }).from(locations).where(eq(locations.code, code)))[0]!.id;
const MANAGUA = 'ca.ni.mn.managua';

async function member(name: string, more: { phone?: string | null; status?: 'active' | 'pending_verification' } = {}): Promise<string> {
  const { userId } = await register(db(), { email: `together-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context());
  const profile = { locationId: await placeId(MANAGUA), whatsappE164: more.phone === undefined ? '+50588880000' : more.phone };
  await db().insert(userProfiles).values({ userId, ...profile }).onConflictDoUpdate({ target: userProfiles.userId, set: profile });
  await db().update(users).set({ status: more.status ?? 'active' }).where(eq(users.id, userId));
  await db().delete(notifications);
  return userId;
}
const start = async (userId: string, more: Partial<NewBuy> = {}, now = NOW) => { const locationId = more.locationId ?? (await placeId(MANAGUA)); return db().transaction((tx) => startBuy(tx, userId, { title: '1 quintal de frijoles rojos', totalMinor: 260_000, parts: 10, mine: 2, days: 7, ...more, locationId }, now)); };
const join = (userId: string, id: string, parts: number, now = NOW) => db().transaction((tx) => joinBuy(tx, userId, id, parts, now));
const leave = (userId: string, id: string) => db().transaction((tx) => leaveBuy(tx, userId, id, NOW));
const end = (userId: string, id: string, how: Ending) => db().transaction((tx) => endBuy(tx, userId, id, how, NOW));
const hears = async (userId: string, code = MANAGUA) => { const locationId = await placeId(code); await db().transaction((tx) => setEar(tx, userId, { kind: SHARE, locationId, on: true, kinds: [SHARE] })); };
const news = async (userId: string) => (await db().select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.category, 'together'))).orderBy(notifications.createdAt)).map(({ type, params }) => ({ type, params }));
const stateOf = async (id: string) => (await db().select({ state: sharedBuys.state }).from(sharedBuys).where(eq(sharedBuys.id, id)))[0]?.state;

beforeEach(async () => { process.env.ROXI_KEY = 'together-test-key-with-more-than-32-letters'; resetServerEnvCache(); await db().delete(sharedBuys); await db().delete(todayEars); await resetTransactionalData(); });
afterAll(async () => { delete process.env.ROXI_KEY; resetServerEnvCache(); await closeDb(); });

describe('a sack between neighbours', () => {
  it('rings for those who asked to be told, there, and for nobody else', async () => {
    const [ana, luis, eva, rosa] = [await member('Ana'), await member('Luis'), await member('Eva'), await member('Rosa')];
    await hears(ana); await hears(luis); await hears(eva, 'ca.ni.le.leon');
    const { id, told } = await start(ana);
    expect(told).toBe(1);
    expect(await news(luis)).toEqual([{ type: 'together.near', params: { title: '1 quintal de frijoles rojos', amount: 'C$260', place: 'Managua', n: 8 } }]);
    for (const other of [ana, eva, rosa]) expect(await news(other)).toEqual([]);
    expect((await db().select({ until: sharedBuys.untilAt }).from(sharedBuys).where(eq(sharedBuys.id, id)))[0]!.until.toISOString()).toBe('2027-01-12T05:59:00.000Z');
    // What she asked to be told of here is not among the notices of today.
    expect([await earsOf(db(), luis), await earsOf(db(), luis, [SHARE])]).toMatchObject([[], [{ kind: 'share', place: 'Managua' }]]);
  });
  it('fills up as they join, tells whoever began it each time, and everybody when nobody else is needed', async () => {
    const [ana, luis, rosa] = [await member('Ana'), await member('Luis'), await member('Rosa')];
    const { id } = await start(ana);
    expect(await join(luis, id, 3)).toEqual({ full: false });
    expect(await news(ana)).toEqual([{ type: 'together.joined', params: { title: '1 quintal de frijoles rojos', name: 'Luis', parts: 3, n: 5 } }]);
    await expect(join(rosa, id, 6)).rejects.toMatchObject({ messageKey: 'together.error.left', details: { n: 5 } });
    expect(await join(rosa, id, 5)).toEqual({ full: true });
    expect(await stateOf(id)).toBe('full');
    for (const one of [ana, luis, rosa]) expect((await news(one)).filter(({ type }) => type === 'together.full')).toHaveLength(1);
    await expect(join(await member('Tarde'), id, 1)).rejects.toMatchObject({ messageKey: 'together.error.none_left' });
  });
  it('does not give the last part to two people who press at the same time', async () => {
    const [ana, luis, rosa] = [await member('Ana'), await member('Luis'), await member('Rosa')];
    const { id } = await start(ana, { parts: 2, mine: 1 });
    const both = await Promise.allSettled([join(luis, id, 1), join(rosa, id, 1)]);
    expect(both.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await db().select().from(sharedBuyPeople)).toHaveLength(1);
  });
  it('they may take more, take fewer or leave, and the place is free again', async () => {
    const [ana, luis, rosa] = [await member('Ana'), await member('Luis'), await member('Rosa')];
    const { id } = await start(ana, { parts: 4, mine: 1 });
    await join(luis, id, 3);
    expect(await stateOf(id)).toBe('full');
    await join(luis, id, 2);
    expect(await stateOf(id)).toBe('open');
    await join(rosa, id, 1);
    expect(await stateOf(id)).toBe('full');
    await leave(luis, id);
    expect(await stateOf(id)).toBe('open');
    expect((await news(ana)).at(-1)).toEqual({ type: 'together.left', params: { title: '1 quintal de frijoles rojos', name: 'Luis', parts: 2 } });
    await expect(leave(luis, id)).rejects.toMatchObject({ code: 'not_found' });
  });
  it('whoever began it may keep what is left, say that it is bought, or call it off; nobody else may', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const { id } = await start(ana);
    await expect(end(ana, id, 'rest')).rejects.toMatchObject({ messageKey: 'together.error.alone' });
    await join(luis, id, 3);
    await expect(end(luis, id, 'done')).rejects.toMatchObject({ code: 'not_found' });
    await end(ana, id, 'rest');
    expect((await db().select().from(sharedBuys))[0]).toMatchObject({ mine: 7, state: 'full' });
    await end(ana, id, 'done');
    expect(await stateOf(id)).toBe('done');
    const other = await start(ana, { title: 'Un saco de arroz' });
    await join(luis, other.id, 1);
    await end(ana, other.id, 'off');
    expect((await news(luis)).at(-1)).toEqual({ type: 'together.off', params: { title: 'Un saco de arroz' } });
  });
});

describe('who sees what', () => {
  it('the telephones only go to those who need them', async () => {
    const [ana, luis, rosa] = [await member('Ana', { phone: '+50588881111' }), await member('Luis', { phone: '+50588882222' }), await member('Rosa')];
    const { id } = await start(ana, { corner: 'Frente al parque' });
    await join(luis, id, 3);
    const seen = async (viewerId: string | null, placeCode?: string) => listBuys(db(), { viewerId, now: NOW, ...(placeCode ? { placeCode } : {}) });
    expect((await seen(null)).others).toMatchObject([{ title: '1 quintal de frijoles rojos', taken: 5, country: 'ni', phone: null, people: [] }]);
    expect((await seen(rosa)).others).toMatchObject([{ phone: '+50588881111', people: [], joined: 0 }]);
    expect(await seen(luis)).toMatchObject({ others: [], yours: [{ own: false, joined: 3, people: [] }] });
    expect(await seen(ana)).toMatchObject({ others: [], yours: [{ own: true, people: [{ name: 'Luis', phone: '+50588882222', parts: 3 }] }] });
    expect((await seen(rosa, 'ca.ni')).others).toHaveLength(1);
    expect((await seen(rosa, 'ca.ni.le.leon')).others).toEqual([]);
    // Whoever is in one sees it wherever they look.
    expect((await seen(luis, 'ca.ni.le.leon')).yours).toHaveLength(1);
  });
  it('two people who blocked each other do not meet here', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    await hears(luis);
    await db().transaction((tx) => setBlocked(tx, { userId: luis, otherUserId: ana, on: true }));
    const { id, told } = await start(ana);
    expect(told).toBe(0);
    expect(await listBuys(db(), { viewerId: luis, now: NOW })).toEqual({ yours: [], others: [] });
    await expect(join(luis, id, 1)).rejects.toMatchObject({ code: 'not_found' });
  });
});

describe('what it needs', () => {
  it('a real account with a telephone, a price, parts for the others, a town and a day', async () => {
    const ana = await member('Ana');
    await expect(start(await member('Nueva', { status: 'pending_verification' }))).rejects.toMatchObject({ messageKey: 'together.error.verify_email' });
    await expect(start(await member('Sin', { phone: null }))).rejects.toMatchObject({ messageKey: 'together.error.phone' });
    await expect(start(ana, { title: 'x' })).rejects.toMatchObject({ messageKey: 'together.error.title' });
    await expect(start(ana, { totalMinor: null })).rejects.toMatchObject({ messageKey: 'together.error.total' });
    for (const parts of [1, 2.5, R.partsMax + 1, Number.NaN]) await expect(start(ana, { parts })).rejects.toMatchObject({ messageKey: 'together.error.parts' });
    for (const mine of [0, 10, 1.5]) await expect(start(ana, { mine })).rejects.toMatchObject({ messageKey: 'together.error.mine' });
    await expect(start(ana, { days: 90 })).rejects.toMatchObject({ messageKey: 'together.error.days' });
    await expect(start(ana, { locationId: await placeId('ca.ni') })).rejects.toMatchObject({ messageKey: 'together.error.place' });
    const { id } = await start(ana);
    await expect(join(ana, id, 1)).rejects.toMatchObject({ code: 'not_found' });
    for (const parts of [0, -1, 1.5]) await expect(join(await member('Luis'), id, parts)).rejects.toMatchObject({ messageKey: 'together.error.how_many' });
    await expect(join(await member('Eva'), 'nothing', 1)).rejects.toMatchObject({ code: 'not_found' });
    await expect(join(await member('Rosa'), id, 1, later(9))).rejects.toMatchObject({ messageKey: 'together.error.closed' });
  });
  it('no money in advance, no links and no medicines', async () => {
    const ana = await member('Ana');
    for (const detail of ['Deposita antes 300 para apartar tu parte', 'Más datos en bit.ly/saco', 'Mándame el código que te llegó']) await expect(start(ana, { detail }), detail).rejects.toMatchObject({ messageKey: 'together.error.scam' });
    await expect(start(ana, { title: 'Una caja de antibióticos' })).rejects.toMatchObject({ messageKey: 'together.error.medicine' });
    expect(await db().select().from(sharedBuys)).toEqual([]);
  });
  it('has a limit for each person', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    for (let i = 0; i < R.openPerMember; i += 1) await start(ana);
    await expect(start(ana)).rejects.toMatchObject({ messageKey: 'together.error.many' });
    for (let i = 0; i < R.joinedPerMember; i += 1) await join(luis, (await start(await member(`Vecina ${i}`))).id, 1);
    await expect(join(luis, (await start(await member('Otra'))).id, 1)).rejects.toMatchObject({ messageKey: 'together.error.joined' });
  });
});

describe('afterwards', () => {
  it('whoever waited is told that its day passed, once, and a week later nothing is left unless somebody looks at a report', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    const [{ id }, other] = [await start(ana), await start(ana, { title: 'Un saco de arroz' })];
    await join(luis, id, 3);
    await db().transaction((tx) => report(tx, luis, { kind: 'together', id: other.id, reason: 'scam', note: '' }));
    expect(await togetherUpkeep(db(), later(6))).toEqual({ missed: 0, erased: 0 });
    expect(await togetherUpkeep(db(), later(8))).toEqual({ missed: 2, erased: 0 });
    expect(await togetherUpkeep(db(), later(9))).toEqual({ missed: 0, erased: 0 });
    expect((await news(luis)).at(-1)).toEqual({ type: 'together.missed', params: { title: '1 quintal de frijoles rojos', n: 5 } });
    expect(await togetherUpkeep(db(), later(8 + R.keepDays))).toEqual({ missed: 0, erased: 1 });
    await db().update(tickets).set({ status: 'resolved' });
    expect(await togetherUpkeep(db(), later(8 + R.keepDays))).toEqual({ missed: 0, erased: 1 });
  });
  it('whoever leaves Yavaya frees their parts, and tells those who waited for a sack of theirs', async () => {
    const [ana, luis, rosa] = [await member('Ana'), await member('Luis'), await member('Rosa')];
    const [hers, his, reported] = [await start(ana), await start(luis), await start(ana, { title: 'Un saco de arroz' })];
    await join(ana, his.id, 3); await join(rosa, hers.id, 1);
    await db().transaction((tx) => report(tx, rosa, { kind: 'together', id: reported.id, reason: 'scam', note: '' }));
    await db().transaction((tx) => deleteOwnAccount(tx, { userId: ana }));
    expect((await news(luis)).at(-1)).toMatchObject({ type: 'together.left', params: { parts: 3 } });
    expect((await news(rosa)).at(-1)).toMatchObject({ type: 'together.off' });
    expect(await db().select({ id: sharedBuys.id, state: sharedBuys.state }).from(sharedBuys).orderBy(sharedBuys.state)).toEqual([{ id: his.id, state: 'open' }, { id: reported.id, state: 'removed' }]);
    expect(await db().select().from(sharedBuyPeople)).toEqual([]);
  });
});

describe('in the conversation with Roxi', () => {
  const write = (userId: string | null, text: string) => reply(db(), talk([text], { locale: 'es', today: NOW, place: 'web' }), { locale: 'es', place: 'web', now: NOW, timeZone: 'America/Managua', ...(userId ? { member: { userId, sessionId: crypto.randomUUID() } } : {}) });
  it('prepares it, does the sum and puts nothing up', async () => {
    const said = await write(await member('Ana'), 'quiero comprar un quintal de frijoles rojos entre 10, cuesta 2600');
    expect(said.lines).toEqual(['Te preparé la compra. Mírala, y si está bien buscas vecinos tú:', '«Un quintal de frijoles rojos»', 'Entre 10, a cada quien le tocan 10 libras y pone 260.']);
    expect(said.links[0]!.href).toBe('/juntos#t=Un+quintal+de+frijoles+rojos&p=2600&n=10');
    expect(await db().select().from(sharedBuys)).toEqual([]);
  });
  it('says what there is, and when there is nothing', async () => {
    const [ana, luis] = [await member('Ana'), await member('Luis')];
    expect((await write(luis, '¿alguien quiere comprar juntos?')).lines[0]).toBe('Ahora mismo nadie busca vecinos para comprar en Managua.');
    await start(ana);
    expect((await write(luis, '¿alguien quiere comprar juntos?')).found).toMatchObject([{ title: '1 quintal de frijoles rojos', detail: 'C$260 cada parte · Managua · Faltan 8 partes de 10' }]);
  });
});
