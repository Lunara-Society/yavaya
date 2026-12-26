import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import { resetServerEnvCache } from '@/config/env';
import { closeDb, db } from '@/server/db/client';
import { auditEvents, businessClients, businessPayments, businessWork, notifications, users } from '@/server/db/schema';
import { grantRole } from '@/server/domains/access/authorize';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { register } from '@/server/domains/identity/service';
import { queuesFor } from '@/server/domains/ops/queues';
import { offerOf } from '@/server/domains/plans/base';
import { businessUpkeep } from '@/server/domains/plans/clock';
import { answerPlan, askForPlan, planOf, readMyPlan } from '@/server/domains/plans/public';
import { acceptClient, addClient, clientsOf, endClient, markAsked, noteClient, noteWork, publishClient, receivePayment, undoWork, voidPayment } from '@/server/domains/plans/team';
import { reply } from '@/server/domains/roxi/writing/reply';
import { resetTransactionalData } from '../helpers/database';

/** "Planes para negocios" (docs/PLANS-BUSINESS.md), when a person receives the money: after the promotion, or if the card is switched off. The card has its own file (plans-card.test.ts). */
const context = { networkHash: null, addressHash: 'plans-test', deviceFingerprint: null, userAgent: 'vitest' };
/** Noon in Managua. */
const on = (day: string) => new Date(`${day}T12:00:00-06:00`);
const NOW = on('2026-12-28');
const MIRNA = { name: 'Comedor Doña Mirna', what: 'Almuerzos y nacatamales', town: 'Masaya', person: 'Mirna Ruiz', phone: '8765 4321' };
let next = 0;
const other = () => ({ ...MIRNA, name: `Negocio ${(next += 1)}`, phone: `8${String(1_000_000 + next)}` });

