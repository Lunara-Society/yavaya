import 'server-only';
import { and, asc, eq, gt, inArray, lt, ne } from 'drizzle-orm';
import { TURN_RULES as R } from '@/config/business-rules';
import { serverEnv } from '@/config/env';
import { isLocale, type Locale } from '@/i18n/config';
import type { Executor } from '@/server/db/client';
import { locations, turnAgendas, turnBookings, turnServices, users } from '@/server/db/schema';
import { DomainError } from '@/server/errors';
import { sayHour } from '@/server/domains/near/hour';
import { townOf } from '@/server/domains/today/service';
import { signalHash } from '@/server/security/crypto';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { siteUrl } from '@/server/seo';
import { instantToWallTime, wallTimeToInstant } from '@/server/time/zoned';
import { intlLocale } from '@/ui/mercadito/format';
import { clockOf, gaps, type Span } from '@/ui/turns/times';

/**
 * "Reserva tu turno" (docs/TURNS.md). What the shop's side (shop.ts), the side of whoever books (customer.ts) and the clock
 * (clock.ts) share. Who booked is sealed: the shop reads it, whoever has the slip of paper reads it, and nobody else.
 */
export const [MINUTE, HOUR, DAY] = [60_000, 3_600_000, 86_400_000];
const QUARTER = 15 * MINUTE;
export const TURN_TRADES = ['barber', 'hair', 'nails', 'beauty', 'mechanic', 'moto', 'repair', 'tailor', 'classes', 'photo', 'pets', 'other'] as const;
export type TurnTrade = (typeof TURN_TRADES)[number];
export const isTrade = (value: unknown): value is TurnTrade => TURN_TRADES.some((trade) => trade === value);
export const TURN_PAGE = '/turno';
export const TURN_BOOK = '/turno/agenda';
export const TURN_SUBJECT = 'turn_agenda';

const keys = () => { const env = serverEnv(); return [usableKey(env.ROXI_KEY), usableKey(env.ROXI_KEY_PREVIOUS)] as const; };
export const turnsAvailable = (): boolean => keys()[0] !== null;
const [WHO, CODE, PHONE] = ['turns.who', 'turns.code', 'turns.phone'];
const put = (purpose: string, text: string): string => { const [key] = keys(); if (!key) throw new DomainError('integration_unconfigured', 'turns.error.unavailable'); return seal(key, purpose, text); };
const take = (purpose: string, text: string | null): string => { if (!text) return ''; try { return unsealAny([...keys()], purpose, text); } catch { return ''; } };
export const sealWho = (text: string): string => put(WHO, text);
export const openWho = (text: string | null): string => take(WHO, text);
export const sealCode = (code: string): string => put(CODE, code);
export const openCode = (text: string | null): string => take(CODE, text);
/** Anything that is not a letter or a digit: what people put in the middle. Matches the "-" of "K7MT-R4QX"; rejects "K7". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5EA-Z0-9%5D%2B */
const BETWEEN = /[^A-Z0-9]+/g;
export const cleanCode = (code: string): string => code.toUpperCase().replace(BETWEEN, '').slice(0, R.codeLength + 1);
export const codeHash = (code: string): string => signalHash(CODE, cleanCode(code));
export const phoneMark = (digits: string): string => signalHash(PHONE, digits);
export const slipUrl = (code: string): string => `${siteUrl()}${TURN_PAGE}/t/${code}`;
export const agendaUrl = (slug: string): string => `${siteUrl()}${TURN_PAGE}/${slug}`;

/** Any run of spaces or new lines, to make one space of it. Matches "a  b"; rejects "ab". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cs%2B */
const SPACES = /\s+/g;
export const line = (value: unknown, longest: number): string => (typeof value === 'string' ? value.normalize('NFC').replace(SPACES, ' ').trim().slice(0, longest) : '');

export type Agenda = typeof turnAgendas.$inferSelect;
export type Booking = typeof turnBookings.$inferSelect;
export type ServiceView = { id: string; name: string; minutes: number; priceMinor: number | null };
export const servicesOf = (executor: Executor, agendaId: string): Promise<ServiceView[]> =>
  executor.select({ id: turnServices.id, name: turnServices.name, minutes: turnServices.minutes, priceMinor: turnServices.priceMinor }).from(turnServices).where(eq(turnServices.agendaId, agendaId)).orderBy(asc(turnServices.position));

