import 'server-only';
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lt, lte, or } from 'drizzle-orm';
import { NEAR_RULES as R } from '@/config/business-rules';
import { serverEnv } from '@/config/env';
import type { Database, Executor } from '@/server/db/client';
import { nearJourneys, nearLinks, nearPeople, notifications, sunriseWatchers, users } from '@/server/db/schema';
import { recordAudit } from '@/server/domains/audit/service';
import { notify } from '@/server/domains/notifications/service';
import { memberClock } from '@/server/domains/roxi/world';
import { areBlocked } from '@/server/domains/safety/blocks';
import { DomainError } from '@/server/errors';
import { NEAR_NEWS, sayEnded } from './close';
import { sayHour } from './hour';
import { generateReadableCode, signalHash } from '@/server/security/crypto';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { siteUrl } from '@/server/seo';

/**
 * "Avísame cuando llegues" (docs/NEAR.md): somebody says where they are going and at what time they arrive. At that time
 * Yavaya asks them; if half an hour later they have said nothing, their people are told, and they call.
 *
 * What it must never become:
 *
 * - **A way to follow somebody.** It never asks where they are. Whoever travels begins it, says as much as they want, sees
 *   who is told and takes anybody away. Nobody can ask Yavaya for the journey of another.
 * - **A diary.** A journey and its news are erased the day after it ends.
 * - **A false calm.** It is not an emergency service, and every page of it says so: a telephone without signal cannot answer.
 */
const [CODE, PLACE, SUBJECT] = ['near.code', 'near.place', 'near_person'];
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** Anything that is not a letter or a digit: what people put in the middle. Matches the "-" of "K7MT-R4QX". Tester: https://regex101.com/?regex=%5B%5EA-Z0-9%5D%2B&flags=g */
const BETWEEN = /[^A-Z0-9]+/g;

const keys = () => { const env = serverEnv(); return [usableKey(env.ROXI_KEY), usableKey(env.ROXI_KEY_PREVIOUS)] as const; };
export const nearAvailable = (): boolean => keys()[0] !== null;
const sealed = (purpose: string, text: string): string => { const [key] = keys(); if (!key) throw new DomainError('integration_unconfigured', 'near.error.unavailable'); return seal(key, purpose, text); };
const opened = (purpose: string, text: string): string => { try { return unsealAny([...keys()], purpose, text); } catch { return ''; } };
const clean = (code: string): string => code.toUpperCase().replace(BETWEEN, '').slice(0, 20);
const hashOf = (code: string): string => signalHash(CODE, clean(code));

// Their link ----------------------------------------------------------------------
/** The link that they give to their people. One for each member, always the same until they change it. */
export async function myLink(tx: Executor, userId: string): Promise<string> {
  const read = async () => (await tx.select({ code: nearLinks.codeSealed }).from(nearLinks).where(eq(nearLinks.userId, userId)).limit(1))[0];
  let row = await read();
  if (!row) {
    const code = generateReadableCode(R.codeLength);
    await tx.insert(nearLinks).values({ userId, codeHash: hashOf(code), codeSealed: sealed(CODE, code) }).onConflictDoNothing();
    row = await read();
  }
  const code = opened(CODE, row!.code);
  return code ? `${siteUrl()}/llego/${code}` : changeLink(tx, userId);
}
/** The one before stops opening anything. Whoever is already among their people stays. */
export async function changeLink(tx: Executor, userId: string): Promise<string> {
  const code = generateReadableCode(R.codeLength);
  const link = { codeHash: hashOf(code), codeSealed: sealed(CODE, code) };
  await tx.insert(nearLinks).values({ userId, ...link }).onConflictDoUpdate({ target: nearLinks.userId, set: link });
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'near.link_changed', subjectType: 'user', subjectId: userId, metadata: {} });
  return `${siteUrl()}/llego/${code}`;
}

