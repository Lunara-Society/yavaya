import 'server-only';
import { and, asc, count, eq, gt, inArray, isNotNull, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import type { Database, Executor } from '@/server/db/client';
import { notifications, sunriseInvites, sunriseWatchers, sunrises, users } from '@/server/db/schema';
import { SUNRISE_RULES as R } from '@/config/business-rules';
import { createTranslator, type MessageKey } from '@/i18n';
import type { Locale } from '@/i18n/config';
import { DomainError, errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { realDelivery, type DigestDelivery } from '@/server/domains/notifications/digest';
import { notify } from '@/server/domains/notifications/service';
import { areBlocked } from '@/server/domains/safety/blocks';
import { generateReadableCode, signalHash } from '@/server/security/crypto';
import { RATE_LIMITS, consumeRateLimit } from '@/server/security/rate-limit';
import { siteUrl } from '@/server/seo';
import { SUNRISE_NEWS, mailMark } from './close';
import { addDays, hourOf, isTimeZone, nextDue, stateOf, sunDay, type SunState } from './day';

/**
 * "Buenos días" (docs/SUNRISE.md): whoever lives alone raises the sun each
 * morning in the app, and the people they chose see it. When it has not come
 * up by the hour they set, those people are told, and they call.
 *
 * What it must never become:
 *
 * - **A watch on somebody.** The one whose sun it is always says yes, sees who
 *   can see it, and takes anybody away with one tap. It tells one thing a day.
 * - **A diary.** Only the last sun is kept. The daily sun is therefore the one
 *   change here that is *not* audited: the audit trail cannot be erased, and
 *   it would be exactly the list of mornings this promises not to keep.
 *   Everything about who sees whom is audited, as anywhere else.
 * - **A false calm.** When somebody stops being able to see a sun they are told
 *   so, because from then on hearing nothing means nothing. And no page calls
 *   it an emergency service.
 */

const SUBJECT = 'sunrise_watcher';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** A phone's clock can be a few minutes ahead. */
const CLOCK_SLACK_MS = 15 * 60 * 1000;

/** Anything that is not a letter or a digit: the space or dash people put in the middle. Matches the "-" of "K7MT-R4QX". Try it: https://regex101.com/?regex=%5B%5EA-Z0-9%5D%2B&flags=g */
const BETWEEN = /[^A-Z0-9]+/g;
/** A code as `generateReadableCode` writes it. Matches "K7MTR4QX"; rejects "K7MT" and "HOLA2026". Try it: https://regex101.com/?regex=%5E%5B2-9BCDFGHJKMNPQRSTVWXYZ%5D%7B8%7D%24 */
const CODE = /^[2-9BCDFGHJKMNPQRSTVWXYZ]{8}$/;
/** The id of a pair: a UUID, any case. Matches "0f8fad5b-d9cb-469f-a165-70867728950e"; rejects "../admin". Try it: https://regex101.com/?regex=%5E%5B0-9a-f%5D%7B8%7D%28-%5B0-9a-f%5D%7B4%7D%29%7B3%7D-%5B0-9a-f%5D%7B12%7D%24&flags=i */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// --- Input ---------------------------------------------------------------------------

const zone = z.string({ message: 'sunrise.error.zone' }).max(60).refine(isTimeZone, { message: 'sunrise.error.zone' });
const minute = z.coerce
  .number({ message: 'sunrise.error.hour' })
  .int()
  .min(R.earliestMinute, { message: 'sunrise.error.hour' })
  .max(R.latestMinute, { message: 'sunrise.error.hour' })
  .refine((value) => value % R.stepMinutes === 0, { message: 'sunrise.error.hour' });

export const raiseSchema = z.object({
  /** When the finger did it. A sun raised without signal arrives later and still says its own hour. */
  at: z.coerce.date({ message: 'sunrise.error.when' }).optional(),
  timeZone: zone,
  /** They would like to be called today. */
  call: z.boolean().default(false),
});
export const settingsSchema = z.object({
  timeZone: zone,
  byMinute: minute.optional(),
  /** Days without alerts, from today. Zero wakes them again. */
  restDays: z.coerce.number().int().min(0).max(R.maxRestDays, { message: 'sunrise.error.rest' }).optional(),
});
export const acceptSchema = z.object({ timeZone: zone, byEmail: z.boolean().default(false) });
export const WHOSE = ['mine', 'yours'] as const;
export type Whose = (typeof WHOSE)[number];

function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const message = result.error.issues[0]?.message ?? '';
  // zod's own messages are English sentences; ours are keys.
  throw errors.validation(message.startsWith('sunrise.') ? message : 'sunrise.error.incomplete');
}

async function activeMember(executor: Executor, userId: string): Promise<{ name: string }> {
  const [user] = await executor.select({ status: users.status, name: users.displayName }).from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw errors.unauthenticated();
  if (user.status === 'pending_verification') throw new DomainError('forbidden', 'board.error.verify_email');
  if (user.status !== 'active') throw new DomainError('forbidden', 'sunrise.error.restricted');
  return { name: user.name };
}

// --- What each of the two sees -------------------------------------------------------

type Spoke = { name: string; at: string } | null;
export type MySunrise = {
  state: SunState;
  byMinute: number;
  timeZone: string;
  lastAt: string;
  callAt: string | null;
  restUntil: string | null;
  spoke: Spoke;
  /** Who can see it, the first first. */
  people: Array<{ id: string; name: string; hugAt: string | null }>;
};
export type TheirSunrise = {
  /** The pair, not the person: what the other actions are asked with. */
  id: string;
  name: string;
  state: SunState;
  byMinute: number;
  timeZone: string;
  lastAt: string;
  callAt: string | null;
  restUntil: string | null;
  spoke: Spoke;
  byEmail: boolean;
  hugAt: string | null;
};

const iso = (at: Date | null): string | null => at?.toISOString() ?? null;
const speakers = alias(users, 'speakers');
type SunRow = typeof sunrises.$inferSelect;
const sunView = (sun: SunRow, speaker: string | null, now: Date) => ({
  state: stateOf(sun, now),
  byMinute: sun.byMinute,
  timeZone: sun.timeZone,
  lastAt: sun.lastAt.toISOString(),
  callAt: iso(sun.callAt),
  restUntil: sun.restUntil,
  spoke: sun.spokeAt && speaker ? { name: speaker, at: sun.spokeAt.toISOString() } : null,
});

export async function mySunrise(executor: Executor, userId: string, now = new Date()): Promise<MySunrise | null> {
  const [row] = await executor.select({ sun: sunrises, speaker: speakers.displayName }).from(sunrises).leftJoin(speakers, eq(speakers.id, sunrises.spokeUserId)).where(eq(sunrises.userId, userId)).limit(1);
  if (!row) return null;
  const people = await executor
    .select({ id: sunriseWatchers.id, name: users.displayName, hugAt: sunriseWatchers.hugAt })
    .from(sunriseWatchers)
    .innerJoin(users, eq(users.id, sunriseWatchers.watcherUserId))
    .where(eq(sunriseWatchers.ownerUserId, userId))
    .orderBy(asc(sunriseWatchers.createdAt));
  return { ...sunView(row.sun, row.speaker, now), people: people.map((person) => ({ ...person, hugAt: iso(person.hugAt) })) };
}

export async function theirSunrises(executor: Executor, userId: string, now = new Date()): Promise<TheirSunrise[]> {
  const rows = await executor
    .select({ pair: sunriseWatchers, sun: sunrises, name: users.displayName, speaker: speakers.displayName })
    .from(sunriseWatchers)
    .innerJoin(sunrises, eq(sunrises.userId, sunriseWatchers.ownerUserId))
    .innerJoin(users, eq(users.id, sunriseWatchers.ownerUserId))
    .leftJoin(speakers, eq(speakers.id, sunrises.spokeUserId))
    .where(eq(sunriseWatchers.watcherUserId, userId))
    .orderBy(asc(sunriseWatchers.createdAt));
  return rows.map(({ pair, sun, name, speaker }) => ({ id: pair.id, name, ...sunView(sun, speaker, now), byEmail: pair.byEmail, hugAt: iso(pair.hugAt) }));
}

// --- Telling people ------------------------------------------------------------------

type Pair = { id: string; userId: string; byEmail: boolean };
const watchersOf = (executor: Executor, ownerId: string): Promise<Pair[]> =>
  executor.select({ id: sunriseWatchers.id, userId: sunriseWatchers.watcherUserId, byEmail: sunriseWatchers.byEmail }).from(sunriseWatchers).where(eq(sunriseWatchers.ownerUserId, ownerId));

/** `about` is one of the words of `sunrise.notify`; a key of its own when the body is not the usual one. */
type News = { about: string; body?: string; params: Record<string, string | number>; once: string };
const tellPeople = (tx: Executor, people: Pair[], { about, body = `${about}_body`, params, once }: News): Promise<number> =>
  notify(tx, people.map((person) => ({
    ...SUNRISE_NEWS,
    userId: person.userId,
    type: `sunrise.${about}`,
    titleKey: `sunrise.notify.${about}`,
    bodyKey: `sunrise.notify.${body}`,
    params: { ...params, ...mailMark(person.byEmail) },
    dedupeKey: `sunrise-${about}:${once}`,
  })));

// --- The sun -------------------------------------------------------------------------

/** Their row, made the first time they need one. Making it is a sign of them, so nobody is told anything today. */
async function sunOf(tx: Executor, userId: string, timeZone: string, now: Date): Promise<SunRow> {
  await tx.insert(sunrises).values({ userId, timeZone, byMinute: R.byMinute, lastAt: now }).onConflictDoNothing();
  const [sun] = await tx.select().from(sunrises).where(eq(sunrises.userId, userId)).for('update');
  return sun!;
}

/** The sun came up. Whoever was told it had not is told now that it did. */
export async function raiseSun(tx: Executor, userId: string, raw: unknown, now = new Date()): Promise<void> {
  const { name } = await activeMember(tx, userId);
  const input = parse(raiseSchema, raw);
  const at = input.at ?? now;
  if (at.getTime() > now.getTime() + CLOCK_SLACK_MS || at.getTime() < now.getTime() - R.lateHours * HOUR_MS) throw errors.validation('sunrise.error.when');
  const before = await sunOf(tx, userId, input.timeZone, now);
  // Two phones, or a retry that crosses a newer sun: the latest one stands.
  const lastAt = [before.lastAt, at].filter((moment) => moment <= now).sort((a, b) => a.getTime() - b.getTime()).at(-1) ?? now;
  const sun = { ...before, lastAt, timeZone: input.timeZone, restUntil: null };
  const day = sunDay(now, sun.timeZone);
  // Yesterday's sun can arrive today, out of a phone that had no signal. It explains yesterday, and says nothing about this morning.
  const risen = sunDay(lastAt, sun.timeZone) === day;
  const pending = before.dueAt !== null && before.dueAt <= now;
  const missed = risen || stateOf({ ...sun, missed: 0 }, now) !== 'late' ? 0 : Math.min(before.missed, 1);
  await tx
    .update(sunrises)
    .set({ lastAt, timeZone: sun.timeZone, restUntil: null, missed, callAt: input.call ? now : null, dueAt: !risen && pending ? before.dueAt : nextDue(sun, now), updatedAt: now })
    .where(eq(sunrises.userId, userId));
  const relief = risen && before.missed > 0;
  if (!relief && !input.call) return;
  const people = await watchersOf(tx, userId);
  if (relief) await tellPeople(tx, people, { about: 'up', params: { name }, once: `${userId}:${day}` });
  if (input.call) await tellPeople(tx, people, { about: 'call', params: { name }, once: `${userId}:${day}` });
}

/** The hour by which it should be up, and days of rest. */
export async function saveSunrise(tx: Executor, userId: string, raw: unknown, now = new Date()): Promise<void> {
  const { name } = await activeMember(tx, userId);
  const input = parse(settingsSchema, raw);
  const before = await sunOf(tx, userId, input.timeZone, now);
  const rests = input.restDays ?? 0;
  const restUntil = input.restDays === undefined ? before.restUntil : rests > 0 ? addDays(sunDay(now, input.timeZone), rests) : null;
  const sun = { ...before, timeZone: input.timeZone, byMinute: input.byMinute ?? before.byMinute, restUntil };
  await tx
    .update(sunrises)
    .set({ timeZone: sun.timeZone, byMinute: sun.byMinute, restUntil, dueAt: nextDue(sun, now), missed: rests > 0 ? 0 : before.missed, updatedAt: now })
    .where(eq(sunrises.userId, userId));
  // While somebody rests, hearing nothing means nothing: their people have to know it.
  if (rests > 0) await tellPeople(tx, await watchersOf(tx, userId), { about: 'rest', params: { name, days: rests }, once: `${userId}:${restUntil}` });
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'sunrise.settings_saved', subjectType: 'user', subjectId: userId, district: 'salud', metadata: { byMinute: sun.byMinute, resting: restUntil !== null } });
}

