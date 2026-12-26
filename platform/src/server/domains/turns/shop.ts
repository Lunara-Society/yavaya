import 'server-only';
import { and, asc, count, eq, gt, gte, inArray, lt, ne, sql } from 'drizzle-orm';
import { TURN_RULES as R } from '@/config/business-rules';
import type { Executor } from '@/server/db/client';
import { turnAgendas, turnBookings, turnRefusals, turnServices, userProfiles, users } from '@/server/db/schema';
import { DomainError, errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { notify } from '@/server/domains/notifications/service';
import { normalizePhone, placePhonePrefix } from '@/server/domains/roxi/fiado';
import { plain } from '@/server/domains/roxi/guides/listen';
import { check } from '@/server/domains/roxi/writing/scam';
import { townOf } from '@/server/domains/today/service';
import { generateReadableCode } from '@/server/security/crypto';
import { cleanPerson } from '@/ui/greeting/link';
import { isWeek, opensSometime, type Week } from '@/ui/turns/times';
import {
  agendaUrl, BUSY, busyOf, clockOfPlace, codeHash, dayAt, instantOf, isTrade, lateNow, line, MINUTE, nextDay, openCode, openWho, phoneMark, sealCode, sealWho, servicesOf, slipUrl, TURN_BOOK, TURN_PAGE, TURN_SUBJECT, turnsAvailable, when,
  type Agenda, type Booking, type ServiceView,
} from './base';

/**
 * The shop's side of "Reserva tu turno" (docs/TURNS.md): what it offers and when, and its day. Everything here is done by
 * the owner of the agenda, and by nobody else.
 */
/** The ones that a page of ours already has. */
const TAKEN_WORDS = ['agenda', 't', 'nuevo', 'mios', 'ayuda'];
/** What does not go in a link. Matches the space and "&" of "Don Chepe & Hijos"; rejects "chepe". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5Ea-z0-9%5D%2B */
const NOT_IN_A_LINK = /[^a-z0-9]+/g;
/** A dash at either end. Matches the ends of "-chepe-"; rejects "don-chepe". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5E-%2B%7C-%2B%24 */
const LOOSE_DASH = /^-+|-+$/g;
const LONGEST_LINK = 40;
const NEVER = ['code', 'secret', 'pay_first', 'asks_money', 'short_link'];

async function newSlug(tx: Executor, name: string): Promise<string> {
  const base = plain(name).replace(NOT_IN_A_LINK, '-').slice(0, LONGEST_LINK).replace(LOOSE_DASH, '') || 'turno';
  const start = TAKEN_WORDS.includes(base) ? `turno-${base}` : base;
  const near = new Set((await tx.select({ slug: turnAgendas.slug }).from(turnAgendas).where(sql`${turnAgendas.slug} = ${start} or ${turnAgendas.slug} like ${`${start}-%`}`)).map(({ slug }) => slug));
  if (!near.has(start)) return start;
  for (let n = 2; ; n += 1) if (!near.has(`${start}-${n}`)) return `${start}-${n}`;
}

async function mine(tx: Executor, userId: string): Promise<Agenda> {
  const [row] = await tx.select().from(turnAgendas).where(and(eq(turnAgendas.ownerUserId, userId), ne(turnAgendas.state, 'removed'))).limit(1).for('update');
  if (!row) throw errors.notFound(TURN_SUBJECT);
  return row;
}
/** Whoever shows prices, hours and a telephone in public answers for them. */
const looksWrong = (text: string): boolean => { const looks = check(text); return looks.level === 'stop' || Boolean(looks.site) || looks.signs.some((sign) => NEVER.includes(sign)); };

export type AgendaInput = { name: unknown; trade: unknown; locationId: string; corner?: unknown; note?: unknown; week: unknown; services: ReadonlyArray<{ name: unknown; minutes: unknown; priceMinor: number | null }> };
export async function saveAgenda(tx: Executor, userId: string, input: AgendaInput, now = new Date()): Promise<{ slug: string; created: boolean }> {
  if (!turnsAvailable()) throw new DomainError('integration_unconfigured', 'turns.error.unavailable');
  const [owner] = await tx.select({ status: users.status, phone: userProfiles.whatsappE164 }).from(users).leftJoin(userProfiles, eq(userProfiles.userId, users.id)).where(eq(users.id, userId)).limit(1).for('update', { of: users });
  if (owner?.status === 'pending_verification') throw new DomainError('forbidden', 'turns.error.verify_email');
  if (owner?.status !== 'active') throw new DomainError('forbidden', 'turns.error.account');
  if (!owner.phone) throw errors.validation('turns.error.phone');
  const [name, corner, note] = [line(input.name, R.nameMaxLength), line(input.corner, R.cornerMaxLength), line(input.note, R.noteMaxLength)];
  if (name.length < R.nameMinLength) throw errors.validation('turns.error.name');
  if (!isTrade(input.trade)) throw errors.validation('turns.error.trade');
  const place = await townOf(tx, input.locationId);
  if (!place?.currency) throw errors.validation('turns.error.place');
  if (!isWeek(input.week) || !opensSometime(input.week)) throw errors.validation('turns.error.week');
  const services = input.services.map((one) => ({ name: line(one.name, R.serviceMaxLength), minutes: Number(one.minutes), priceMinor: one.priceMinor && one.priceMinor > 0 ? one.priceMinor : null })).filter((one) => one.name);
  if (!services.length) throw errors.validation('turns.error.services');
  if (services.length > R.services) throw errors.validation('turns.error.many_services', { n: R.services });
  if (services.some(({ minutes }) => !(Number.isInteger(minutes) && minutes >= R.shortestMinutes && minutes <= R.longestMinutes))) throw errors.validation('turns.error.minutes');
  if (looksWrong([name, corner, note, ...services.map((one) => one.name)].join('. '))) throw errors.validation('turns.error.scam');

  const values = { name, trade: input.trade, locationId: place.id, corner: corner || null, note: note || null, currencyCode: place.currency, week: input.week as Week, updatedAt: now };
  const [before] = await tx.select().from(turnAgendas).where(eq(turnAgendas.ownerUserId, userId)).limit(1).for('update');
  // Taken down after a report: it does not come back by saving it again.
  if (before?.state === 'removed') throw new DomainError('forbidden', 'turns.error.removed');
  const [row] = before
    ? await tx.update(turnAgendas).set(values).where(eq(turnAgendas.id, before.id)).returning({ id: turnAgendas.id, slug: turnAgendas.slug })
    : await tx.insert(turnAgendas).values({ ...values, ownerUserId: userId, slug: await newSlug(tx, name), createdAt: now }).returning({ id: turnAgendas.id, slug: turnAgendas.slug });
  await keepServices(tx, row!.id, services);
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: before ? 'turns.changed' : 'turns.opened', subjectType: TURN_SUBJECT, subjectId: row!.id, metadata: {} });
  return { slug: row!.slug, created: !before };
}
/** One that keeps its name keeps its place, so that whoever is choosing it at this moment does not lose it. */
async function keepServices(tx: Executor, agendaId: string, wanted: ReadonlyArray<{ name: string; minutes: number; priceMinor: number | null }>): Promise<void> {
  const left = [...(await servicesOf(tx, agendaId))];
  for (const [position, one] of wanted.entries()) {
    const at = left.findIndex(({ name }) => name === one.name);
    if (at < 0) await tx.insert(turnServices).values({ agendaId, ...one, position });
    else await tx.update(turnServices).set({ ...one, position }).where(eq(turnServices.id, left.splice(at, 1)[0]!.id));
  }
  if (left.length) await tx.delete(turnServices).where(inArray(turnServices.id, left.map(({ id }) => id)));
}