// Their people ----------------------------------------------------------------------
type Person = { userId: string; name: string; /** The pair, to end it. Without one, they come from "Buenos días". */ id: string | null };
/** Who is told about somebody: those that came in by their link, and those that already look after their mornings. */
export async function peopleOf(executor: Executor, userId: string): Promise<Person[]> {
  const [here, mornings] = await Promise.all([
    executor.select({ id: nearPeople.id, userId: users.id, name: users.displayName }).from(nearPeople).innerJoin(users, eq(users.id, nearPeople.personUserId)).where(eq(nearPeople.ownerUserId, userId)).orderBy(asc(nearPeople.createdAt)),
    executor.select({ userId: users.id, name: users.displayName }).from(sunriseWatchers).innerJoin(users, eq(users.id, sunriseWatchers.watcherUserId)).where(eq(sunriseWatchers.ownerUserId, userId)).orderBy(asc(sunriseWatchers.createdAt)),
  ]);
  return [...here, ...mornings.filter((one) => !here.some((other) => other.userId === one.userId)).map((one) => ({ ...one, id: null }))];
}

type Journey = typeof nearJourneys.$inferSelect;
export type JourneyView = { place: string; state: 'going' | 'late' | 'arrived'; dueAt: Date; startedAt: Date; closedAt: Date | null };
const viewOf = (row: Journey): JourneyView => ({ place: opened(PLACE, row.placeSealed), state: row.state as JourneyView['state'], dueAt: row.dueAt, startedAt: row.createdAt, closedAt: row.closedAt });
/** The journey that they are on, or the one that just ended well. */
async function lastJourney(executor: Executor, userId: string, now: Date): Promise<Journey | null> {
  const [row] = await executor.select().from(nearJourneys).where(and(eq(nearJourneys.userId, userId), inArray(nearJourneys.state, ['going', 'late', 'arrived']))).orderBy(desc(nearJourneys.createdAt)).limit(1);
  return row && (!row.closedAt || now.getTime() - row.closedAt.getTime() < R.keepHours * HOUR) ? row : null;
}
export type StateView = { name: string; journey: JourneyView | null; okAt: Date | null; /** They were asked after an earthquake, and have not answered. */ asked: Date | null };
const recent = (at: Date | null | undefined, now: Date): Date | null => (at && now.getTime() - at.getTime() < R.keepHours * HOUR ? at : null);
async function stateOf(executor: Executor, person: { userId: string; name: string }, now: Date): Promise<StateView> {
  const [journey, [link]] = await Promise.all([lastJourney(executor, person.userId, now), executor.select({ okAt: nearLinks.okAt, askedAt: nearLinks.askedAt }).from(nearLinks).where(eq(nearLinks.userId, person.userId)).limit(1)]);
  const [okAt, asked] = [recent(link?.okAt, now), recent(link?.askedAt, now)];
  return { name: person.name, journey: journey ? viewOf(journey) : null, okAt, asked: asked && (!okAt || okAt < asked) ? asked : null };
}

export type MyNear = StateView & { people: Person[]; following: Array<StateView & { id: string }> };
export async function myNear(executor: Executor, userId: string, now = new Date()): Promise<MyNear> {
  const [[me], people, following] = await Promise.all([
    executor.select({ name: users.displayName }).from(users).where(eq(users.id, userId)).limit(1),
    peopleOf(executor, userId),
    executor.select({ id: nearPeople.id, userId: users.id, name: users.displayName }).from(nearPeople).innerJoin(users, eq(users.id, nearPeople.ownerUserId)).where(eq(nearPeople.personUserId, userId)).orderBy(asc(nearPeople.createdAt)),
  ]);
  return { ...(await stateOf(executor, { userId, name: me?.name ?? '' }, now)), people, following: await Promise.all(following.map(async (one) => ({ id: one.id, ...(await stateOf(executor, one, now)) }))) };
}

/** What the link shows to whoever has it, with or without an account. */
export async function readLink(executor: Executor, code: string, viewer: string | null, network: string, now = new Date()): Promise<(StateView & { own: boolean; mine: boolean }) | null> {
  if (clean(code).length !== R.codeLength || !(await consumeRateLimit(executor, RATE_LIMITS.nearCode, viewer ? `user:${viewer}` : network)).allowed) return null;
  const [owner] = await executor.select({ userId: users.id, name: users.displayName }).from(nearLinks).innerJoin(users, eq(users.id, nearLinks.userId)).where(eq(nearLinks.codeHash, hashOf(code))).limit(1);
  if (!owner || (viewer && await areBlocked(executor, owner.userId, viewer))) return null;
  const mine = viewer ? (await peopleOf(executor, owner.userId)).some(({ userId }) => userId === viewer) : false;
  return { ...(await stateOf(executor, owner, now)), own: owner.userId === viewer, mine };
}