// --- Who sees whom -------------------------------------------------------------------

const codeOf = (typed: string): string | null => {
  const code = typed.toUpperCase().replace(BETWEEN, '');
  return CODE.test(code) ? code : null;
};
const hashOf = (code: string) => signalHash('sunrise-invite', code);

/** Counted before it is looked at, and outside the change it guards, so a wrong guess is never given back. */
export async function countCodeTry(executor: Executor, subject: string): Promise<void> {
  const allowed = await consumeRateLimit(executor, RATE_LIMITS.sunriseCode, subject);
  if (!allowed.allowed) throw errors.rateLimited(allowed.retryAfterSeconds);
}

/** A code for one person: to see my sun, or to show me theirs. */
export async function inviteToSunrise(tx: Executor, userId: string, params: { whose: unknown; timeZone: unknown }, now = new Date()): Promise<{ code: string; url: string; expiresAt: string }> {
  await activeMember(tx, userId);
  const { whose, timeZone } = parse(z.object({ whose: z.enum(WHOSE), timeZone: zone }), params);
  const allowed = await consumeRateLimit(tx, RATE_LIMITS.sunriseInvite, userId);
  if (!allowed.allowed) throw errors.rateLimited(allowed.retryAfterSeconds);
  if (whose === 'mine') await sunOf(tx, userId, timeZone, now);
  const code = generateReadableCode(R.codeLength);
  const expiresAt = new Date(now.getTime() + R.inviteDays * DAY_MS);
  await tx.insert(sunriseInvites).values({ codeHash: hashOf(code), fromUserId: userId, whose, expiresAt });
  return { code, url: `${siteUrl()}${SUNRISE_NEWS.href}/${code}`, expiresAt: expiresAt.toISOString() };
}