async function member(name: string, role?: string): Promise<string> {
  const { userId } = await register(db(), { email: `plans-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  if (role) await db().transaction((tx) => grantRole(tx, { userId, roleKey: role as never, grantedBy: null }));
  await db().delete(notifications);
  return userId;
}
const as = (userId: string) => ({ userId, status: 'active' as const });
const run = <T,>(work: (tx: Parameters<Parameters<ReturnType<typeof db>['transaction']>[0]>[0]) => Promise<T>) => db().transaction(work);
const kinds = async (userId: string) => (await db().select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.category, 'account'))).orderBy(notifications.createdAt)).map(({ type }) => type).filter((type) => type.startsWith('plans.'));
const row = async (id: string) => (await db().select().from(businessClients).where(eq(businessClients.id, id)))[0];
/** Asked, signed and published. */
async function published(host: string, day = NOW, plan: 'founder' | 'normal' = 'founder', data = other()): Promise<{ id: string; code: string }> {
  const { code } = await run((tx) => askForPlan(tx, data, null));
  const id = (await clientsOf(db(), as(host), day)).rows.find(({ name }) => name === data.name)!.id;
  await run((tx) => acceptClient(tx, as(host), id, { plan, mayShow: false }, day));
  await run((tx) => publishClient(tx, as(host), id, '/mercadito/algo', day));
  return { id, code: code! };
}
const see = async (host: string, id: string, now = NOW) => (await clientsOf(db(), as(host), now)).rows.find((one) => one.id === id)!;

beforeEach(async () => {
  (P.founder as { card: boolean }).card = false;
  process.env.ROXI_KEY = 'plans-test-key-with-more-than-32-letters-01'; resetServerEnvCache();
  await db().delete(businessPayments); await db().delete(businessWork); await db().delete(businessClients); await resetTransactionalData();
});
afterAll(async () => { (P.founder as { card: boolean }).card = true; await db().delete(businessPayments); await db().delete(businessClients); delete process.env.ROXI_KEY; resetServerEnvCache(); await closeDb(); });

describe('asking', () => {
  it('needs no account, tells the team, and keeps the name and the telephone sealed', async () => {
    const host = await member('Host', 'business_host');
    const { code } = await run((tx) => askForPlan(tx, MIRNA, null));
    expect(code).toHaveLength(P.codeLength);
    const [saved] = await db().select().from(businessClients);
    expect(JSON.stringify(saved)).not.toMatch(/Mirna Ruiz|87654321|8765 4321/);
    expect(JSON.stringify(saved)).not.toContain(code);
    expect(await kinds(host)).toEqual(['plans.asked']);
    const [notice] = await db().select().from(notifications).where(eq(notifications.userId, host));
    expect(JSON.stringify(notice)).not.toMatch(/Mirna Ruiz|87654321/);
    expect(await readMyPlan(db(), code!, NOW)).toMatchObject({ name: MIRNA.name, state: 'asked', plan: 'founder', priceMinor: P.founder.priceMinor });
    // The page of a plan never gives a telephone, whoever opens it.
    expect(JSON.stringify(await readMyPlan(db(), code!, NOW))).not.toMatch(/Mirna Ruiz|87654321/);
    expect(await readMyPlan(db(), 'AAAAAAAAAA', NOW)).toBeNull();
  });
  it('twice from the same telephone gives nobody the address of the first', async () => {
    await run((tx) => askForPlan(tx, MIRNA, null));
    expect(await run((tx) => askForPlan(tx, { ...MIRNA, phone: '+505 8765-4321', name: 'Otro' }, null))).toEqual({ code: null });
    expect(await db().select().from(businessClients)).toHaveLength(1);
  });
  it('says what is missing', async () => {
    for (const [more, key] of [[{ name: ' ' }, 'name'], [{ what: '12' }, 'what'], [{ town: '' }, 'town'], [{ person: '' }, 'person'], [{ phone: '123' }, 'phone']] as const) {
      await expect(run((tx) => askForPlan(tx, { ...MIRNA, ...more }, null))).rejects.toMatchObject({ messageKey: `plans.error.${key}` });
    }
  });
});

describe('the team', () => {
  it('is only whoever has the permission', async () => {
    const [host, moderator, ana] = [await member('Host', 'business_host'), await member('Mod', 'moderator'), await member('Ana')];
    const id = await run((tx) => addClient(tx, as(host), MIRNA));
    expect(await see(host, id)).toMatchObject({ person: 'Mirna Ruiz', phone: '50587654321', todo: 'call' });
    for (const who of [moderator, ana]) {
      await expect(clientsOf(db(), as(who), NOW)).rejects.toMatchObject({ code: 'forbidden' });
      await expect(run((tx) => addClient(tx, as(who), other()))).rejects.toMatchObject({ code: 'forbidden' });
      await expect(run((tx) => receivePayment(tx, as(who), id, 'cash', NOW))).rejects.toMatchObject({ code: 'forbidden' });
    }
    await expect(clientsOf(db(), null, NOW)).rejects.toThrow();
    // And she sees no other queue of the panel.
    expect((await queuesFor(db(), host)).map(({ key }) => key)).toEqual(['business_asked', 'business_day']);
  });
  it('writes a note that only it can read', async () => {
    const host = await member('Host', 'business_host');
    const id = await run((tx) => addClient(tx, as(host), MIRNA));
    await run((tx) => noteClient(tx, as(host), id, 'Volver el jueves', NOW));
    expect((await see(host, id)).note).toBe('Volver el jueves');
    expect((await row(id))!.noteSealed).not.toContain('jueves');
  });
});

describe('the fifty places', () => {
  it('are taken when somebody signs, and end with the date', async () => {
    const host = await member('Host', 'business_host');
    expect(await offerOf(db(), NOW)).toEqual({ open: true, left: 50, places: 50, until: '2027-01-31' });
    const id = await run((tx) => addClient(tx, as(host), other()));
    expect((await offerOf(db(), NOW)).left).toBe(50);
    await run((tx) => acceptClient(tx, as(host), id, { plan: 'founder', mayShow: true }, NOW));
    expect((await offerOf(db(), NOW)).left).toBe(49);
    expect(await see(host, id)).toMatchObject({ state: 'accepted', plan: 'founder', priceMinor: 49_000, mayShow: true, todo: 'publish' });
    // The last night of January is still January in Managua.
    expect((await offerOf(db(), new Date('2027-02-01T05:30:00Z'))).open).toBe(true);
    expect((await offerOf(db(), new Date('2027-02-01T06:30:00Z'))).open).toBe(false);
    const late = await run((tx) => addClient(tx, as(host), other()));
    await expect(run((tx) => acceptClient(tx, as(host), late, { plan: 'founder', mayShow: false }, on('2027-02-01')))).rejects.toMatchObject({ messageKey: 'plans.error.no_places' });
    await run((tx) => acceptClient(tx, as(host), late, { plan: 'normal', mayShow: false }, on('2027-02-01')));
    expect((await see(host, late, on('2027-02-01'))).priceMinor).toBe(79_000);
    // Who leaves gives the place back.
    await run((tx) => endClient(tx, as(host), id, NOW));
    expect((await offerOf(db(), NOW)).left).toBe(50);
  });
  it('are never fifty-one, even at the same moment', async () => {
    const host = await member('Host', 'business_host');
    await db().insert(businessClients).values(Array.from({ length: P.founder.places - 1 }, (_, i) => ({ name: `N${i}`, what: 'x', town: 'x', codeSealed: 'x', codeHash: `h${i}`, currencyCode: 'NIO', state: 'free', plan: 'founder' })));
    const two = [await run((tx) => addClient(tx, as(host), other())), await run((tx) => addClient(tx, as(host), other()))];
    const done = await Promise.allSettled(two.map((id) => run((tx) => acceptClient(tx, as(host), id, { plan: 'founder', mayShow: false }, NOW))));
    expect(done.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect((await offerOf(db(), NOW))).toMatchObject({ open: false, left: 0 });
  });
  it('are not for the plan that the owner has not approved', async () => {
    const host = await member('Host', 'business_host');
    const id = await run((tx) => addClient(tx, as(host), other()));
    await expect(run((tx) => acceptClient(tx, as(host), id, { plan: 'plus', mayShow: false }, NOW))).rejects.toMatchObject({ code: 'conflict' });
  });
});

describe('the free days', () => {
  it('begin when the page is published, and what is delivered is counted', async () => {
    const host = await member('Host', 'business_host');
    const { id, code } = await published(host);
    expect(await readMyPlan(db(), code, NOW)).toMatchObject({ state: 'free', publishedOn: '2026-12-28', freeUntil: '2027-01-26', link: '/mercadito/algo', done: { image: 0, video: 0, change: 0, feature: 0 }, gives: { image: 4, video: 1, change: 5, feature: 1 } });
    for (const kind of ['image', 'image', 'image', 'video'] as const) await run((tx) => noteWork(tx, as(host), id, kind, NOW));
    await run((tx) => undoWork(tx, as(host), id, 'image'));
    expect((await readMyPlan(db(), code, NOW))!.done).toEqual({ image: 2, video: 1, change: 0, feature: 0 });
    expect(await see(host, id)).toMatchObject({ freeDay: 1, todo: 'work' });
    await run((tx) => noteWork(tx, as(host), id, 'image', NOW)); await run((tx) => noteWork(tx, as(host), id, 'image', NOW));
    expect((await see(host, id)).todo).toBe('none');
  });
  it('cannot begin with a page of somebody else', async () => {
    const host = await member('Host', 'business_host');
    const id = await run((tx) => addClient(tx, as(host), other()));
    await run((tx) => acceptClient(tx, as(host), id, { plan: 'founder', mayShow: false }, NOW));
    await expect(run((tx) => publishClient(tx, as(host), id, 'https://otra.example/x', NOW))).rejects.toMatchObject({ messageKey: 'plans.error.link' });
  });
  it('tell the team once, on the day to ask; and silence is a no', async () => {
    const host = await member('Host', 'business_host');
    const { id, code } = await published(host);
    await db().delete(notifications);
    expect(await businessUpkeep(db(), on('2027-01-20'))).toMatchObject({ told: 0, ended: 0, erased: 0 });
    expect((await businessUpkeep(db(), on('2027-01-21'))).told).toBe(1);
    expect((await businessUpkeep(db(), on('2027-01-21'))).told).toBe(0);
    expect((await see(host, id, on('2027-01-21'))).todo).toBe('ask');
    expect((await queuesFor(db(), host)).find(({ key }) => key === 'business_day')).toBeDefined();
    await run((tx) => markAsked(tx, as(host), id, on('2027-01-21')));
    expect((await see(host, id, on('2027-01-22'))).todo).not.toBe('ask');
    expect((await businessUpkeep(db(), on('2027-01-26'))).ended).toBe(0);
    expect((await businessUpkeep(db(), on('2027-01-27'))).ended).toBe(1);
    expect(await kinds(host)).toEqual(['plans.day', 'plans.ended']);
    expect(await readMyPlan(db(), code, on('2027-01-27'))).toMatchObject({ state: 'ended', endedOn: '2027-01-27', receipts: [] });
    await expect(run((tx) => answerPlan(tx, code, 'yes', on('2027-01-28')))).rejects.toMatchObject({ code: 'conflict' });
  });
  it('are answered from their own page', async () => {
    const host = await member('Host', 'business_host');
    const { id, code } = await published(host);
    await db().delete(notifications);
    await run((tx) => answerPlan(tx, code.toLowerCase(), 'yes', on('2027-01-10')));
    await run((tx) => answerPlan(tx, code, 'yes', on('2027-01-10')));
    expect(await kinds(host)).toEqual(['plans.yes']);
    // Said on day 14: it is collected at the end, and not before.
    expect((await see(host, id, on('2027-01-10'))).todo).toBe('work');
    expect((await see(host, id, on('2027-01-22'))).todo).toBe('collect');
    // Who said yes and has not paid keeps a few days.
    expect((await businessUpkeep(db(), on('2027-01-30'))).ended).toBe(0);
    expect((await businessUpkeep(db(), on('2027-02-06'))).ended).toBe(1);
  });
});

describe('the money', () => {
  it('is a month at the price that was fixed, with a receipt, and it does not go up in a year', async () => {
    const host = await member('Host', 'business_host');
    const { id, code } = await published(host);
    const first = await run((tx) => receivePayment(tx, as(host), id, 'cash', on('2027-01-25')));
    expect(first).toMatchObject({ amountMinor: 49_000, currency: 'NIO', from: '2027-01-27', until: '2027-02-26', receivedOn: '2027-01-25' });
    const second = await run((tx) => receivePayment(tx, as(host), id, 'transfer', on('2027-02-28')));
    expect(second).toMatchObject({ from: '2027-02-27', until: '2027-03-26' });
    expect(second.number).toBeGreaterThan(first.number);
    const mine = (await readMyPlan(db(), code, on('2027-02-28')))!;
    expect(mine).toMatchObject({ state: 'paying', paidUntil: '2027-03-26', priceUntil: '2028-01-26' });
    expect(mine.receipts.map(({ number }) => number)).toEqual([first.number, second.number]);
    expect((await db().select().from(auditEvents).where(eq(auditEvents.action, 'plans.paid')))).toHaveLength(2);
  });
  it('counts what was delivered from the first day of the month that was paid', async () => {
    const host = await member('Host', 'business_host');
    const { id, code } = await published(host);
    await run((tx) => noteWork(tx, as(host), id, 'image', NOW));
    await run((tx) => receivePayment(tx, as(host), id, 'cash', on('2027-01-26')));
    // Paid a day early: what was delivered in the free days is still there on the last of them.
    expect((await readMyPlan(db(), code, on('2027-01-26')))!.done.image).toBe(1);
    expect((await see(host, id, on('2027-01-26'))).done.image).toBe(1);
    expect((await readMyPlan(db(), code, on('2027-01-27')))!.done.image).toBe(0);
    await run((tx) => noteWork(tx, as(host), id, 'image', on('2027-01-28')));
    expect((await readMyPlan(db(), code, on('2027-01-28')))!.done.image).toBe(1);
  });
  it('that was a mistake is voided, and its number is not used again', async () => {
    const host = await member('Host', 'business_host');
    const { id, code } = await published(host);
    const first = await run((tx) => receivePayment(tx, as(host), id, 'cash', on('2027-01-25')));
    await run((tx) => voidPayment(tx, as(host), id, on('2027-01-25')));
    expect(await readMyPlan(db(), code, on('2027-01-25'))).toMatchObject({ state: 'free', paidUntil: null, receipts: [] });
    expect((await run((tx) => receivePayment(tx, as(host), id, 'cash', on('2027-01-25')))).number).toBeGreaterThan(first.number);
    expect(await db().select().from(businessPayments)).toHaveLength(2);
  });
  it('is asked for once when a month ends, and after some days without it the plan stops', async () => {
    const host = await member('Host', 'business_host');
    const { id } = await published(host);
    await run((tx) => receivePayment(tx, as(host), id, 'cash', on('2027-01-26')));
    await db().delete(notifications);
    await businessUpkeep(db(), on('2027-02-26'));
    expect(await kinds(host)).toEqual([]);
    await businessUpkeep(db(), on('2027-02-27')); await businessUpkeep(db(), on('2027-02-28'));
    expect(await kinds(host)).toEqual(['plans.late']);
    expect((await see(host, id, on('2027-02-27'))).todo).toBe('collect');
    expect((await businessUpkeep(db(), on('2027-03-08'))).ended).toBe(0);
    expect((await businessUpkeep(db(), on('2027-03-09'))).ended).toBe(1);
  });
  it('of who cancels is for the team to give back, and the plan ends with its month', async () => {
    const host = await member('Host', 'business_host');
    const { id, code } = await published(host);
    await run((tx) => receivePayment(tx, as(host), id, 'cash', on('2027-01-26')));
    await db().delete(notifications);
    await run((tx) => answerPlan(tx, code, 'no', on('2027-02-01')));
    expect(await kinds(host)).toEqual(['plans.cancels']);
    expect((await see(host, id, on('2027-02-01'))).todo).toBe('settle');
    // Nobody goes to collect from who already left.
    expect((await businessUpkeep(db(), on('2027-02-27'))).ended).toBe(1);
    expect(await kinds(host)).toEqual(['plans.cancels', 'plans.ended']);
  });
  it('after the promotion begins with the first month', async () => {
    const host = await member('Host', 'business_host');
    const { id, code } = await published(host, on('2027-02-10'), 'normal');
    expect(await readMyPlan(db(), code, on('2027-02-10'))).toMatchObject({ state: 'paying', freeUntil: null, priceMinor: 79_000 });
    expect((await see(host, id, on('2027-02-10'))).todo).toBe('collect');
    expect(await run((tx) => receivePayment(tx, as(host), id, 'cash', on('2027-02-10')))).toMatchObject({ amountMinor: 79_000, from: '2027-02-10', until: '2027-03-09' });
  });
});

describe('what is erased', () => {
  it('of who never began is everything, and of who paid what is not an account', async () => {
    const host = await member('Host', 'business_host');
    await run((tx) => askForPlan(tx, other(), null));
    await db().update(businessClients).set({ createdAt: NOW });
    const unpaid = await published(host);
    const paid = await published(host);
    await run((tx) => receivePayment(tx, as(host), paid.id, 'cash', on('2027-01-26')));
    await run((tx) => endClient(tx, as(host), unpaid.id, on('2027-01-26'))); await run((tx) => endClient(tx, as(host), paid.id, on('2027-01-26')));
    await businessUpkeep(db(), on('2027-02-25'));
    expect(await db().select().from(businessClients)).toHaveLength(3);
    await businessUpkeep(db(), on('2027-02-27'));
    expect(await db().select().from(businessClients)).toHaveLength(2);
    await businessUpkeep(db(), on('2027-04-28'));
    expect(await row(unpaid.id)).toBeUndefined();
    expect(await row(paid.id)).toMatchObject({ personSealed: null, phoneSealed: null, phoneMark: null, noteSealed: null });
    expect(await db().select().from(businessPayments)).toHaveLength(1);
    expect((await see(host, paid.id, on('2027-04-28'))).phone).toBe('');
  });
  it('goes with the account of who asked from it', async () => {
    const [host, ana] = [await member('Host', 'business_host'), await member('Ana')];
    const { code } = await run((tx) => askForPlan(tx, MIRNA, ana));
    expect(await planOf(db(), ana)).toEqual({ code });
    expect(await planOf(db(), host)).toBeNull();
    const id = (await clientsOf(db(), as(host), NOW)).rows[0]!.id;
    await run((tx) => acceptClient(tx, as(host), id, { plan: 'founder', mayShow: false }, NOW));
    await db().delete(notifications);
    await deleteOwnAccount(db(), { userId: ana });
    expect(await kinds(host)).toEqual(['plans.cancels']);
    expect(await row(id)).toMatchObject({ ownerUserId: null, personSealed: null, phoneSealed: null, state: 'ended' });
  });
});

describe('Roxi', () => {
  it('says the free way first, and then the price of today', async () => {
    const who = (now: Date) => ({ locale: 'es' as const, place: 'web' as const, now, timeZone: 'America/Managua' });
    const now = await reply(db(), { do: 'plans', country: 'NI' }, who(NOW));
    expect(now.lines.join(' ')).toMatch(/gratis.*30 días gratis.*C\$\s?490/);
    expect(now.links[0]!.href).toBe('/planes');
    const after = await reply(db(), { do: 'plans', country: 'HN' }, who(on('2027-02-02')));
    expect(after.lines.join(' ')).toMatch(/C\$\s?790.*Nicaragua/);
    expect(after.lines.join(' ')).not.toContain('490');
  });
});
