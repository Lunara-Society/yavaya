import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { auditEvents, notificationPreferences, notifications, sunriseInvites, sunriseWatchers, sunrises, users } from '@/server/db/schema';
import { SUNRISE_RULES } from '@/config/business-rules';
import type { EmailMessage } from '@/server/domains/notifications/email/provider';
import { register } from '@/server/domains/identity/service';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { setBlocked } from '@/server/domains/safety/blocks';
import { acceptInvite, countCodeTry, inviteToSunrise, mySunrise, raiseSun, readInvite, saveSunrise, sayWeSpoke, sendHug, setSunriseEmail, stopSharing, sunriseUpkeep, theirSunrises, type Whose } from '@/server/domains/sunrise/service';
import { resetTransactionalData } from '../helpers/database';

/**
 * "Buenos días" (docs/SUNRISE.md): who may see whom, what they are told and
 * when, and the three things it must never become: a watch on somebody, a
 * diary of their mornings, or a false calm.
 */

/** Each member signs up from their own network: a family of nine is not a flood of accounts. */
const context = () => ({ networkHash: null, addressHash: `sunrise-${crypto.randomUUID()}`, deviceFingerprint: null, userAgent: 'vitest' });
const MANAGUA = 'America/Managua';
const at = (text: string) => new Date(`${text}-06:00`);
const DAY1 = at('2026-12-22T06:52:00');