/** "Avísame en mi teléfono", pressed on somebody's link. That one is told who came in. */
export async function joinPeople(tx: Executor, userId: string, code: string, now = new Date()): Promise<{ name: string }> {
  if (!(await consumeRateLimit(tx, RATE_LIMITS.nearCode, `user:${userId}`)).allowed) throw new DomainError('rate_limited', 'near.error.many');
  const [owner] = await tx.select({ id: users.id, name: users.displayName }).from(nearLinks).innerJoin(users, eq(users.id, nearLinks.userId)).where(eq(nearLinks.codeHash, hashOf(code))).limit(1);
  if (!owner || owner.id === userId || (await areBlocked(tx, owner.id, userId))) throw new DomainError('not_found', 'near.error.link');
  const [many] = await tx.select({ n: count() }).from(nearPeople).where(eq(nearPeople.ownerUserId, owner.id));
  if (Number(many!.n) >= R.maxPeople) throw new DomainError('conflict', 'near.error.full');
  const [pair] = await tx.insert(nearPeople).values({ ownerUserId: owner.id, personUserId: userId }).onConflictDoNothing().returning({ id: nearPeople.id });
  if (pair) {
    const [me] = await tx.select({ name: users.displayName }).from(users).where(eq(users.id, userId)).limit(1);
    await notify(tx, [{ ...NEAR_NEWS, userId: owner.id, type: 'near.joined', titleKey: 'near.notify.joined', bodyKey: 'near.notify.joined_body', params: { name: me!.name }, dedupeKey: `near-joined:${pair.id}:${now.getTime()}` }]);
    await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'near.joined', subjectType: SUBJECT, subjectId: pair.id, metadata: {} });
  }
  return { name: owner.name };
}
/** Either of the two ends it. Whoever was told is told that they no longer are: from then on, silence means nothing. */
export async function leavePeople(tx: Executor, userId: string, pairId: string): Promise<void> {
  const [pair] = await tx.delete(nearPeople).where(and(eq(nearPeople.id, pairId), or(eq(nearPeople.ownerUserId, userId), eq(nearPeople.personUserId, userId)))).returning();
  if (!pair) throw new DomainError('not_found', 'near.error.link');
  await sayEnded(tx, [pair]);
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'near.left', subjectType: SUBJECT, subjectId: pairId, metadata: {} });
}
// Telling them ----------------------------------------------------------------------
type Told = 'started' | 'moved' | 'arrived' | 'late' | 'ok';
/** Each one hears the hour of where they live: a son in Houston does not have to work out the hour of Estelí. */
async function tell(tx: Executor, userId: string, about: Told, { place = '', at, once }: { place?: string; at: Date; once: string }, now: Date): Promise<number> {
  const [[me], people] = await Promise.all([tx.select({ name: users.displayName }).from(users).where(eq(users.id, userId)).limit(1), peopleOf(tx, userId)]);
  return notify(tx, await Promise.all(people.map(async (person) => ({
    ...NEAR_NEWS, userId: person.userId, type: `near.${about}`, titleKey: `near.notify.${about}`, bodyKey: `near.notify.${about}_body`, params: { name: me!.name, place, hour: sayHour(at, (await memberClock(tx, person.userId, now)).timeZone) }, dedupeKey: `near-${about}:${once}`,
  }))));
}

