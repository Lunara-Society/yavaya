import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { companyRequests, notifications, userRoles, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import {
  arrive,
  cancel,
  chooseCompanion,
  countCodeGuess,
  createRequest,
  finish,
  followRequest,
  myCompany,
  offerCompany,
  openRequests,
  ownCompanion,
  saveCompanion,
  sendUpdate,
  setCompanionActive,
  thank,
  waitingCount,
} from '@/server/domains/company/service';
import { memberByYayId, setBlocked } from '@/server/domains/safety/blocks';
import { appQueue, report, resolveAppTicket } from '@/server/domains/safety/reports';
import { COMPANION_PLEDGES, REQUEST_PLEDGES } from '@/config/company';
import { resetTransactionalData } from '../helpers/database';

/**
 * "No vas solo" (docs/COMPANY.md), from asking to saying thank you, and each
 * of the things that protect the two people: what the list hides, who may
 * read it, the code, the private visits, blocks, and the family's link.
 */

const context = { networkHash: null, addressHash: 'company-test', deviceFingerprint: null, userAgent: 'vitest' };
const HOUR = 60 * 60 * 1000;
const MANAGUA = 'ca.ni.mn.managua';

async function member(name: string) {
  const { userId } = await register(
    db(),
    { email: `company-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true },
    context,
  );
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  return userId;
}

const asking = (over: object = {}) => ({
  forWhom: 'me',
  kind: 'appointment',
  needs: ['company', 'talk_to_doctor'],
  prefers: 'any',
  placeCode: MANAGUA,
  startsAt: new Date(Date.now() + 24 * HOUR).toISOString(),
  hours: 3,
  canPay: false,
  place: 'Hospital Manolo Morales, puerta de consulta externa',
  name: 'Doña Carmen',
  note: 'Oigo poco del lado izquierdo',
  phone: '8888 7777',
  pledges: [...REQUEST_PLEDGES],
  ...over,
});

const keeping = (over: object = {}) => ({
  kinds: ['appointment', 'surgery', 'talk'],
  skills: ['listening'],
  gender: 'woman',
  pay: 'free',
  about: 'Vivo cerca y tengo las mañanas libres',
  placeCode: 'ca.ni',
  phone: '+505 8111 2222',
  pledges: [...COMPANION_PLEDGES],
  ...over,
});

const ask = (userId: string, over?: object) => db().transaction((tx) => createRequest(tx, userId, asking(over)));
const keep = (userId: string, over?: object) => db().transaction((tx) => saveCompanion(tx, userId, keeping(over)));
const alertsOf = async (userId: string) => (await db().select({ type: notifications.type }).from(notifications).where(eq(notifications.userId, userId))).map((row) => row.type);

/** Asked, offered and chosen: the state most of these tests start from. */
async function matched(over?: object) {
  const [carmen, lucia] = [await member('Carmen'), await member('Lucía')];
  await keep(lucia);
  const id = await ask(carmen, over);
  await db().transaction((tx) => offerCompany(tx, lucia, id));
  await db().transaction((tx) => chooseCompanion(tx, carmen, { requestId: id, companionId: lucia }));
  return { carmen, lucia, id };
}

beforeEach(async () => {
  await resetTransactionalData();
});

afterAll(async () => {
  await closeDb();
});

describe('no vas solo', () => {
  it('goes from asking to saying thank you', async () => {
    const { carmen, lucia, id } = await matched();
    const [asked] = await myCompany(db(), carmen);
    expect(asked).toMatchObject({ role: 'asked', status: 'matched', companion: { name: 'Lucía', phone: '50581112222', times: 0 } });
    expect(asked!.code).toMatch(/^\d{4}$/);
    const [going] = await myCompany(db(), lucia);
    expect(going).toMatchObject({ role: 'companion', code: null, follow: null, person: { name: 'Doña Carmen', phone: '50588887777', note: 'Oigo poco del lado izquierdo' } });

    await db().transaction((tx) => arrive(tx, lucia, { requestId: id, code: asked!.code }));
    await db().transaction((tx) => sendUpdate(tx, lucia, { requestId: id, update: 'inside' }));
    const family = await followRequest(db(), asked!.follow!);
    expect(family).toMatchObject({ status: 'here', companion: { name: 'Lucía' }, update: { key: 'inside' } });

    await db().transaction((tx) => finish(tx, carmen, id));
    await db().transaction((tx) => thank(tx, carmen, id));
    await db().transaction((tx) => thank(tx, carmen, id));
    expect(await ownCompanion(db(), lucia)).toMatchObject({ times: 1, thanks: 1 });
    expect(await alertsOf(lucia)).toEqual(expect.arrayContaining(['company.request', 'company.chosen', 'company.done', 'company.thanks']));
    expect(await alertsOf(carmen)).toEqual(expect.arrayContaining(['company.offer', 'company.here']));
  });

  it('never shows the hospital, the name, the phone or the note before somebody is chosen', async () => {
    const [carmen, lucia] = [await member('Carmen'), await member('Lucía')];
    await keep(lucia);
    const id = await ask(carmen);
    const listed = JSON.stringify(await openRequests(db(), lucia));
    ['Manolo', 'Carmen', '7777', 'izquierdo', carmen].forEach((secret) => expect(listed).not.toContain(secret));
    const [row] = await db().select().from(companyRequests).where(eq(companyRequests.id, id));
    ['Manolo', 'Carmen', '7777', 'izquierdo'].forEach((secret) => expect(JSON.stringify(row)).not.toContain(secret));
  });

  it('tells the family how it is going and never why, where or who', async () => {
    const { carmen } = await matched({ kind: 'appointment' });
    const [asked] = await myCompany(db(), carmen);
    const family = JSON.stringify(await followRequest(db(), asked!.follow!));
    ['Manolo', 'Doña Carmen', '7777', '2222', 'izquierdo'].forEach((secret) => expect(family).not.toContain(secret));
    expect(await followRequest(db(), 'not-the-link-at-all-000000')).toBeNull();
  });

  it('shows the list only to people who signed up to keep company', async () => {
    const [carmen, curious] = [await member('Carmen'), await member('Curioso')];
    await ask(carmen);
    await expect(openRequests(db(), curious)).rejects.toMatchObject({ messageKey: 'company.error.not_companion' });
    await keep(curious);
    expect(await openRequests(db(), curious)).toHaveLength(1);
    await db().transaction((tx) => setCompanionActive(tx, curious, false));
    await expect(openRequests(db(), curious)).rejects.toMatchObject({ messageKey: 'company.error.not_companion' });
    expect(await waitingCount(db())).toBe(1);
  });

  it('asks every promise of both sides, and keeps phones out of public text', async () => {
    const someone = await member('Alguien');
    await expect(ask(someone, { pledges: ['adult'] })).rejects.toMatchObject({ messageKey: 'company.error.pledge' });
    await expect(keep(someone, { pledges: ['adult', 'respect'] })).rejects.toMatchObject({ messageKey: 'company.error.pledge' });
    await expect(keep(someone, { about: 'Escribime al 8888-7777' })).rejects.toMatchObject({ messageKey: 'company.error.phone_in_text' });
    await expect(ask(someone, { startsAt: new Date(Date.now() - 5 * HOUR).toISOString() })).rejects.toMatchObject({ messageKey: 'company.error.when' });
  });

  it('believes only the right code, and counts every guess', async () => {
    const { carmen, lucia, id } = await matched();
    const [asked] = await myCompany(db(), carmen);
    const wrong = asked!.code === '0000' ? '1111' : '0000';
    await expect(db().transaction((tx) => arrive(tx, lucia, { requestId: id, code: wrong }))).rejects.toMatchObject({ messageKey: 'company.error.code' });
    // Nobody else can use the code, not even the person it belongs to.
    await expect(db().transaction((tx) => arrive(tx, carmen, { requestId: id, code: asked!.code }))).rejects.toMatchObject({ code: 'not_found' });
    for (let guess = 0; guess < 5; guess += 1) await countCodeGuess(db(), id);
    await expect(countCodeGuess(db(), id)).rejects.toMatchObject({ messageKey: 'company.error.code_wait' });
  });

  it('opens visits at home only to someone who already kept company in public', async () => {
    const [carmen, lucia] = [await member('Carmen'), await member('Lucía')];
    await keep(lucia, { kinds: ['appointment', 'home_visit'] });
    const visit = await ask(carmen, { kind: 'home_visit' });
    expect((await openRequests(db(), lucia))[0]).toMatchObject({ kind: 'home_visit', allowed: false });
    await expect(db().transaction((tx) => offerCompany(tx, lucia, visit))).rejects.toMatchObject({ messageKey: 'company.error.private_first' });

    const first = await ask(carmen);
    await db().transaction((tx) => offerCompany(tx, lucia, first));
    await db().transaction((tx) => chooseCompanion(tx, carmen, { requestId: first, companionId: lucia }));
    const code = (await myCompany(db(), carmen)).find((item) => item.id === first)!.code;
    await db().transaction((tx) => arrive(tx, lucia, { requestId: first, code }));
    await db().transaction((tx) => finish(tx, lucia, first));
    await db().transaction((tx) => offerCompany(tx, lucia, visit));
  });

  it('respects whom the person feels at ease with', async () => {
    const [carmen, hombre] = [await member('Carmen'), await member('Pedro')];
    await keep(hombre, { gender: 'man' });
    await ask(carmen, { prefers: 'woman' });
    expect(await openRequests(db(), hombre)).toEqual([]);
    expect(await alertsOf(hombre)).toEqual([]);
  });

  it('looks again, with a new code, when the companion cannot go', async () => {
    const { carmen, lucia, id } = await matched();
    const [before] = await myCompany(db(), carmen);
    await db().transaction((tx) => cancel(tx, lucia, id));
    const [after] = await myCompany(db(), carmen);
    expect(after).toMatchObject({ status: 'open', companion: null, offers: [], code: null });
    expect(await alertsOf(carmen)).toContain('company.reopened');
    const pedro = await member('Pedro');
    await keep(pedro, { gender: null });
    await db().transaction((tx) => offerCompany(tx, pedro, id));
    await db().transaction((tx) => chooseCompanion(tx, carmen, { requestId: id, companionId: pedro }));
    const [again] = await myCompany(db(), carmen);
    expect(again!.companion!.name).toBe('Pedro');
    expect(again!.code).not.toBeNull();
    expect(before!.code).not.toBeNull();
    expect((await myCompany(db(), lucia)).length).toBe(0);
  });

  it('keeps two people apart once one blocks the other', async () => {
    const { carmen, lucia, id } = await matched();
    await db().transaction((tx) => setBlocked(tx, { userId: carmen, otherUserId: lucia, on: true }));
    const [asked] = await myCompany(db(), carmen);
    expect(asked).toMatchObject({ status: 'open', companion: null, offers: [] });
    expect(await openRequests(db(), lucia)).toEqual([]);
    await expect(db().transaction((tx) => offerCompany(tx, lucia, id))).rejects.toMatchObject({ code: 'not_found' });
  });

  it('lets a moderator take a reported companion off the list for good', async () => {
    const { carmen, lucia, id } = await matched();
    const stranger = await member('Nadie');
    await expect(db().transaction((tx) => report(tx, stranger, { kind: 'companion', id, reason: 'danger', note: '' }))).rejects.toMatchObject({ code: 'not_found' });
    const sent = await db().transaction((tx) => report(tx, carmen, { kind: 'companion', id, reason: 'danger', note: 'Me pidió dinero' }));
    expect(sent.duplicate).toBe(false);
    expect((await db().transaction((tx) => report(tx, carmen, { kind: 'companion', id, reason: 'scam', note: '' }))).duplicate).toBe(true);

    const mod = await member('Moderadora');
    await db().insert(userRoles).values({ userId: mod, roleKey: 'moderator' });
    const actor = { userId: mod, status: 'active' as const };
    const [item] = await appQueue(db(), actor);
    expect(item).toMatchObject({ subject: 'companion', priority: 'high', member: { name: 'Lucía' }, reports: [{ description: '[PELIGRO] Me pidió dinero' }] });
    await expect(appQueue(db(), { userId: carmen, status: 'active' })).rejects.toMatchObject({ code: 'forbidden' });
    await db().transaction((tx) => resolveAppTicket(tx, { actor, ticketId: item!.ticketId, decision: 'act', note: null }));
    expect((await myCompany(db(), carmen))[0]).toMatchObject({ status: 'open', companion: null });
    await expect(keep(lucia)).rejects.toMatchObject({ messageKey: 'company.error.restricted' });
    await expect(db().transaction((tx) => setCompanionActive(tx, lucia, true))).rejects.toMatchObject({ code: 'not_found' });
  });

  it('finds a member by their YAY ID however it is written', async () => {
    const carmen = await member('Carmen');
    const [row] = await db().select({ yayId: users.yayId }).from(users).where(eq(users.id, carmen));
    const dashed = `${row!.yayId.slice(0, 4)}-${row!.yayId.slice(4)}`;
    expect((await memberByYayId(db(), dashed))?.id).toBe(carmen);
    expect(await memberByYayId(db(), 'nada')).toBeNull();
  });
});