async function member(name: string) {
  const { userId } = await register(db(), { email: `sun-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context());
  await db().update(users).set({ status: 'active', emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  return userId;
}

/** `watcher` starts seeing the sun of `owner`, through a real invitation. */
async function share(owner: string, watcher: string, now = DAY1, byEmail = false) {
  const { code } = await db().transaction((tx) => inviteToSunrise(tx, owner, { whose: 'mine', timeZone: MANAGUA }, now));
  await db().transaction((tx) => acceptInvite(tx, watcher, code, { timeZone: 'Europe/Madrid', byEmail }, now));
  const [pair] = await db().select().from(sunriseWatchers).where(and(eq(sunriseWatchers.ownerUserId, owner), eq(sunriseWatchers.watcherUserId, watcher)));
  return pair!.id;
}
const raise = (userId: string, now: Date, over: object = {}) => db().transaction((tx) => raiseSun(tx, userId, { timeZone: MANAGUA, ...over }, now));
const newsOf = async (userId: string) => (await db().select({ type: notifications.type, body: notifications.bodyKey, params: notifications.params }).from(notifications).where(eq(notifications.userId, userId)).orderBy(notifications.createdAt)).map((row) => row);
const typesOf = async (userId: string) => (await newsOf(userId)).map((row) => row.type);
const look = async (watcher: string, now: Date) => (await theirSunrises(db(), watcher, now))[0]!;
const failsWith = (key: string) => expect.objectContaining({ messageKey: key });

beforeEach(resetTransactionalData);
afterAll(closeDb);

describe('who sees whom', () => {
  it('an invitation from whoever lives alone lets one person see their sun, and says so', async () => {
    const [rosa, ana, otro] = [await member('Rosa'), await member('Ana'), await member('Otro')];
    const { code, url } = await db().transaction((tx) => inviteToSunrise(tx, rosa, { whose: 'mine', timeZone: MANAGUA }, DAY1));
    expect(url.endsWith(`/salud/buenos-dias/${code}`)).toBe(true);
    // Typed by hand, in small letters and with a dash: still the same code.
    const typed = `${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase();
    expect(await readInvite(db(), typed, null, DAY1)).toEqual({ whose: 'mine', name: 'Rosa', own: false });
    await db().transaction((tx) => acceptInvite(tx, ana, typed, { timeZone: 'Europe/Madrid' }, DAY1));

    expect((await mySunrise(db(), rosa, DAY1))!.people.map((person) => person.name)).toEqual(['Ana']);
    expect(await look(ana, DAY1)).toMatchObject({ name: 'Rosa', state: 'up', timeZone: MANAGUA, byMinute: SUNRISE_RULES.byMinute });
    expect(await newsOf(rosa)).toMatchObject([{ type: 'sunrise.joined', params: { name: 'Ana' } }]);
    // Good for one person.
    await expect(db().transaction((tx) => acceptInvite(tx, otro, code, { timeZone: MANAGUA }, DAY1))).rejects.toEqual(failsWith('sunrise.error.code'));
    expect(await theirSunrises(db(), otro, DAY1)).toEqual([]);
  });

  it('an invitation from the family shows nothing until whoever lives alone says yes', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    const { code } = await db().transaction((tx) => inviteToSunrise(tx, ana, { whose: 'yours', timeZone: 'Europe/Madrid' }, DAY1));
    expect(await mySunrise(db(), ana, DAY1)).toBeNull();
    expect(await theirSunrises(db(), ana, DAY1)).toEqual([]);
    await db().transaction((tx) => acceptInvite(tx, rosa, code, { timeZone: MANAGUA, byEmail: true }, DAY1));
    expect(await look(ana, DAY1)).toMatchObject({ name: 'Rosa', timeZone: MANAGUA, byEmail: false });
    expect(await newsOf(ana)).toMatchObject([{ type: 'sunrise.accepted', params: { name: 'Rosa' } }]);
  });

  it('refuses one’s own code, one that ran out and one nobody made, and tells them apart from nothing', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    const { code } = await db().transaction((tx) => inviteToSunrise(tx, rosa, { whose: 'mine', timeZone: MANAGUA }, DAY1));
    const accept = (userId: string, typed: string, now = DAY1) => db().transaction((tx) => acceptInvite(tx, userId, typed, { timeZone: MANAGUA }, now));
    await expect(accept(rosa, code)).rejects.toEqual(failsWith('sunrise.error.own'));
    await expect(accept(ana, 'BCDF2345')).rejects.toEqual(failsWith('sunrise.error.code'));
    await expect(accept(ana, 'hola')).rejects.toEqual(failsWith('sunrise.error.code'));
    await expect(accept(ana, code, at('2026-12-30T07:00:00'))).rejects.toEqual(failsWith('sunrise.error.code'));
    // None of that used it up.
    await accept(ana, code);
    expect(await theirSunrises(db(), ana, DAY1)).toHaveLength(1);
  });

  it('keeps the code itself out of the database', async () => {
    const rosa = await member('Rosa');
    const { code } = await db().transaction((tx) => inviteToSunrise(tx, rosa, { whose: 'mine', timeZone: MANAGUA }, DAY1));
    const [row] = await db().select().from(sunriseInvites);
    expect(JSON.stringify(row)).not.toContain(code);
  });

  it('stops somebody trying codes', async () => {
    const ana = await member('Ana');
    await Promise.all(Array.from({ length: SUNRISE_RULES.codeTriesPerHour }, () => countCodeTry(db(), ana)));
    await expect(countCodeTry(db(), ana)).rejects.toEqual(failsWith('error.rate_limited'));
  });

  it('has room for a family, not for a crowd', async () => {
    const rosa = await member('Rosa');
    const people = await Promise.all(Array.from({ length: SUNRISE_RULES.maxPeople + 1 }, (_, index) => member(`Gente ${index}`)));
    await people.slice(0, -1).reduce(async (before, person) => { await before; await share(rosa, person); }, Promise.resolve());
    await expect(share(rosa, people.at(-1)!)).rejects.toEqual(failsWith('sunrise.error.too_many_people'));
  });

  it('lets a stranger do nothing with a pair that is not theirs', async () => {
    const [rosa, ana, otro] = [await member('Rosa'), await member('Ana'), await member('Otro')];
    const pair = await share(rosa, ana);
    const refused = [stopSharing, sendHug, sayWeSpoke].map((change) => expect(db().transaction((tx) => change(tx, otro, pair))).rejects.toEqual(failsWith('error.not_found')));
    await Promise.all(refused);
    // Rosa cannot speak for Ana either: a hug and "ya hablé" belong to whoever is looking.
    await expect(db().transaction((tx) => sayWeSpoke(tx, rosa, pair))).rejects.toEqual(failsWith('error.not_found'));
    await expect(db().transaction((tx) => stopSharing(tx, ana, '../admin'))).rejects.toEqual(failsWith('error.not_found'));
    await expect(db().transaction((tx) => setSunriseEmail(tx, otro, pair, true))).rejects.toEqual(failsWith('error.not_found'));
  });
});