/** The clock of the street where the shop is, whoever looks and from wherever. */
export async function clockOfPlace(executor: Executor, locationId: string): Promise<{ timeZone: string; place: string; code: string; path: string[] }> {
  const town = await townOf(executor, locationId);
  if (town) return { timeZone: town.timeZone, place: town.name, code: town.code, path: town.path };
  const [row] = await executor.select({ name: locations.name, code: locations.code, path: locations.path }).from(locations).where(eq(locations.id, locationId)).limit(1);
  return { timeZone: 'America/Managua', place: row?.name ?? '', code: row?.code ?? '', path: row?.path ?? [] };
}
export const dayAt = (at: Date, timeZone: string): string => instantToWallTime(at, timeZone).slice(0, 10);
/** Midnight of a day in that place. Counted from noon, a day of 23 hours is still a day. */
export const nextDay = (day: string, many = 1): string => new Date(Date.parse(`${day}T12:00:00Z`) + many * DAY).toISOString().slice(0, 10);
export const weekday = (day: string): number => new Date(`${day}T12:00:00Z`).getUTCDay();
export function instantOf(day: string, minutes: number, timeZone: string): Date {
  // "24:00" is the midnight of the next day.
  return minutes >= DAY / MINUTE ? wallTimeToInstant(`${nextDay(day)}T00:00`, timeZone)! : wallTimeToInstant(`${day}T${clockOf(minutes)}`, timeZone)!;
}
/** What a person reads on a notice: "sábado 28" and "10:00 am". */
export const sayDay = (at: Date, timeZone: string, locale: string): string => at.toLocaleDateString(intlLocale(locale as Locale), { timeZone, weekday: 'long', day: 'numeric' });
export async function when(executor: Executor, userId: string, at: Date, timeZone: string): Promise<{ day: string; hour: string }> {
  const [row] = await executor.select({ locale: users.locale }).from(users).where(eq(users.id, userId)).limit(1);
  const locale: Locale = row && isLocale(row.locale) ? row.locale : 'es';
  return { day: sayDay(at, timeZone, locale), hour: sayHour(at, timeZone, intlLocale(locale)) };
}

/** What takes the place of somebody else. A turn given back, cancelled or not honoured leaves its time free. */
export const BUSY = ['booked', 'came'] as const;
export const busyOf = (executor: Executor, agendaId: string, from: Date, to: Date, except?: string) =>
  executor.select({ startsAt: turnBookings.startsAt, endsAt: turnBookings.endsAt }).from(turnBookings).where(and(
    eq(turnBookings.agendaId, agendaId), inArray(turnBookings.state, [...BUSY]), lt(turnBookings.startsAt, to), gt(turnBookings.endsAt, from), except ? ne(turnBookings.id, except) : undefined,
  ));

export type FreeDay = { day: string; /** Milliseconds, so that any telephone can work with them. */ free: Span[]; /** The hours of that day, to draw them. */ open: Span[] };
/** The days that can be booked, with what is left of each. */
export async function freeDays(executor: Executor, agenda: Agenda, timeZone: string, now: Date, { except, lead = R.leadMinutes }: { except?: string; lead?: number } = {}): Promise<FreeDay[]> {
  const today = dayAt(now, timeZone);
  const last = nextDay(today, R.daysAhead);
  const busy = (await busyOf(executor, agenda.id, now, instantOf(last, 0, timeZone), except)).map(({ startsAt, endsAt }): Span => [startsAt.getTime(), endsAt.getTime()]);
    // On the quarter of an hour, or the first time offered would be 10:07. Every zone here is whole hours or halves from UTC.
  const first = lead ? Math.ceil((now.getTime() + lead * MINUTE) / QUARTER) * QUARTER : now.getTime();
  return Array.from({ length: R.daysAhead }, (_, i) => {
    const day = nextDay(today, i);
    const open = (agenda.week[weekday(day)] ?? []).map(([from, to]): Span => [instantOf(day, from, timeZone).getTime(), instantOf(day, to, timeZone).getTime()]);
    return { day, open, free: agenda.state === 'open' ? gaps(open, [[0, first], ...busy]) : [] };
  });
}

/** "Voy atrasado", only on the day that it was said. */
export const lateNow = (agenda: Pick<Agenda, 'lateMinutes' | 'lateOn'>, timeZone: string, now: Date): number => (agenda.lateOn === dayAt(now, timeZone) ? agenda.lateMinutes : 0);