export async function pauseAgenda(tx: Executor, userId: string, open: boolean, now = new Date()): Promise<void> {
  const agenda = await mine(tx, userId);
  await tx.update(turnAgendas).set({ state: open ? 'open' : 'paused', updatedAt: now }).where(eq(turnAgendas.id, agenda.id));
}

/** "Pedir cuenta para reservar": for the shop that somebody plays jokes on. */
export async function askForAccount(tx: Executor, userId: string, on: boolean, now = new Date()): Promise<void> {
  const agenda = await mine(tx, userId);
  await tx.update(turnAgendas).set({ membersOnly: on, updatedAt: now }).where(eq(turnAgendas.id, agenda.id));
}

// The day ---------------------------------------------------------------------------
export type TurnState = 'booked' | 'came' | 'missed' | 'cancelled' | 'dropped';
export type TurnView = { id: string; kind: 'turn' | 'block'; startsAt: Date; endsAt: Date; service: string | null; priceMinor: number | null; who: string; phone: string; ask: string; state: TurnState; by: 'customer' | 'shop'; member: boolean; link: string };
const viewOf = (row: Booking): TurnView => ({
  id: row.id, kind: row.kind as TurnView['kind'], startsAt: row.startsAt, endsAt: row.endsAt, service: row.service, priceMinor: row.priceMinor, who: openWho(row.whoSealed), phone: openWho(row.phoneSealed), ask: openWho(row.askSealed),
  state: row.state as TurnState, by: row.by as TurnView['by'], member: row.customerUserId !== null, link: row.codeSealed ? slipUrl(openCode(row.codeSealed)) : '',
});
export type MyAgenda = { agenda: Agenda; url: string; place: string; timeZone: string; services: ServiceView[]; late: number; phone: string; refused: number };
export async function agendaOf(executor: Executor, userId: string, now = new Date()): Promise<MyAgenda | null> {
  const [row] = await executor.select({ agenda: turnAgendas, phone: userProfiles.whatsappE164 }).from(turnAgendas).leftJoin(userProfiles, eq(userProfiles.userId, turnAgendas.ownerUserId)).where(and(eq(turnAgendas.ownerUserId, userId), ne(turnAgendas.state, 'removed'))).limit(1);
  if (!row) return null;
  const [{ timeZone, place }, services, [refused]] = await Promise.all([clockOfPlace(executor, row.agenda.locationId), servicesOf(executor, row.agenda.id), executor.select({ n: count() }).from(turnRefusals).where(eq(turnRefusals.agendaId, row.agenda.id))]);
  return { agenda: row.agenda, url: agendaUrl(row.agenda.slug), place, timeZone, services, late: lateNow(row.agenda, timeZone, now), phone: row.phone ?? '', refused: Number(refused?.n ?? 0) };
}
/** What there is on one day, in the order of the clock. What was given back is not in the way. */
export async function dayOf(executor: Executor, { agenda, timeZone }: Pick<MyAgenda, 'agenda' | 'timeZone'>, day: string): Promise<TurnView[]> {
  const rows = await executor.select().from(turnBookings).where(and(eq(turnBookings.agendaId, agenda.id), gte(turnBookings.startsAt, instantOf(day, 0, timeZone)), lt(turnBookings.startsAt, instantOf(nextDay(day), 0, timeZone)), inArray(turnBookings.state, ['booked', 'came', 'missed']))).orderBy(asc(turnBookings.startsAt));
  return rows.map(viewOf);
}
/** How many turns each of the days to come has. */
export async function countDays(executor: Executor, { agenda, timeZone }: Pick<MyAgenda, 'agenda' | 'timeZone'>, now: Date): Promise<Array<{ day: string; turns: number }>> {
  const today = dayAt(now, timeZone);
  const rows = await executor.select({ startsAt: turnBookings.startsAt }).from(turnBookings).where(and(eq(turnBookings.agendaId, agenda.id), eq(turnBookings.kind, 'turn'), inArray(turnBookings.state, ['booked', 'came', 'missed']), gte(turnBookings.startsAt, instantOf(today, 0, timeZone))));
  const many = new Map<string, number>();
  for (const { startsAt } of rows) { const day = dayAt(startsAt, timeZone); many.set(day, (many.get(day) ?? 0) + 1); }
  // A few more than what can be booked: the shop writes further away by hand.
  const last = [...many.keys()].sort().at(-1) ?? today;
  const days = Math.max(R.daysAhead, Math.round((Date.parse(last) - Date.parse(today)) / 86_400_000) + 1);
  return Array.from({ length: days }, (_, i) => { const day = nextDay(today, i); return { day, turns: many.get(day) ?? 0 }; });
}

