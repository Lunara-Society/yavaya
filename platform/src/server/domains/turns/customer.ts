import 'server-only';
import { and, asc, count, desc, eq, gt, gte, lt, sql } from 'drizzle-orm';
import { TURN_RULES as R } from '@/config/business-rules';
import type { Executor } from '@/server/db/client';
import { locations, turnAgendas, turnBookings, turnRefusals, userProfiles, users } from '@/server/db/schema';
import { DomainError, errors } from '@/server/errors';
import { normalizePhone, placePhonePrefix } from '@/server/domains/roxi/fiado';
import { siteIn } from '@/server/domains/roxi/writing/scam';
import { apart, areBlocked } from '@/server/domains/safety/blocks';
import { generateReadableCode } from '@/server/security/crypto';
import { cleanPerson } from '@/ui/greeting/link';
import { fits, startsIn } from '@/ui/turns/times';
import {
  clockOfPlace, codeHash, cleanCode, DAY, dayAt, freeDays, instantOf, lateNow, line, MINUTE, nextDay, openCode, openWho, phoneMark, sealCode, sealWho, servicesOf, turnsAvailable, TURN_SUBJECT,
  type Agenda, type Booking, type FreeDay, type ServiceView, type TurnTrade,
} from './base';
import { tellShop, type TurnState } from './shop';

/**
 * The side of whoever books (docs/TURNS.md), with or without an account: who has the slip of paper has the turn. Nobody is
 * asked for more than a name and a telephone, and what others have booked is only seen as time that is taken.
 */
export type ShopView = {
  id: string; slug: string; name: string; trade: TurnTrade; place: string; corner: string | null; note: string | null; currency: string; timeZone: string; phone: string | null; verified: boolean; since: Date;
  open: boolean; membersOnly: boolean; late: number; services: ServiceView[]; days: FreeDay[]; own: boolean;
};
type Found = { agenda: Agenda; phone: string | null; verifiedAt: Date | null; since: Date };
async function find(executor: Executor, slug: string, lock = false): Promise<Found | null> {
  const query = executor
    .select({ agenda: turnAgendas, phone: userProfiles.whatsappE164, verifiedAt: users.identityVerifiedAt, since: users.createdAt })
    .from(turnAgendas).innerJoin(users, eq(users.id, turnAgendas.ownerUserId)).leftJoin(userProfiles, eq(userProfiles.userId, turnAgendas.ownerUserId))
    .where(and(eq(turnAgendas.slug, slug.toLowerCase().slice(0, 80)), eq(users.status, 'active'), sql`${turnAgendas.state} <> 'removed'`)).limit(1);
  const [row] = lock ? await query.for('update', { of: turnAgendas }) : await query;
  return row ?? null;
}
/** What anybody with the link sees. `code`: they already have a turn here and are changing its hour, so theirs counts as free. */
export async function readShop(executor: Executor, slug: string, { viewerId, code, now = new Date() }: { viewerId: string | null; code?: string; now?: Date }): Promise<ShopView | null> {
  if (!turnsAvailable()) return null;
  const found = await find(executor, slug);
  if (!found) return null;
  const { agenda } = found;
  const [{ timeZone, place }, services, slip] = await Promise.all([clockOfPlace(executor, agenda.locationId), servicesOf(executor, agenda.id), code ? bySlip(executor, code) : null]);
  return {
    id: agenda.id, slug: agenda.slug, name: agenda.name, trade: agenda.trade as TurnTrade, place, corner: agenda.corner, note: agenda.note, currency: agenda.currencyCode, timeZone, phone: found.phone, verified: found.verifiedAt !== null, since: found.since,
    open: agenda.state === 'open', membersOnly: agenda.membersOnly, late: lateNow(agenda, timeZone, now), services, days: await freeDays(executor, agenda, timeZone, now, slip?.agendaId === agenda.id ? { except: slip.id } : {}), own: agenda.ownerUserId === viewerId,
  };
}