describe('a morning without sun', () => {
  it('tells every one of them once, and tells them again when it does come up', async () => {
    const [rosa, ana, luis] = [await member('Rosa'), await member('Ana'), await member('Luis')];
    await share(rosa, ana);
    await share(rosa, luis);
    await raise(rosa, DAY1);
    expect(await sunriseUpkeep(db(), at('2026-12-23T08:59:00'))).toMatchObject({ told: 0, failed: 0 });
    expect(await look(ana, at('2026-12-23T08:59:00'))).toMatchObject({ state: 'waiting' });

    expect(await sunriseUpkeep(db(), at('2026-12-23T09:05:00'))).toMatchObject({ told: 2, failed: 0 });
    expect(await sunriseUpkeep(db(), at('2026-12-23T09:20:00'))).toMatchObject({ told: 0 });
    expect(await newsOf(ana)).toMatchObject([{ type: 'sunrise.missing', body: 'sunrise.notify.missing_body', params: { name: 'Rosa', time: '9:00' } }]);
    expect(await look(luis, at('2026-12-23T09:20:00'))).toMatchObject({ state: 'late' });

    await raise(rosa, at('2026-12-23T10:12:00'));
    expect(await typesOf(ana)).toEqual(['sunrise.missing', 'sunrise.up']);
    expect(await look(ana, at('2026-12-23T10:13:00'))).toMatchObject({ state: 'up', lastAt: at('2026-12-23T10:12:00').toISOString() });
    // An ordinary morning is nobody's news.
    await raise(rosa, at('2026-12-24T07:00:00'));
    expect(await typesOf(ana)).toHaveLength(2);
  });

  it('stops after three mornings, says that it stops, and starts again with the next sun', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    await share(rosa, ana);
    const mornings = ['23', '24', '25', '26', '27'].map((day) => at(`2026-12-${day}T09:10:00`));
    // Read after each one: old news is let go, and the test's days run faster than the database's clock.
    const heard = await mornings.reduce<Promise<string[][]>>(async (before, now) => {
      const so = await before;
      await sunriseUpkeep(db(), now);
      const news = await newsOf(ana);
      await db().delete(notifications);
      return [...so, news.map((row) => `${row.body} ${row.params.days}`)];
    }, Promise.resolve([]));
    expect(heard).toEqual([['sunrise.notify.missing_body 1'], ['sunrise.notify.missing_body 2'], [`sunrise.notify.missing_last_body ${SUNRISE_RULES.maxMissed}`], [], []]);
    expect(await look(ana, at('2026-12-28T06:00:00'))).toMatchObject({ state: 'late', lastAt: DAY1.toISOString() });

    await raise(rosa, at('2026-12-28T07:00:00'));
    expect((await typesOf(ana)).at(-1)).toBe('sunrise.up');
    expect(await sunriseUpkeep(db(), at('2026-12-29T09:10:00'))).toMatchObject({ told: 1 });
  });

  it('is over for everybody once one of them has spoken with her', async () => {
    const [rosa, ana, luis] = [await member('Rosa'), await member('Ana'), await member('Luis')];
    const pair = await share(rosa, ana);
    await share(rosa, luis);
    await sunriseUpkeep(db(), at('2026-12-23T09:05:00'));
    await db().transaction((tx) => sayWeSpoke(tx, ana, pair, at('2026-12-23T09:30:00')));
    expect(await newsOf(luis)).toMatchObject([{ type: 'sunrise.missing' }, { type: 'sunrise.spoke', params: { who: 'Ana', name: 'Rosa' } }]);
    expect(await typesOf(ana)).toEqual(['sunrise.missing']);
    expect(await look(luis, at('2026-12-23T12:00:00'))).toMatchObject({ state: 'spoke', spoke: { name: 'Ana' } });
    // The next morning counts from there.
    expect(await sunriseUpkeep(db(), at('2026-12-24T09:05:00'))).toMatchObject({ told: 2 });
    expect((await newsOf(luis)).at(-1)).toMatchObject({ type: 'sunrise.missing', body: 'sunrise.notify.missing_body' });
  });

  it('tells nobody while she rests, and nobody when nobody is looking', async () => {
    const [rosa, ana, sola] = [await member('Rosa'), await member('Ana'), await member('Sola')];
    await share(rosa, ana);
    await raise(sola, DAY1);
    await db().transaction((tx) => saveSunrise(tx, rosa, { timeZone: MANAGUA, restDays: 7 }, DAY1));
    expect(await look(ana, at('2026-12-25T12:00:00'))).toMatchObject({ state: 'resting', restUntil: '2026-12-29' });
    expect(await newsOf(ana)).toMatchObject([{ type: 'sunrise.rest', params: { name: 'Rosa', days: 7 } }]);
    expect(await sunriseUpkeep(db(), at('2026-12-28T12:00:00'))).toMatchObject({ told: 0, failed: 0 });
    expect(await sunriseUpkeep(db(), at('2026-12-29T09:05:00'))).toMatchObject({ told: 1 });
    // A sun ends the rest by itself: somebody back from a trip should not have to remember.
    await raise(rosa, at('2026-12-29T09:30:00'));
    await db().transaction((tx) => saveSunrise(tx, rosa, { timeZone: MANAGUA, restDays: 7 }, at('2026-12-29T09:31:00')));
    await raise(rosa, at('2026-12-30T07:00:00'));
    expect((await mySunrise(db(), rosa, at('2026-12-30T07:01:00')))!.restUntil).toBeNull();
  });

  it('goes by the hour she set and the zone her phone is in', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    await share(rosa, ana);
    await db().transaction((tx) => saveSunrise(tx, rosa, { timeZone: MANAGUA, byMinute: 7 * 60 }, DAY1));
    expect(await sunriseUpkeep(db(), at('2026-12-23T07:01:00'))).toMatchObject({ told: 1 });
    // She travels: the phone says Madrid, and nine there is seven hours earlier than nine at home.
    await raise(rosa, at('2026-12-23T07:30:00'), { timeZone: 'Europe/Madrid' });
    await db().transaction((tx) => saveSunrise(tx, rosa, { timeZone: 'Europe/Madrid', byMinute: 9 * 60 }, at('2026-12-23T07:31:00')));
    expect(await sunriseUpkeep(db(), new Date('2026-12-24T07:59:00Z'))).toMatchObject({ told: 0 });
    expect(await sunriseUpkeep(db(), new Date('2026-12-24T08:01:00Z'))).toMatchObject({ told: 1 });
  });

  it('refuses hours that are not a morning, zones that do not exist and clocks gone mad', async () => {
    const rosa = await member('Rosa');
    const save = (input: object) => db().transaction((tx) => saveSunrise(tx, rosa, { timeZone: MANAGUA, ...input }, DAY1));
    await expect(save({ byMinute: 20 * 60 })).rejects.toEqual(failsWith('sunrise.error.hour'));
    await expect(save({ byMinute: 7 * 60 + 7 })).rejects.toEqual(failsWith('sunrise.error.hour'));
    await expect(save({ timeZone: 'Yavaya/Sol' })).rejects.toEqual(failsWith('sunrise.error.zone'));
    await expect(raise(rosa, DAY1, { at: at('2026-12-25T06:00:00').toISOString() })).rejects.toEqual(failsWith('sunrise.error.when'));
    await expect(raise(rosa, DAY1, { at: at('2026-12-19T06:00:00').toISOString() })).rejects.toEqual(failsWith('sunrise.error.when'));
  });

  it('one row that cannot be told does not silence the others', async () => {
    const [rosa, ana, elena, beto] = [await member('Rosa'), await member('Ana'), await member('Elena'), await member('Beto')];
    await share(rosa, ana);
    await share(elena, beto);
    // A zone this server has never heard of, as a future phone could one day send and an older server have accepted.
    await db().update(sunrises).set({ timeZone: 'Mars/Olympus', dueAt: at('2026-12-23T08:00:00') }).where(eq(sunrises.userId, rosa));
    const result = await sunriseUpkeep(db(), at('2026-12-23T09:05:00'));
    expect(await typesOf(beto)).toEqual(['sunrise.missing']);
    expect(result.told).toBeGreaterThanOrEqual(1);
  });
});