// The journey -------------------------------------------------------------------------
async function open(tx: Executor, userId: string): Promise<Journey | null> {
  return (await tx.select().from(nearJourneys).where(and(eq(nearJourneys.userId, userId), isNull(nearJourneys.closedAt))).limit(1).for('update'))[0] ?? null;
}
export type Begun = { journey: JourneyView; people: Person[]; link: string };
/** They leave. The same "sí" sent twice by a bad connection is one journey; a new one ends the one before. */
export async function beginJourney(tx: Executor, userId: string, params: { place: string; dueAt: Date }, now = new Date()): Promise<Begun> {
  const place = params.place.replace(/\s+/g, ' ').trim().slice(0, R.placeMaxLength);
  const wait = params.dueAt.getTime() - now.getTime();
  if (!place) throw new DomainError('validation_failed', 'near.error.place');
  if (!(wait >= R.shortestMinutes * MINUTE && wait <= R.longestHours * HOUR)) throw new DomainError('validation_failed', 'near.error.hour');
  const [before, people, link] = [await open(tx, userId), await peopleOf(tx, userId), await myLink(tx, userId)];
  const same = before && opened(PLACE, before.placeSealed) === place && Math.abs(before.dueAt.getTime() - params.dueAt.getTime()) < R.shortestMinutes * MINUTE;
  if (same) return { journey: viewOf(before), people, link };
  if (!(await consumeRateLimit(tx, RATE_LIMITS.nearStart, `user:${userId}`)).allowed) throw new DomainError('rate_limited', 'near.error.many');
  if (before) await tx.update(nearJourneys).set({ state: 'stopped', closedAt: now }).where(eq(nearJourneys.id, before.id));
  const [row] = await tx.insert(nearJourneys).values({ userId, placeSealed: sealed(PLACE, place), dueAt: params.dueAt, createdAt: now }).returning();
  await tell(tx, userId, 'started', { place, at: params.dueAt, once: row!.id }, now);
  return { journey: viewOf(row!), people, link };
}
/** "Ya llegué." Said twice it is said once. Null: they were on no journey. */
export async function arrive(tx: Executor, userId: string, now = new Date()): Promise<{ place: string; told: number } | null> {
  const row = await open(tx, userId);
  if (!row) return null;
  await tx.update(nearJourneys).set({ state: 'arrived', closedAt: now }).where(eq(nearJourneys.id, row.id));
  await quiet(tx, userId, row.id);
  const place = opened(PLACE, row.placeSealed);
  return { place, told: await tell(tx, userId, 'arrived', { place, at: now, once: row.id }, now) };
}
/** "30 minutos más." Whoever was already told that they had not arrived is told that they answered. */
export async function moreTime(tx: Executor, userId: string, now = new Date()): Promise<Date | null> {
  const row = await open(tx, userId);
  if (!row) return null;
  const dueAt = new Date(Math.max(now.getTime(), row.dueAt.getTime()) + R.moreMinutes * MINUTE);
  if (dueAt.getTime() - row.createdAt.getTime() > R.longestHours * HOUR) throw new DomainError('validation_failed', 'near.error.hour');
  await tx.update(nearJourneys).set({ state: 'going', dueAt, askedAt: null, toldAt: null }).where(eq(nearJourneys.id, row.id));
  await quiet(tx, userId, row.id);
  if (row.toldAt) await tell(tx, userId, 'moved', { place: opened(PLACE, row.placeSealed), at: dueAt, once: `${row.id}:${dueAt.getTime()}` }, now);
  return dueAt;
}
export async function stopJourney(tx: Executor, userId: string, now = new Date()): Promise<boolean> {
  const row = await open(tx, userId);
  if (!row) return false;
  await tx.update(nearJourneys).set({ state: 'stopped', closedAt: now }).where(eq(nearJourneys.id, row.id));
  await quiet(tx, userId, row.id);
  // If they were worried, they are told that the person answered.
  if (row.toldAt) await tell(tx, userId, 'ok', { at: now, once: `${row.id}:stopped` }, now);
  return true;
}
/** The question on their own telephone was answered: it does not ring any more. */
const quiet = (tx: Executor, userId: string, id: string) => tx.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, userId), eq(notifications.type, 'near.ask'), eq(notifications.dedupeKey, `near-ask:${id}`), isNull(notifications.readAt)));