export type InviteView = { whose: Whose; name: string; own: boolean };

/** What an invitation says before anybody accepts it. Null when it was used, ran out or never was. */
export async function readInvite(executor: Executor, typed: string, userId: string | null, now = new Date()): Promise<InviteView | null> {
  const code = codeOf(typed);
  if (!code) return null;
  const [row] = await executor
    .select({ whose: sunriseInvites.whose, name: users.displayName, from: sunriseInvites.fromUserId })
    .from(sunriseInvites)
    .innerJoin(users, and(eq(users.id, sunriseInvites.fromUserId), eq(users.status, 'active')))
    .where(and(eq(sunriseInvites.codeHash, hashOf(code)), gt(sunriseInvites.expiresAt, now)))
    .limit(1);
  if (!row || (userId && row.from !== userId && (await areBlocked(executor, row.from, userId)))) return null;
  return { whose: row.whose as Whose, name: row.name, own: row.from === userId };
}

/** Yes. From now on one of the two sees the other's sun. */
export async function acceptInvite(tx: Executor, userId: string, typed: string, raw: unknown, now = new Date()): Promise<{ whose: Whose; name: string }> {
  const me = await activeMember(tx, userId);
  const input = parse(acceptSchema, raw);
  const invite = await readInvite(tx, typed, userId, now);
  if (!invite) throw errors.validation('sunrise.error.code');
  if (invite.own) throw errors.validation('sunrise.error.own');
  // Taking the row away is what makes it good for one person: of two who press at once, one finds nothing.
  const [used] = await tx.delete(sunriseInvites).where(eq(sunriseInvites.codeHash, hashOf(codeOf(typed)!))).returning({ from: sunriseInvites.fromUserId });
  if (!used) throw errors.validation('sunrise.error.code');
  const ownerUserId = invite.whose === 'mine' ? used.from : userId;
  const watcherUserId = invite.whose === 'mine' ? userId : used.from;
  const sun = await sunOf(tx, ownerUserId, input.timeZone, now);
  await underLimit(tx, eq(sunriseWatchers.ownerUserId, ownerUserId), R.maxPeople, 'sunrise.error.too_many_people');
  await underLimit(tx, eq(sunriseWatchers.watcherUserId, watcherUserId), R.maxSuns, 'sunrise.error.too_many_suns');
  const [pair] = await tx
    .insert(sunriseWatchers)
    .values({ ownerUserId, watcherUserId, byEmail: invite.whose === 'mine' && input.byEmail })
    .onConflictDoNothing()
    .returning({ id: sunriseWatchers.id });
  // They could already see it: nothing changes and nobody is told twice.
  if (!pair) return invite;
  if (sun.dueAt === null) await tx.update(sunrises).set({ dueAt: nextDue(sun, now) }).where(eq(sunrises.userId, ownerUserId));
  const kind = invite.whose === 'mine' ? 'joined' : 'accepted';
  await tellPeople(tx, [{ id: pair.id, userId: used.from, byEmail: false }], { about: kind, params: { name: me.name }, once: pair.id });
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'sunrise.shared', subjectType: SUBJECT, subjectId: pair.id, district: 'salud', metadata: { whose: invite.whose } });
  return invite;
}