/** Somebody who called, or who is standing at the door. The shop may write outside its own hours, and not on top of another. */
export async function writeDown(tx: Executor, userId: string, input: { serviceId: string; startsAt: Date | null; who: unknown; phone: unknown }, now = new Date()): Promise<{ id: string; day: string }> {
  const agenda = await mine(tx, userId);
  const { timeZone, code, path } = await clockOfPlace(tx, agenda.locationId);
  const service = (await servicesOf(tx, agenda.id)).find(({ id }) => id === input.serviceId);
  if (!service) throw errors.validation('turns.error.service');
  const who = cleanPerson(input.who, R.whoMaxLength);
  if (!who) throw errors.validation('turns.error.who');
  const phone = normalizePhone(input.phone, await placePhonePrefix(tx, { code, path }));
  if (phone === null) throw errors.validation('turns.error.their_phone');
  if (!input.startsAt || input.startsAt.getTime() < now.getTime() - 12 * 60 * MINUTE || input.startsAt.getTime() > now.getTime() + 366 * 1440 * MINUTE) throw errors.validation('turns.error.hour');
  const endsAt = new Date(input.startsAt.getTime() + service.minutes * MINUTE);
  if ((await busyOf(tx, agenda.id, input.startsAt, endsAt)).length) throw errors.conflict('turns.error.busy');
  const slip = generateReadableCode(R.codeLength);
  const [row] = await tx.insert(turnBookings).values({
    agendaId: agenda.id, startsAt: input.startsAt, endsAt, service: service.name, priceMinor: service.priceMinor, whoSealed: sealWho(who), phoneSealed: phone ? sealWho(phone) : null, phoneMark: phone ? phoneMark(phone) : null, by: 'shop', codeHash: codeHash(slip), codeSealed: sealCode(slip), createdAt: now,
  }).returning({ id: turnBookings.id });
  return { id: row!.id, day: dayAt(input.startsAt, timeZone) };
}