const CLOSED = 'turns.error.write_them';
export type BookInput = { slug: string; serviceId: string; startsAt: Date | null; who: unknown; phone: unknown; ask?: unknown };
/** One telephone, one name, one time. The shop is locked while it is written, so that two people never get the same chair. */
export async function bookTurn(tx: Executor, input: BookInput, { userId, now = new Date() }: { userId: string | null; now?: Date }): Promise<{ code: string; id: string }> {
  const found = await find(tx, input.slug, true);
  if (!found) throw errors.notFound(TURN_SUBJECT);
  const { agenda } = found;
  if (agenda.state !== 'open') throw errors.conflict(CLOSED);
  if (userId && (userId === agenda.ownerUserId || await areBlocked(tx, agenda.ownerUserId, userId))) throw errors.conflict(userId === agenda.ownerUserId ? 'turns.error.own' : CLOSED);
  if (agenda.membersOnly && !userId) throw errors.conflict('turns.error.members');
  // Counted by what was booked and not by what was tried: hammering at the door does not close it for the others.
  const [lately] = await tx.select({ n: count() }).from(turnBookings).where(and(eq(turnBookings.agendaId, agenda.id), eq(turnBookings.by, 'customer'), gt(turnBookings.createdAt, new Date(now.getTime() - DAY))));
  if (Number(lately?.n ?? 0) >= R.perAgendaDay) throw errors.conflict(CLOSED);
  const [{ timeZone, code: place, path }, services] = await Promise.all([clockOfPlace(tx, agenda.locationId), servicesOf(tx, agenda.id)]);
  const service = services.find(({ id }) => id === input.serviceId);
  if (!service) throw errors.validation('turns.error.service');
  const who = cleanPerson(input.who, R.whoMaxLength);
  if (!who) throw errors.validation('turns.error.who');
  const phone = normalizePhone(input.phone, await placePhonePrefix(tx, { code: place, path }));
  if (!phone) throw errors.validation('turns.error.your_phone');
  const ask = line(input.ask, R.askMaxLength);
  // What a stranger writes is read by the shop on its telephone: no doors to anywhere else.
  if (siteIn(ask)) throw errors.validation('turns.error.link');
  const mark = phoneMark(phone);
  const [refused] = await tx.select({ x: turnRefusals.phoneMark }).from(turnRefusals).where(and(eq(turnRefusals.agendaId, agenda.id), eq(turnRefusals.phoneMark, mark))).limit(1);
  if (refused) throw errors.conflict(CLOSED);
  const theirs = await tx.select({ agendaId: turnBookings.agendaId, n: count() }).from(turnBookings).where(and(eq(turnBookings.phoneMark, mark), eq(turnBookings.state, 'booked'), eq(turnBookings.by, 'customer'), gt(turnBookings.startsAt, now))).groupBy(turnBookings.agendaId);
  if (theirs.some(({ agendaId, n }) => agendaId === agenda.id && Number(n) >= R.openPerPhone) || theirs.reduce((all, { n }) => all + Number(n), 0) >= R.openPerPhoneAnywhere) throw errors.conflict('turns.error.enough', { n: R.openPerPhone });
  await mustFit(tx, agenda, timeZone, input.startsAt, service.minutes, now);
  const code = generateReadableCode(R.codeLength);
  const [row] = await tx.insert(turnBookings).values({
    agendaId: agenda.id, startsAt: input.startsAt!, endsAt: new Date(input.startsAt!.getTime() + service.minutes * MINUTE), service: service.name, priceMinor: service.priceMinor,
    whoSealed: sealWho(who), phoneSealed: sealWho(phone), askSealed: ask ? sealWho(ask) : null, phoneMark: mark, customerUserId: userId, by: 'customer', codeHash: codeHash(code), codeSealed: sealCode(code), createdAt: now,
  }).returning({ id: turnBookings.id, startsAt: turnBookings.startsAt, service: turnBookings.service });
  await tellShop(tx, agenda, row!, 'new', timeZone);
  return { code, id: row!.id };
}
/** A page that was open for a while offers times that are close by now: until its very hour, a time that is free is given. */
async function mustFit(tx: Executor, agenda: Agenda, timeZone: string, startsAt: Date | null, minutes: number, now: Date, except?: string): Promise<void> {
  if (!startsAt || Number.isNaN(startsAt.getTime()) || startsAt.getTime() % MINUTE !== 0) throw errors.validation('turns.error.hour');
  const day = (await freeDays(tx, agenda, timeZone, now, { lead: 0, ...(except ? { except } : {}) })).find((one) => one.day === dayAt(startsAt, timeZone));
  if (!day || !fits(day.free, startsAt.getTime(), minutes * MINUTE)) throw errors.conflict('turns.error.taken');
}