async function underLimit(tx: Executor, side: ReturnType<typeof eq>, max: number, message: string): Promise<void> {
  const [now] = await tx.select({ n: count() }).from(sunriseWatchers).where(side);
  if ((now?.n ?? 0) >= max) throw errors.conflict(message, { max });
}

type PairRow = Pick<typeof sunriseWatchers.$inferSelect, 'id' | 'ownerUserId' | 'watcherUserId' | 'byEmail'>;
async function pairOf(tx: Executor, pairId: string, side: 'watcher' | 'either', userId: string): Promise<PairRow> {
  if (!UUID.test(pairId)) throw errors.notFound(SUBJECT);
  const mine = side === 'watcher' ? eq(sunriseWatchers.watcherUserId, userId) : or(eq(sunriseWatchers.watcherUserId, userId), eq(sunriseWatchers.ownerUserId, userId));
  const [pair] = await tx.select().from(sunriseWatchers).where(and(eq(sunriseWatchers.id, pairId), mine)).for('update');
  if (!pair) throw errors.notFound(SUBJECT);
  return pair;
}

/** Either of the two ends it, and the other one hears about it: from now on, silence means nothing. */
export async function stopSharing(tx: Executor, userId: string, pairId: string): Promise<void> {
  const pair = await pairOf(tx, pairId, 'either', userId);
  await tx.delete(sunriseWatchers).where(eq(sunriseWatchers.id, pair.id));
  const byOwner = pair.ownerUserId === userId;
  const [me] = await tx.select({ name: users.displayName }).from(users).where(eq(users.id, userId)).limit(1);
  const other = byOwner ? { userId: pair.watcherUserId, byEmail: pair.byEmail } : { userId: pair.ownerUserId, byEmail: false };
  await tellPeople(tx, [{ id: pair.id, ...other }], { about: byOwner ? 'ended' : 'left', params: { name: me!.name }, once: pair.id });
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'sunrise.stopped', subjectType: SUBJECT, subjectId: pair.id, district: 'salud', metadata: { by: byOwner ? 'owner' : 'watcher' } });
}

