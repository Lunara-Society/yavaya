import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { NEAR_RULES } from '@/config/business-rules';
import { resetServerEnvCache } from '@/config/env';
import { closeDb, db } from '@/server/db/client';
import { locations, nearEvents, nearJourneys, nearPeople, notifications, userProfiles, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { closeNearOf } from '@/server/domains/near/close';
import { quakesUpkeep } from '@/server/domains/near/quakes';
import { answerNear, arrive, beginJourney, changeLink, joinPeople, leavePeople, moreTime, myLink, myNear, nearUpkeep, readLink, sayWell, stopJourney } from '@/server/domains/near/service';
import { reply } from '@/server/domains/roxi/writing/reply';
import { talk } from '@/server/domains/roxi/writing/talk';
import { resetTransactionalData } from '../helpers/database';

const context = { networkHash: null, addressHash: 'near-test', deviceFingerprint: null, userAgent: 'vitest' };
const MINUTE = 60_000;
/** Two in the afternoon in Managua. */
const NOW = new Date('2026-12-25T20:00:00Z');
const later = (minutes: number) => new Date(NOW.getTime() + minutes * MINUTE);

async function member(name: string, place = 'ca.ni.mn.managua'): Promise<string> {
  const { userId } = await register(db(), { email: `near-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context);
  const [row] = await db().select({ id: locations.id }).from(locations).where(eq(locations.code, place));
  await db().insert(userProfiles).values({ userId, locationId: row!.id }).onConflictDoUpdate({ target: userProfiles.userId, set: { locationId: row!.id } });
  return userId;
}
const codeOf = (link: string) => link.split('/').at(-1)!;
const news = async (userId: string) => (await db().select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.category, 'near'))).orderBy(notifications.createdAt)).map(({ type, params }) => [type, params] as const);
const types = async (userId: string) => (await news(userId)).map(([type]) => type);
/** Ana travels; Rosa came in by her link. */
async function two() {
  const [ana, rosa] = [await member('Ana'), await member('Rosa')];
  const code = codeOf(await db().transaction((tx) => myLink(tx, ana)));
  await db().transaction((tx) => joinPeople(tx, rosa, code, NOW));
  await db().delete(notifications);
  return { ana, rosa, code };
}
const begin = (userId: string, minutes = 120, place = 'Estelí') => db().transaction((tx) => beginJourney(tx, userId, { place, dueAt: later(minutes) }, NOW));

beforeEach(async () => { process.env.ROXI_KEY = 'near-test-key-with-more-than-32-letters-0001'; resetServerEnvCache(); await resetTransactionalData(); });
afterAll(async () => { delete process.env.ROXI_KEY; resetServerEnvCache(); await closeDb(); });

describe('arriving well', () => {
  it('tells their people that they left and that they arrived, once each', async () => {
    const { ana, rosa, code } = await two();
    const { people, journey } = await begin(ana);
    expect([people.map(({ name }) => name), journey.place, journey.state]).toEqual([['Rosa'], 'Estelí', 'going']);
    // The same yes sent twice by a bad connection.
    await begin(ana);
    expect(await news(rosa)).toEqual([['near.started', { name: 'Ana', place: 'Estelí', hour: expect.stringContaining('4:00') }]]);
    expect(await readLink(db(), code, null, 'a', NOW)).toMatchObject({ name: 'Ana', own: false, mine: false, journey: { place: 'Estelí', state: 'going' } });
    expect((await db().transaction((tx) => arrive(tx, ana, later(100))))).toEqual({ place: 'Estelí', told: 1 });
    expect(await db().transaction((tx) => arrive(tx, ana, later(101)))).toBeNull();
    expect(await types(rosa)).toEqual(['near.started', 'near.arrived']);
    expect((await nearUpkeep(db(), later(400)))).toEqual({ asked: 0, told: 0 });
  });
  it('asks at the hour, and tells their people only when nobody answered', async () => {
    const { ana, rosa } = await two();
    await begin(ana);
    expect(await nearUpkeep(db(), later(119))).toEqual({ asked: 0, told: 0 });
    expect(await nearUpkeep(db(), later(121))).toEqual({ asked: 1, told: 0 });
    expect(await nearUpkeep(db(), later(140))).toEqual({ asked: 0, told: 0 });
    expect(await types(rosa)).toEqual(['near.started']);
    expect(await nearUpkeep(db(), later(120 + NEAR_RULES.graceMinutes))).toEqual({ asked: 0, told: 1 });
    expect(await nearUpkeep(db(), later(200))).toEqual({ asked: 0, told: 0 });
    expect((await news(rosa)).at(-1)).toEqual(['near.late', { name: 'Ana', place: 'Estelí', hour: expect.stringContaining('4:00') }]);
    // And when she answers, they know.
    // The notification handler reads the system time. Keep it on the journey's clock without faking database timers.
    vi.useFakeTimers({ toFake: ['Date'], now: later(200) });
    try {
      expect(await answerNear(db(), ana, 'more')).toBe(true);
      const [moved] = await db().select({ dueAt: nearJourneys.dueAt }).from(nearJourneys).where(eq(nearJourneys.userId, ana));
      expect(moved?.dueAt).toEqual(later(200 + NEAR_RULES.moreMinutes));
    } finally {
      vi.useRealTimers();
    }
    expect(await types(rosa)).toEqual(['near.started', 'near.late', 'near.moved']);
  });
  it('gives thirty minutes more as many times as they ask, and still asks again', async () => {
    const { ana } = await two();
    await begin(ana);
    await nearUpkeep(db(), later(121));
    const until = await db().transaction((tx) => moreTime(tx, ana, later(125)));
    expect(until!.getTime()).toBe(later(125 + NEAR_RULES.moreMinutes).getTime());
    const [row] = await db().select().from(notifications).where(and(eq(notifications.userId, ana), eq(notifications.type, 'near.ask')));
    expect(row!.readAt).not.toBeNull();
  });
  it('gives the whole half hour to whoever was asked late because the server was down', async () => {
    const { ana } = await two();
    await begin(ana);
    expect(await nearUpkeep(db(), later(300))).toEqual({ asked: 1, told: 0 });
    expect(await nearUpkeep(db(), later(310))).toEqual({ asked: 0, told: 0 });
    expect(await nearUpkeep(db(), later(331))).toEqual({ asked: 0, told: 1 });
  });
  it('keeps the place sealed, and nothing of it a day later', async () => {
    const { ana, code } = await two();
    await begin(ana, 60, 'La casa de mi mamá');
    const [row] = await db().select().from(nearJourneys);
    expect(row!.placeSealed).not.toContain('mamá');
    await db().transaction((tx) => arrive(tx, ana, later(50)));
    const tomorrow = later(50 + NEAR_RULES.keepHours * 60 + 1);
    await nearUpkeep(db(), tomorrow);
    expect(await db().select().from(nearJourneys)).toEqual([]);
    expect(await readLink(db(), code, null, 'a', tomorrow)).toMatchObject({ journey: null });
  });
  it('does not begin without a place, for an hour ago nor for next week', async () => {
    const { ana } = await two();
    for (const [place, minutes] of [['  ', 60], ['León', -5], ['León', 60 * 24 * 7]] as const) await expect(begin(ana, minutes, place)).rejects.toThrow();
    expect(await db().transaction((tx) => stopJourney(tx, ana, NOW))).toBe(false);
  });
});

describe('their people', () => {
  it('come in by the link, and either of the two ends it', async () => {
    const { ana, rosa, code } = await two();
    expect(await readLink(db(), code, rosa, 'a', NOW)).toMatchObject({ mine: true });
    const { following } = await myNear(db(), rosa, NOW);
    expect(following.map(({ name }) => name)).toEqual(['Ana']);
    const stranger = await member('Extraña');
    await expect(db().transaction((tx) => leavePeople(tx, stranger, following[0]!.id))).rejects.toThrow();
    await db().transaction((tx) => leavePeople(tx, ana, following[0]!.id));
    // From now on silence means nothing, and she knows it.
    expect(await types(rosa)).toEqual(['near.ended']);
    expect((await myNear(db(), ana, NOW)).people).toEqual([]);
  });
  it('do not come in by a link that was changed, nor by their own', async () => {
    const { ana, code } = await two();
    const next = codeOf(await db().transaction((tx) => changeLink(tx, ana)));
    expect(next).not.toBe(code);
    expect(await readLink(db(), code, null, 'a', NOW)).toBeNull();
    await expect(db().transaction((tx) => joinPeople(tx, ana, next, NOW))).rejects.toThrow();
    expect((await myNear(db(), ana, NOW)).people).toHaveLength(1);
  });
  it('are told when that one leaves Yavaya', async () => {
    const { ana, rosa } = await two();
    await begin(ana);
    await db().transaction((tx) => closeNearOf(tx, ana));
    expect(await types(rosa)).toEqual(['near.started', 'near.ended']);
    expect([await db().select().from(nearPeople), await db().select().from(nearJourneys)]).toEqual([[], []]);
  });
});

describe('after the ground shook', () => {
  const feed = (mag: number, minutesAgo = 20) => async () => ({ features: [{ id: 'us7000abcd', properties: { mag, time: NOW.getTime() - minutesAgo * MINUTE, type: 'earthquake' }, geometry: { coordinates: [-86.4, 11.95, 20] } }] });
  it('asks those who live near and have somebody, once, and one word tells their people', async () => {
    const { ana, rosa, code } = await two();
    const alone = await member('Sola');
    const far = await member('Lejos', 'ca.cr.sj.san-jose').catch(() => null);
    expect(await quakesUpkeep(db(), NOW, feed(5.8))).toEqual({ seen: 1, asked: 1 });
    expect(await quakesUpkeep(db(), NOW, feed(5.8))).toEqual({ seen: 1, asked: 0 });
    expect((await news(ana)).at(-1)).toEqual(['near.shaken', { strong: '5.8', place: 'Managua', hour: expect.stringContaining('1:40') }]);
    expect(await types(alone)).toEqual([]);
    if (far) expect(await types(far)).toEqual([]);
    // Whoever waits is not told that somebody is in danger, because nobody knows it.
    expect(await types(rosa)).toEqual([]);
    expect(await readLink(db(), code, null, 'a', NOW)).toMatchObject({ asked: NOW });
    expect(await db().transaction((tx) => sayWell(tx, ana, later(3)))).toEqual({ told: 1 });
    expect(await db().transaction((tx) => sayWell(tx, ana, later(3)))).toEqual({ told: 0 });
    expect(await types(rosa)).toEqual(['near.ok']);
    expect(await readLink(db(), code, null, 'a', later(4))).toMatchObject({ asked: null, okAt: later(3) });
    expect((await db().select().from(nearEvents))[0]).toMatchObject({ magnitude: 58, asked: 1 });
  });
  it('asks nobody about a small one', async () => {
    const { ana } = await two();
    expect(await quakesUpkeep(db(), NOW, feed(4.9))).toEqual({ seen: 0, asked: 0 });
    expect(await types(ana)).toEqual([]);
  });
});

describe('in the conversation with Roxi', () => {
  const write = async (userId: string | null, ...turns: string[]) => reply(db(), talk(turns, { locale: 'es', today: NOW, place: 'web', country: 'ni' }), { locale: 'es', place: 'web', now: NOW, timeZone: 'America/Managua', ...(userId ? { member: { userId, sessionId: crypto.randomUUID() } } : {}) });
  it('says back what it understood, and tells nobody before the yes', async () => {
    const { ana, rosa } = await two();
    const asked = await write(ana, 'voy para Estelí, llego a las 6, avísale a mi gente');
    expect(asked.lines.join(' ')).toContain('Vas para Estelí y llegas a las 6:00'); expect(asked.lines.join(' ')).toContain('Rosa'); expect(asked.chips[0]).toBe('Sí, avísales');
    expect(await types(rosa)).toEqual([]);
    const gone = await write(ana, 'voy para Estelí, llego a las 6, avísale a mi gente', 'Sí, avísales');
    expect(gone.alert).toBe(true); expect(gone.links[0]!.href).toContain('wa.me'); expect(decodeURIComponent(gone.links[0]!.href)).toContain('/llego/');
    expect(await types(rosa)).toEqual(['near.started']);
    expect((await write(rosa, '¿ya llegó mi hermana?')).lines[0]).toContain('Ana. Dijo que llega a las 6:00');
    expect((await write(ana, 'ya llegué')).lines).toEqual(['Qué bueno que llegaste. Ya le avisé a tu gente.']);
    expect((await write(ana, 'ya llegué')).lines[0]).toContain('No tenía ningún viaje');
  });
  it('needs an account, and says why', async () => {
    const said = await write(null, 'voy para Estelí y llego a las 6', 'sí');
    expect(said.lines[0]).toContain('cuenta gratis'); expect(said.links[0]!.href).toBe('/register');
    expect(await db().select({ id: users.id }).from(users)).toEqual([]);
  });
});