/** "No atiendo de 2 a 4", or the whole day. Whoever already had a turn keeps it until the shop tells them. */
export async function closeTime(tx: Executor, userId: string, input: { day: string; from: number; to: number }): Promise<{ inside: number }> {
  const agenda = await mine(tx, userId);
  const { timeZone } = await clockOfPlace(tx, agenda.locationId);
  if (!DATE.test(input.day) || !(input.from >= 0 && input.to <= 1440 && input.from < input.to)) throw errors.validation('turns.error.hour');
  const [startsAt, endsAt] = [instantOf(input.day, input.from, timeZone), instantOf(input.day, input.to, timeZone)];
  await tx.insert(turnBookings).values({ agendaId: agenda.id, kind: 'block', startsAt, endsAt, by: 'shop' });
  const [inside] = await tx.select({ n: count() }).from(turnBookings).where(and(eq(turnBookings.agendaId, agenda.id), eq(turnBookings.kind, 'turn'), eq(turnBookings.state, 'booked'), lt(turnBookings.startsAt, endsAt), gt(turnBookings.endsAt, startsAt)));
  return { inside: Number(inside!.n) };
}
/** "2026-12-28". Matches a day written like that; rejects "28/12". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24 */
export const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function mineOf(tx: Executor, userId: string, id: string): Promise<{ agenda: Agenda; row: Booking; timeZone: string }> {
  const agenda = await mine(tx, userId);
  const [row] = await tx.select().from(turnBookings).where(and(sql`${turnBookings.id}::text = ${id}`, eq(turnBookings.agendaId, agenda.id))).limit(1).for('update');
  if (!row) throw errors.notFound('turn');
  return { agenda, row, timeZone: (await clockOfPlace(tx, agenda.locationId)).timeZone };
}
/** The shop cannot attend. Whoever has an account is told at once; the shop writes to the others. */
export async function cancelTurn(tx: Executor, userId: string, id: string): Promise<{ told: boolean; day: string }> {
  const { agenda, row, timeZone } = await mineOf(tx, userId, id);
  const day = dayAt(row.startsAt, timeZone);
  if (row.kind === 'block') { await tx.delete(turnBookings).where(eq(turnBookings.id, row.id)); return { told: true, day }; }
  if (row.state !== 'booked') throw errors.conflict('turns.error.changed');
  await tx.update(turnBookings).set({ state: 'cancelled' }).where(eq(turnBookings.id, row.id));
  return { told: await tellCustomers(tx, agenda, [row], 'cancelled', timeZone, `cancelled:${row.id}`) > 0, day };
}
export async function markTurn(tx: Executor, userId: string, id: string, state: 'booked' | 'came' | 'missed'): Promise<{ day: string }> {
  const { agenda, row, timeZone } = await mineOf(tx, userId, id);
  if (row.kind !== 'turn' || !['booked', 'came', 'missed'].includes(row.state)) throw errors.conflict('turns.error.changed');
  // Its time was free while they had not come, and somebody may have taken it.
  if (state !== 'missed' && row.state === 'missed' && (await busyOf(tx, agenda.id, row.startsAt, row.endsAt, row.id)).length) throw errors.conflict('turns.error.busy');
  await tx.update(turnBookings).set({ state }).where(eq(turnBookings.id, row.id));
  return { day: dayAt(row.startsAt, timeZone) };
}
/** "Voy 20 minutos atrasado." It shows on the slip of everybody who is still to come today, and rings for whoever has an account. */
export async function runLate(tx: Executor, userId: string, minutes: number, now = new Date()): Promise<{ waiting: number }> {
  if (minutes !== 0 && !(R.late as readonly number[]).includes(minutes)) throw errors.validation('turns.error.hour');
  const agenda = await mine(tx, userId);
  const { timeZone } = await clockOfPlace(tx, agenda.locationId);
  const today = dayAt(now, timeZone);
  await tx.update(turnAgendas).set({ lateMinutes: minutes, lateOn: today }).where(eq(turnAgendas.id, agenda.id));
  const rest = await tx.select().from(turnBookings).where(and(eq(turnBookings.agendaId, agenda.id), eq(turnBookings.kind, 'turn'), eq(turnBookings.state, 'booked'), gt(turnBookings.startsAt, now), lt(turnBookings.startsAt, instantOf(nextDay(today), 0, timeZone))));
  if (minutes) await tellCustomers(tx, agenda, rest, 'late', timeZone, `late:${today}:${minutes}`, { minutes });
  return { waiting: rest.length };
}
/** Somebody who books and never comes, or who bothers. They are not told: their next attempt says to write to the shop. */
export async function refusePhone(tx: Executor, userId: string, id: string): Promise<void> {
  const { agenda, row } = await mineOf(tx, userId, id);
  if (!row.phoneMark) throw errors.validation('turns.error.their_phone');
  await tx.insert(turnRefusals).values({ agendaId: agenda.id, phoneMark: row.phoneMark }).onConflictDoNothing();
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'turns.refused', subjectType: TURN_SUBJECT, subjectId: agenda.id, metadata: {} });
}