/** A hug, for whoever raised the sun. */
export async function sendHug(tx: Executor, userId: string, pairId: string, now = new Date()): Promise<void> {
  const { name } = await activeMember(tx, userId);
  const pair = await pairOf(tx, pairId, 'watcher', userId);
  const allowed = await consumeRateLimit(tx, RATE_LIMITS.sunriseHug, userId);
  if (!allowed.allowed) throw errors.rateLimited(allowed.retryAfterSeconds);
  await tx.update(sunriseWatchers).set({ hugAt: now }).where(eq(sunriseWatchers.id, pair.id));
  // One an hour is news; ten in a row are still one hug.
  await tellPeople(tx, [{ id: pair.id, userId: pair.ownerUserId, byEmail: false }], { about: 'hug', params: { name }, once: `${pair.id}:${Math.floor(now.getTime() / HOUR_MS)}` });
}

/** "Ya hablé con ella": the day's worry is over, and nobody else has to call. */
export async function sayWeSpoke(tx: Executor, userId: string, pairId: string, now = new Date()): Promise<void> {
  const me = await activeMember(tx, userId);
  const pair = await pairOf(tx, pairId, 'watcher', userId);
  const [before] = await tx.select().from(sunrises).where(eq(sunrises.userId, pair.ownerUserId)).for('update');
  const sun = { ...before!, spokeAt: now };
  await tx.update(sunrises).set({ spokeAt: now, spokeUserId: userId, callAt: null, missed: 0, dueAt: nextDue(sun, now), updatedAt: now }).where(eq(sunrises.userId, pair.ownerUserId));
  const others = (await watchersOf(tx, pair.ownerUserId)).filter((person) => person.userId !== userId);
  const [owner] = await tx.select({ name: users.displayName }).from(users).where(eq(users.id, pair.ownerUserId)).limit(1);
  await tellPeople(tx, others, { about: 'spoke', params: { who: me.name, name: owner!.name }, once: `${pair.ownerUserId}:${sunDay(now, sun.timeZone)}` });
}