// The slip of paper -----------------------------------------------------------------
async function bySlip(executor: Executor, code: string, lock = false): Promise<Booking | null> {
  if (cleanCode(code).length !== R.codeLength) return null;
  const query = executor.select().from(turnBookings).where(eq(turnBookings.codeHash, codeHash(code))).limit(1);
  return (lock ? await query.for('update') : await query)[0] ?? null;
}
export type SlipView = {
  code: string; state: TurnState; shop: { slug: string; name: string; trade: TurnTrade; place: string; corner: string | null; note: string | null; phone: string | null; open: boolean }; currency: string; timeZone: string;
  startsAt: Date; endsAt: Date; service: string; priceMinor: number | null; who: string; late: number; /** How many are still before them today. */ before: number; canChange: boolean; /** Whether there is an account to tell when something changes. */ told: boolean;
};
async function slipOf(executor: Executor, row: Booking, now: Date): Promise<SlipView | null> {
  const [shop] = await executor.select({ agenda: turnAgendas, phone: userProfiles.whatsappE164 }).from(turnAgendas).leftJoin(userProfiles, eq(userProfiles.userId, turnAgendas.ownerUserId)).where(eq(turnAgendas.id, row.agendaId)).limit(1);
  if (!shop) return null;
  const { agenda } = shop;
  const { timeZone, place } = await clockOfPlace(executor, agenda.locationId);
  const today = dayAt(row.startsAt, timeZone) === dayAt(now, timeZone);
  const [ahead] = today && row.state === 'booked' ? await executor.select({ n: count() }).from(turnBookings).where(and(eq(turnBookings.agendaId, agenda.id), eq(turnBookings.kind, 'turn'), eq(turnBookings.state, 'booked'), gt(turnBookings.endsAt, now), lt(turnBookings.startsAt, row.startsAt))) : [];
  return {
    code: openCode(row.codeSealed), state: row.state as TurnState, currency: agenda.currencyCode, timeZone,
    shop: { slug: agenda.slug, name: agenda.name, trade: agenda.trade as TurnTrade, place, corner: agenda.corner, note: agenda.note, phone: agenda.state === 'removed' ? null : shop.phone, open: agenda.state === 'open' },
    startsAt: row.startsAt, endsAt: row.endsAt, service: row.service ?? '', priceMinor: row.priceMinor, who: openWho(row.whoSealed), late: today ? lateNow(agenda, timeZone, now) : 0, before: Number(ahead?.n ?? 0), canChange: row.state === 'booked' && row.startsAt > now, told: row.customerUserId !== null,
  };
}
/** No limit on how many are opened: a whole town may go out by one address, and what protects a slip is that its code cannot be guessed. */
export async function readSlip(executor: Executor, code: string, now = new Date()): Promise<SlipView | null> {
  if (!turnsAvailable() || cleanCode(code).length !== R.codeLength) return null;
  const row = await bySlip(executor, code);
  return row ? slipOf(executor, row, now) : null;
}
async function changing(tx: Executor, code: string, now: Date): Promise<{ row: Booking; agenda: Agenda; timeZone: string }> {
  const seen = await bySlip(tx, code);
  if (!seen) throw errors.notFound('turn');
  // The shop first and the turn after, as whoever books does: in another order, two of them could wait for each other for ever.
  const [agenda] = await tx.select().from(turnAgendas).where(eq(turnAgendas.id, seen.agendaId)).limit(1).for('update');
  const row = await bySlip(tx, code, true);
  if (!agenda || !row || row.state !== 'booked' || row.startsAt <= now) throw errors.conflict('turns.error.changed');
  return { row, agenda, timeZone: (await clockOfPlace(tx, agenda.locationId)).timeZone };
}
/** "Ya no puedo ir." The time is free again for somebody else, and the shop knows. */
export async function dropTurn(tx: Executor, code: string, now = new Date()): Promise<void> {
  const { row, agenda, timeZone } = await changing(tx, code, now);
  await tx.update(turnBookings).set({ state: 'dropped' }).where(eq(turnBookings.id, row.id));
  await tellShop(tx, agenda, row, 'dropped', timeZone);
}
/** Another hour, with the same slip. The one they had is not lost until the new one is theirs. */
export async function moveTurn(tx: Executor, code: string, startsAt: Date | null, now = new Date()): Promise<void> {
  const { row, agenda, timeZone } = await changing(tx, code, now);
  if (agenda.state !== 'open') throw new DomainError('conflict', CLOSED);
  if (startsAt && startsAt.getTime() === row.startsAt.getTime()) return;
  const length = row.endsAt.getTime() - row.startsAt.getTime();
  await mustFit(tx, agenda, timeZone, startsAt, length / MINUTE, now, row.id);
  await tx.update(turnBookings).set({ startsAt: startsAt!, endsAt: new Date(startsAt!.getTime() + length), toldDayAt: null, toldSoonAt: null }).where(eq(turnBookings.id, row.id));
  await tellShop(tx, agenda, { ...row, startsAt: startsAt! }, 'moved', timeZone);
}