describe('a sun without signal', () => {
  it('keeps the hour of the finger, and never goes back in time', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    await share(rosa, ana);
    await raise(rosa, at('2026-12-23T11:00:00'), { at: at('2026-12-23T06:40:00').toISOString() });
    expect(await look(ana, at('2026-12-23T11:01:00'))).toMatchObject({ state: 'up', lastAt: at('2026-12-23T06:40:00').toISOString() });
    // A second phone delivers an older one afterwards.
    await raise(rosa, at('2026-12-23T11:05:00'), { at: at('2026-12-22T20:00:00').toISOString() });
    expect(await look(ana, at('2026-12-23T11:06:00'))).toMatchObject({ lastAt: at('2026-12-23T06:40:00').toISOString() });
  });
});

describe('yesterday’s sun, delivered today', () => {
  it('explains yesterday and is no comfort about this morning', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    await share(rosa, ana);
    await sunriseUpkeep(db(), at('2026-12-23T09:05:00'));
    // Her phone finds signal the next day, before the hour: yesterday is explained and today is only waiting.
    await raise(rosa, at('2026-12-24T08:00:00'), { at: at('2026-12-23T07:00:00').toISOString() });
    expect(await look(ana, at('2026-12-24T08:01:00'))).toMatchObject({ state: 'waiting', lastAt: at('2026-12-23T07:00:00').toISOString() });
    expect(await typesOf(ana)).toEqual(['sunrise.missing']);
    expect(await sunriseUpkeep(db(), at('2026-12-24T09:05:00'))).toMatchObject({ told: 1 });
  });

  it('does not swallow an alert that was about to be given', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    await share(rosa, ana);
    // It arrives between the hour and the next round of the schedule.
    await raise(rosa, at('2026-12-23T09:02:00'), { at: at('2026-12-22T19:00:00').toISOString() });
    expect(await look(ana, at('2026-12-23T09:03:00'))).toMatchObject({ state: 'late' });
    expect(await sunriseUpkeep(db(), at('2026-12-23T09:05:00'))).toMatchObject({ told: 1 });
    // And one that arrives after it does not call the worry off either; only a sun of today does.
    await raise(rosa, at('2026-12-23T09:30:00'), { at: at('2026-12-22T20:00:00').toISOString() });
    expect(await typesOf(ana)).toEqual(['sunrise.missing']);
    await raise(rosa, at('2026-12-23T09:40:00'));
    expect(await typesOf(ana)).toEqual(['sunrise.missing', 'sunrise.up']);
  });
});