/** Whether they are also written to. */
export async function setSunriseEmail(tx: Executor, userId: string, pairId: string, on: boolean): Promise<void> {
  const pair = await pairOf(tx, pairId, 'watcher', userId);
  await tx.update(sunriseWatchers).set({ byEmail: on }).where(eq(sunriseWatchers.id, pair.id));
}

/** Whether an email would really leave from here: the app offers the switch only then. */
export const canMailSunrises = (): boolean => realDelivery.available();

// --- Every quarter of an hour --------------------------------------------------------

async function tellMissing(tx: Executor, sun: SunRow, now: Date): Promise<number> {
  const people = await watchersOf(tx, sun.userId);
  const missed = people.length === 0 ? 0 : sun.missed + 1;
  const last = missed >= R.maxMissed;
  const dueAt = last || people.length === 0 ? null : nextDue(sun, now);
  // Only whoever still finds the hour it read may tell: the sun may be coming up at this very moment.
  const claimed = await tx.update(sunrises).set({ missed, dueAt, updatedAt: now }).where(and(eq(sunrises.userId, sun.userId), eq(sunrises.dueAt, sun.dueAt!))).returning({ id: sunrises.userId });
  if (claimed.length === 0) return 0;
  const [owner] = await tx.select({ name: users.displayName }).from(users).where(eq(users.id, sun.userId)).limit(1);
  return tellPeople(tx, people, {
    about: 'missing',
    ...(last ? { body: 'missing_last_body' } : {}),
    params: { name: owner!.name, time: hourOf(sun.byMinute), days: missed },
    once: `${sun.userId}:${sunDay(now, sun.timeZone)}`,
  });
}