/** The turns to come of somebody with an account, on any of their telephones. */
export async function turnsOf(executor: Executor, userId: string, now = new Date()): Promise<SlipView[]> {
  const rows = await executor.select().from(turnBookings).where(and(eq(turnBookings.customerUserId, userId), eq(turnBookings.state, 'booked'), gt(turnBookings.endsAt, now))).orderBy(asc(turnBookings.startsAt)).limit(R.shown);
  return (await Promise.all(rows.map((row) => slipOf(executor, row, now)))).filter((slip) => slip !== null);
}

export type ShopCard = { slug: string; name: string; trade: TurnTrade; place: string; corner: string | null; timeZone: string; /** The first time that is free for the shortest thing they do. */ next: Date | null };
/** Who takes appointments, in a town and its villages or everywhere. */
export async function shopsNear(executor: Executor, { viewerId, placeCode, trade, now = new Date() }: { viewerId: string | null; placeCode?: string; trade?: TurnTrade; now?: Date }): Promise<ShopCard[]> {
  if (!turnsAvailable()) return [];
  const rows = await executor.select({ agenda: turnAgendas }).from(turnAgendas).innerJoin(users, eq(users.id, turnAgendas.ownerUserId)).innerJoin(locations, eq(locations.id, turnAgendas.locationId)).where(and(
    eq(turnAgendas.state, 'open'), eq(users.status, 'active'), trade ? eq(turnAgendas.trade, trade) : undefined, viewerId ? apart(viewerId, turnAgendas.ownerUserId) : undefined,
    placeCode ? sql`(${locations.code} = ${placeCode} or ${placeCode} = any(${locations.path}))` : undefined,
  )).orderBy(desc(turnAgendas.updatedAt)).limit(R.shown);
  return Promise.all(rows.map(async ({ agenda }) => {
    const [{ timeZone, place }, services] = await Promise.all([clockOfPlace(executor, agenda.locationId), servicesOf(executor, agenda.id)]);
    const shortest = Math.min(...services.map(({ minutes }) => minutes)) * MINUTE;
    const next = (await freeDays(executor, agenda, timeZone, now)).flatMap(({ free }) => startsIn(free, shortest, { from: R.step.from * MINUTE, to: R.step.to * MINUTE }))[0];
    return { slug: agenda.slug, name: agenda.name, trade: agenda.trade as TurnTrade, place, corner: agenda.corner, timeZone, next: next === undefined ? null : new Date(next) };
  }));
}
/** The link of somebody's agenda, for their page in Servicios. */
export async function agendaLinkOf(executor: Executor, ownerUserId: string): Promise<string | null> {
  const [row] = await executor.select({ slug: turnAgendas.slug }).from(turnAgendas).where(and(eq(turnAgendas.ownerUserId, ownerUserId), eq(turnAgendas.state, 'open'))).limit(1);
  return row?.slug ?? null;
}
/** What a shop has today, said by Roxi. */
export async function todayOf(executor: Executor, agenda: Agenda, timeZone: string, now: Date): Promise<Array<{ startsAt: Date; service: string }>> {
  const today = dayAt(now, timeZone);
  const rows = await executor.select({ startsAt: turnBookings.startsAt, service: turnBookings.service }).from(turnBookings).where(and(eq(turnBookings.agendaId, agenda.id), eq(turnBookings.kind, 'turn'), eq(turnBookings.state, 'booked'), gte(turnBookings.endsAt, now), lt(turnBookings.startsAt, instantOf(nextDay(today), 0, timeZone)))).orderBy(asc(turnBookings.startsAt));
  return rows.map((row) => ({ startsAt: row.startsAt, service: row.service ?? '' }));
}