/** "Estoy bien." After an earthquake, or because they want to say it. */
export async function sayWell(tx: Executor, userId: string, now = new Date()): Promise<{ told: number }> {
  await myLink(tx, userId);
  const [link] = await tx.select({ okAt: nearLinks.okAt }).from(nearLinks).where(eq(nearLinks.userId, userId)).limit(1).for('update');
  await tx.update(nearLinks).set({ okAt: now }).where(eq(nearLinks.userId, userId));
  await tx.update(notifications).set({ readAt: now }).where(and(eq(notifications.userId, userId), eq(notifications.type, 'near.shaken'), isNull(notifications.readAt)));
  // Pressed twice in a minute, it is said once.
  if (link?.okAt && now.getTime() - link.okAt.getTime() < MINUTE) return { told: 0 };
  return { told: await tell(tx, userId, 'ok', { at: now, once: `${userId}:${now.getTime()}` }, now) };
}

/** What was pressed on the notice itself, with the page closed. */
export async function answerNear(database: Database, userId: string, what: 'arrived' | 'more' | 'well'): Promise<boolean> {
  return database.transaction(async (tx) => (what === 'well' ? Boolean(await sayWell(tx, userId)) : what === 'arrived' ? Boolean(await arrive(tx, userId)) : Boolean(await moreTime(tx, userId))));
}

// By the clock -----------------------------------------------------------------------
/** Asks whoever should have arrived, tells the people of whoever did not answer, and forgets what ended yesterday. */
export async function nearUpkeep(database: Database, now = new Date()): Promise<{ asked: number; told: number }> {
  let [asked, told] = [0, 0];
  const due = await database.select({ id: nearJourneys.id }).from(nearJourneys).where(and(isNull(nearJourneys.closedAt), isNull(nearJourneys.toldAt), lte(nearJourneys.dueAt, now), or(isNull(nearJourneys.askedAt), lte(nearJourneys.dueAt, new Date(now.getTime() - R.graceMinutes * MINUTE))))).orderBy(asc(nearJourneys.dueAt)).limit(R.batch);
  for (const { id } of due) {
    try {
      await database.transaction(async (tx) => {
        const [row] = await tx.select().from(nearJourneys).where(and(eq(nearJourneys.id, id), isNull(nearJourneys.closedAt), isNull(nearJourneys.toldAt))).limit(1).for('update', { skipLocked: true });
        if (!row) return;
        const place = opened(PLACE, row.placeSealed);
        if (!row.askedAt) {
          // Asked late, because the server was down, they still have the whole half hour to answer.
          await tx.update(nearJourneys).set({ askedAt: now, dueAt: now.getTime() - row.dueAt.getTime() > R.graceMinutes * MINUTE ? now : row.dueAt }).where(eq(nearJourneys.id, id));
          asked += await notify(tx, [{ ...NEAR_NEWS, userId: row.userId, type: 'near.ask', titleKey: 'near.notify.ask', bodyKey: 'near.notify.ask_body', params: { place, minutes: R.graceMinutes }, dedupeKey: `near-ask:${id}` }]);
          return;
        }
        await tx.update(nearJourneys).set({ state: 'late', toldAt: now }).where(eq(nearJourneys.id, id));
        told += await tell(tx, row.userId, 'late', { place, at: row.dueAt, once: `${id}:${row.dueAt.getTime()}` }, now);
      });
    } catch (error) {
      // One that cannot be told must not silence all the others.
      console.error('journey not told:', error instanceof Error ? error.message : error);
    }
  }
  const old = new Date(now.getTime() - R.keepHours * HOUR);
  await database.delete(nearJourneys).where(and(isNotNull(nearJourneys.closedAt), lt(nearJourneys.closedAt, old)));
  await database.delete(notifications).where(and(eq(notifications.category, NEAR_NEWS.category), lt(notifications.createdAt, new Date(old.getTime() - R.longestHours * HOUR))));
  // A journey that nobody ever answered ends by itself: what it could say, it said.
  await database.update(nearJourneys).set({ state: 'stopped', closedAt: now }).where(and(isNull(nearJourneys.closedAt), lt(nearJourneys.dueAt, new Date(now.getTime() - R.longestHours * HOUR))));
  return { asked, told };
}