/** News somebody asked to be written to about: worth an email, because it rings on any phone and at once. */
const MAILED = ['missing', 'up', 'call', 'spoke', 'rest', 'ended'].map((about) => `sunrise.${about}`);

/**
 * Sends the news of the last hours by email to whoever asked for it. A row is
 * claimed before it is sent, so the schedule and a request cannot both send
 * it, and given back if the mail server refused it.
 */
export async function mailSunrises(database: Database, now = new Date(), delivery: DigestDelivery = realDelivery): Promise<{ sent: number; failed: number }> {
  if (!delivery.available()) return { sent: 0, failed: 0 };
  const rows = await database
    .select({ id: notifications.id, titleKey: notifications.titleKey, bodyKey: notifications.bodyKey, params: notifications.params, email: users.email, locale: users.locale })
    .from(notifications)
    .innerJoin(users, and(eq(users.id, notifications.userId), eq(users.status, 'active'), isNotNull(users.emailVerifiedAt)))
    .where(and(eq(notifications.category, SUNRISE_NEWS.category), inArray(notifications.type, MAILED), sql`${notifications.params} @> ${JSON.stringify(mailMark(true))}::jsonb`, isNull(notifications.emailedAt), gt(notifications.createdAt, new Date(now.getTime() - R.mailHours * HOUR_MS))))
    .orderBy(asc(notifications.createdAt))
    .limit(R.batch);
  const outcomes: boolean[] = [];
  for (const row of rows) {
    const claimed = await database.update(notifications).set({ emailedAt: now }).where(and(eq(notifications.id, row.id), isNull(notifications.emailedAt))).returning({ id: notifications.id });
    if (claimed.length === 0) continue;
    const t = createTranslator(row.locale as Locale);
    const title = t(row.titleKey as MessageKey, row.params);
    const text = [title, '', row.bodyKey ? t(row.bodyKey as MessageKey, row.params) : '', '', `${t('sunrise.email.open')}: ${siteUrl()}${SUNRISE_NEWS.href}`, '', t('sunrise.email.why'), '', t('brand.name')].join('\n');
    try {
      await delivery.send({ to: row.email, subject: title, text });
      outcomes.push(true);
    } catch (error) {
      console.error('sunrise email not delivered:', error instanceof Error ? error.message : error);
      await database.update(notifications).set({ emailedAt: null }).where(eq(notifications.id, row.id));
      outcomes.push(false);
    }
  }
  return { sent: outcomes.filter(Boolean).length, failed: outcomes.filter((sent) => !sent).length };
}

/** Tells about the suns that did not come up, writes to whoever asked, and lets old news go. */
export async function sunriseUpkeep(database: Database, now = new Date(), delivery: DigestDelivery = realDelivery): Promise<{ told: number; mailed: number; failed: number }> {
  const due = await database.select().from(sunrises).where(lte(sunrises.dueAt, now)).orderBy(asc(sunrises.dueAt)).limit(R.batch);
  let told = 0;
  let failed = 0;
  for (const sun of due) {
    try {
      told += await database.transaction((tx) => tellMissing(tx, sun, now));
    } catch (error) {
      // One morning that cannot be told must not silence all the others.
      failed += 1;
      console.error('sunrise not told:', error instanceof Error ? error.message : error);
    }
  }
  const mail = await mailSunrises(database, now, delivery);
  await database.delete(notifications).where(and(eq(notifications.category, SUNRISE_NEWS.category), lt(notifications.createdAt, new Date(now.getTime() - R.newsDays * DAY_MS))));
  await database.delete(sunriseInvites).where(lt(sunriseInvites.expiresAt, now));
  return { told, mailed: mail.sent, failed: failed + mail.failed };
}