/** All of them at once: of each number there is only a mark, so the page cannot say which is which. */
export async function acceptAll(tx: Executor, userId: string): Promise<void> {
  const agenda = await mine(tx, userId);
  await tx.delete(turnRefusals).where(eq(turnRefusals.agendaId, agenda.id));
}

export async function tellCustomers(tx: Executor, agenda: Pick<Agenda, 'id' | 'name'>, rows: readonly Booking[], about: 'cancelled' | 'late' | 'tomorrow' | 'soon', timeZone: string, once: string, more: Record<string, number> = {}): Promise<number> {
  const known = rows.filter((row): row is Booking & { customerUserId: string } => row.customerUserId !== null);
  return notify(tx, await Promise.all(known.map(async (row) => ({
    userId: row.customerUserId, category: 'turns' as const, type: `turns.${about}`, titleKey: `turns.notify.${about}`, bodyKey: `turns.notify.${about}_body`, params: { shop: agenda.name, service: row.service ?? '', ...(await when(tx, row.customerUserId, row.startsAt, timeZone)), ...more },
    href: TURN_PAGE, dedupeKey: `turns:${once}:${row.id}`, subjectId: agenda.id,
  }))));
}
/** Without the name of who it was: a telephone on a counter is read by whoever passes. */
export async function tellShop(tx: Executor, agenda: Pick<Agenda, 'id' | 'ownerUserId'>, row: Pick<Booking, 'id' | 'startsAt' | 'service'>, about: 'new' | 'moved' | 'dropped', timeZone: string): Promise<void> {
  await notify(tx, [{ userId: agenda.ownerUserId, category: 'turns', type: `turns.${about}`, titleKey: `turns.notify.${about}`, bodyKey: `turns.notify.${about}_body`, params: { service: row.service ?? '', ...(await when(tx, agenda.ownerUserId, row.startsAt, timeZone)) }, href: `${TURN_BOOK}?d=${dayAt(row.startsAt, timeZone)}#${row.id}`, dedupeKey: `turns:${about}:${row.id}:${row.startsAt.getTime()}`, subjectId: agenda.id }]);
}
export { BUSY };