describe('company both ways', () => {
  it('asks to be called, and is no longer waiting once somebody did', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    const pair = await share(rosa, ana);
    await raise(rosa, at('2026-12-23T07:00:00'), { call: true });
    await raise(rosa, at('2026-12-23T07:05:00'), { call: true });
    expect(await typesOf(ana)).toEqual(['sunrise.call']);
    expect((await look(ana, at('2026-12-23T07:06:00'))).callAt).not.toBeNull();
    await db().transaction((tx) => sayWeSpoke(tx, ana, pair, at('2026-12-23T08:00:00')));
    expect(await look(ana, at('2026-12-23T08:01:00'))).toMatchObject({ state: 'up', callAt: null });
  });

  it('brings a hug back to her window, and ten in a row are one', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    const pair = await share(rosa, ana);
    const now = at('2026-12-23T07:10:00');
    await [1, 2, 3].reduce(async (before) => { await before; await db().transaction((tx) => sendHug(tx, ana, pair, now)); }, Promise.resolve());
    expect(await typesOf(rosa)).toEqual(['sunrise.joined', 'sunrise.hug']);
    expect((await mySunrise(db(), rosa, now))!.people[0]).toMatchObject({ name: 'Ana', hugAt: now.toISOString() });
  });
});

describe('what it must never become', () => {
  it('no diary: many mornings leave one row, one hour, and nothing in the trail that cannot be erased', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    await share(rosa, ana);
    const before = (await db().select().from(auditEvents)).length;
    const mornings = ['23', '24', '25', '26'].map((day) => at(`2026-12-${day}T07:00:00`));
    await mornings.reduce(async (previous, now) => { await previous; await raise(rosa, now); }, Promise.resolve());
    expect(await db().select().from(sunrises)).toHaveLength(1);
    expect((await db().select().from(auditEvents)).length).toBe(before);
    // And the news of a bad morning is let go a few days later.
    await sunriseUpkeep(db(), at('2026-12-27T09:05:00'));
    await db().update(notifications).set({ createdAt: at('2026-12-27T09:05:00') });
    await raise(rosa, at('2026-12-27T10:00:00'));
    await db().update(notifications).set({ createdAt: at('2026-12-27T10:00:00') });
    const restAt = at('2026-12-27T10:01:00');
    await db().transaction((tx) => saveSunrise(tx, rosa, { timeZone: MANAGUA, restDays: 30 }, restAt));
    // The database timestamps this last notice on its own clock. Keep it on the same simulated morning.
    const rest = await db().update(notifications).set({ createdAt: restAt })
      .where(and(eq(notifications.userId, ana), eq(notifications.type, 'sunrise.rest')))
      .returning({ type: notifications.type });
    expect(rest).toHaveLength(1);
    await sunriseUpkeep(db(), at('2026-12-31T09:05:00'));
    expect(await typesOf(ana)).toEqual([]);
  });

  it('no false calm: whoever can no longer see a sun is told so, whichever way it ended', async () => {
    const [rosa, ana, luis, eva, sol] = [await member('Rosa'), await member('Ana'), await member('Luis'), await member('Eva'), await member('Sol')];
    const pair = await share(rosa, ana);
    await share(rosa, luis);
    await share(rosa, eva);
    const leaves = await share(rosa, sol);
    await db().transaction((tx) => stopSharing(tx, rosa, pair));
    await db().transaction((tx) => setBlocked(tx, { userId: rosa, otherUserId: luis, on: true }));
    await db().transaction((tx) => stopSharing(tx, sol, leaves));
    await db().transaction((tx) => deleteOwnAccount(tx, { userId: rosa }));
    expect(await newsOf(ana)).toMatchObject([{ type: 'sunrise.ended', params: { name: 'Rosa' } }]);
    expect(await typesOf(luis)).toEqual(['sunrise.ended']);
    expect(await newsOf(eva)).toMatchObject([{ type: 'sunrise.ended', params: { name: 'Rosa' } }]);
    expect(await typesOf(sol)).toEqual([]);
    expect(await db().select().from(sunriseWatchers)).toEqual([]);
    expect(await db().select().from(sunrises)).toEqual([]);
  });

  it('nobody blocked can come back in with a code', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    await db().transaction((tx) => setBlocked(tx, { userId: rosa, otherUserId: ana, on: true }));
    await expect(share(rosa, ana)).rejects.toEqual(failsWith('sunrise.error.code'));
  });
});

describe('by email, for whoever asked', () => {
  const recorder = () => {
    const sent: EmailMessage[] = [];
    return { sent, available: () => true, send: async (message: EmailMessage) => { sent.push(message); } };
  };

  it('writes only to whoever switched it on, once, and in their language', async () => {
    const [rosa, ana, luis] = [await member('Rosa'), await member('Ana'), await member('Luis')];
    await share(rosa, ana, DAY1, true);
    await share(rosa, luis);
    await db().update(users).set({ locale: 'en' }).where(eq(users.id, ana));
    const delivery = recorder();
    // The clock of the news is the database's own, so this one runs in real time.
    const now = new Date();
    await db().update(sunrises).set({ lastAt: new Date(now.getTime() - 2 * 86_400_000), dueAt: new Date(now.getTime() - 60_000) }).where(eq(sunrises.userId, rosa));
    expect(await sunriseUpkeep(db(), now, delivery)).toMatchObject({ told: 2, mailed: 1, failed: 0 });
    expect(delivery.sent).toHaveLength(1);
    expect(delivery.sent[0]!.subject).toBe('Rosa’s sun has not risen today');
    expect(delivery.sent[0]!.text).toContain('/salud/buenos-dias');
    expect(await sunriseUpkeep(db(), now, delivery)).toMatchObject({ mailed: 0 });
  });

  it('also writes when it is over: whoever only reads email must not go on trusting the silence', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    const pair = await share(rosa, ana, DAY1, true);
    await db().transaction((tx) => stopSharing(tx, rosa, pair));
    const delivery = recorder();
    expect(await sunriseUpkeep(db(), new Date(), delivery)).toMatchObject({ mailed: 1 });
    expect(delivery.sent[0]!.subject).toBe('Ya no ves el sol de Rosa');
  });

  it('changing the hour does not make anybody forget that they are owed a relief', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    await share(rosa, ana);
    await sunriseUpkeep(db(), at('2026-12-23T09:05:00'));
    await db().transaction((tx) => saveSunrise(tx, rosa, { timeZone: MANAGUA, byMinute: 10 * 60 }, at('2026-12-23T09:10:00')));
    await raise(rosa, at('2026-12-23T09:11:00'));
    expect(await typesOf(ana)).toEqual(['sunrise.missing', 'sunrise.up']);
  });

  it('tries again when the mail server refused it, and says that it failed', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    await share(rosa, ana, DAY1, true);
    const now = new Date();
    await db().update(sunrises).set({ lastAt: new Date(now.getTime() - 2 * 86_400_000), dueAt: new Date(now.getTime() - 60_000) }).where(eq(sunrises.userId, rosa));
    const broken = { available: () => true, send: async () => { throw new Error('mail server down'); } };
    expect(await sunriseUpkeep(db(), now, broken)).toMatchObject({ told: 1, mailed: 0, failed: 1 });
    const delivery = recorder();
    expect(await sunriseUpkeep(db(), now, delivery)).toMatchObject({ mailed: 1, failed: 0 });
  });

  it('is silent for whoever switched these alerts off in their settings', async () => {
    const [rosa, ana] = [await member('Rosa'), await member('Ana')];
    await share(rosa, ana);
    await db().insert(notificationPreferences).values({ userId: ana, category: 'sunrise', channel: 'in_app', enabled: false });
    expect(await sunriseUpkeep(db(), at('2026-12-23T09:05:00'))).toMatchObject({ told: 0 });
  });
});

const both: readonly Whose[] = ['mine', 'yours'];
describe('the two kinds of invitation', () => {
  it.each(both)('%s: using the same pair twice changes nothing and tells nobody again', async (whose) => {
    const [one, two] = [await member('Una'), await member('Otra')];
    const again = async () => {
      const { code } = await db().transaction((tx) => inviteToSunrise(tx, one, { whose, timeZone: MANAGUA }, DAY1));
      await db().transaction((tx) => acceptInvite(tx, two, code, { timeZone: MANAGUA }, DAY1));
    };
    await again();
    await again();
    expect(await db().select().from(sunriseWatchers)).toHaveLength(1);
    expect(await typesOf(one)).toHaveLength(1);
  });
});
