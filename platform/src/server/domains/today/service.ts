import 'server-only';
import { and, count, desc, eq, gt, inArray, lt, ne, sql } from 'drizzle-orm';
import { TODAY_RULES } from '@/config/business-rules';
import type { Database, Executor } from '@/server/db/client';
import { locations, tickets, todayEars, todayNotices, userProfiles, users } from '@/server/db/schema';
import { DomainError, errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { OPEN_TICKET_STATUSES } from '@/server/domains/moderation/tickets';
import { notify } from '@/server/domains/notifications/service';
import { sayHour } from '@/server/domains/near/hour';
import { check } from '@/server/domains/roxi/writing/scam';
import { apart } from '@/server/domains/safety/blocks';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { formatLocalPrice } from '@/ui/mercadito/format';

/**
 * "Hoy cerca de ti" (docs/TODAY.md): work for a few hours ("chambita") and food left at the end of the day. Whoever asked to
 * be told in that town is rung at once; the notice goes by itself at the hour that its author said. Yavaya takes no part in
 * the agreement: the two talk on WhatsApp.
 */
export const TODAY_KINDS = ['work', 'food'] as const;
export type TodayKind = (typeof TODAY_KINDS)[number];
export const isTodayKind = (value: unknown): value is TodayKind => TODAY_KINDS.some((kind) => kind === value);
/** What a neighbour may ask to be told of: also of a sack to share between several (docs/TOGETHER.md). */
export type EarKind = TodayKind | 'share';
const SUBJECT = 'today_notice';
const HREF = '/hoy';
/** A notice is of a town: a whole country is nobody's corner. */
const TOWNS = ['city', 'town', 'village', 'neighborhood'];
/** Whoever pays asks for no money, no code and no details: with one of these it is not published, whatever else it says. */
export const NEVER = ['code', 'secret', 'pay_first', 'asks_money', 'short_link'];
const [MINUTE, HOUR] = [60_000, 3_600_000];

/** Any run of spaces or new lines, to make one space of it. Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cs%2B */
const SPACES = /\s+/g;
export const line = (value: unknown, longest: number): string => (typeof value === 'string' ? value.replace(SPACES, ' ').trim().slice(0, longest) : '');

export type Place = { id: string; code: string; name: string; path: string[]; currency: string | null; timeZone: string };
export async function townOf(executor: Executor, locationId: string): Promise<Place | null> {
  const [row] = await executor.select({ id: locations.id, code: locations.code, name: locations.name, path: locations.path, level: locations.level, active: locations.isActive }).from(locations).where(sql`${locations.id}::text = ${locationId}`).limit(1);
  if (!row?.active || !TOWNS.includes(row.level)) return null;
  const [country] = await executor.select({ currency: locations.currencyCode, timeZone: locations.timezone, supported: locations.isSupportedMarket }).from(locations).where(and(inArray(locations.code, row.path), eq(locations.level, 'country'))).limit(1);
  return country?.supported ? { id: row.id, code: row.code, name: row.name, path: row.path, currency: country.currency, timeZone: country.timeZone ?? 'America/Managua' } : null;
}

export type NewNotice = { kind: unknown; title: unknown; detail?: unknown; amountMinor: number | null; locationId: string; corner?: unknown; untilAt: Date | null };
export async function publishToday(tx: Executor, userId: string, input: NewNotice, now = new Date()): Promise<{ id: string; told: number }> {
  // Two telephones of the same person do not pass the limit together.
  const [author] = await tx.select({ status: users.status, phone: userProfiles.whatsappE164 }).from(users).leftJoin(userProfiles, eq(userProfiles.userId, users.id)).where(eq(users.id, userId)).limit(1).for('update', { of: users });
  if (author?.status === 'pending_verification') throw new DomainError('forbidden', 'today.error.verify_email');
  if (author?.status !== 'active') throw new DomainError('forbidden', 'today.error.account');
  if (!author.phone) throw errors.validation('today.error.phone');
  if (!isTodayKind(input.kind)) throw errors.validation('today.error.kind');
  const title = line(input.title, TODAY_RULES.titleMaxLength);
  if (title.length < TODAY_RULES.titleMinLength) throw errors.validation('today.error.title');
  const [detail, corner] = [line(input.detail, TODAY_RULES.detailMaxLength), line(input.corner, TODAY_RULES.cornerMaxLength)];
  if (!input.amountMinor || input.amountMinor <= 0) throw errors.validation(`today.error.amount_${input.kind}`);
  const place = await townOf(tx, input.locationId);
  if (!place?.currency) throw errors.validation('today.error.place');
  const minutes = ((input.untilAt?.getTime() ?? 0) - now.getTime()) / MINUTE;
  if (!input.untilAt || minutes < TODAY_RULES.shortestMinutes || minutes > TODAY_RULES.longestHours * 60) throw errors.validation('today.error.until', { hours: TODAY_RULES.longestHours });
  const looks = check([title, detail, corner].join('. '));
  if (looks.level === 'stop' || looks.site || looks.signs.some((sign) => NEVER.includes(sign))) throw errors.validation('today.error.scam');
  const [open] = await tx.select({ n: count() }).from(todayNotices).where(and(eq(todayNotices.authorUserId, userId), eq(todayNotices.state, 'open'), gt(todayNotices.untilAt, now)));
  if (Number(open?.n ?? 0) >= TODAY_RULES.openPerMember) throw errors.conflict('today.error.many', { n: TODAY_RULES.openPerMember });

  const [row] = await tx.insert(todayNotices).values({ authorUserId: userId, kind: input.kind, title, detail: detail || null, corner: corner || null, amountMinor: input.amountMinor, currencyCode: place.currency, locationId: place.id, untilAt: input.untilAt, createdAt: now }).returning({ id: todayNotices.id });
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'today.published', subjectType: SUBJECT, subjectId: row!.id, metadata: { kind: input.kind } });
  const told = await ringNeighbours(tx, { id: row!.id, kind: input.kind, title, amount: formatLocalPrice(input.amountMinor, place.currency, 'es'), hour: sayHour(input.untilAt, place.timeZone), place, authorId: userId });
  if (told) await tx.update(todayNotices).set({ told }).where(eq(todayNotices.id, row!.id));
  return { id: row!.id, told };
}

/** Who asked to be told of this, there, and has not been told of too much today: of a notice, or of a sack to share (docs/TOGETHER.md). */
export async function whoAsked(tx: Executor, { kind, place, authorId, most }: { kind: EarKind; place: Place; authorId: string; most: number }): Promise<string[]> {
  const near = await tx
    .selectDistinct({ userId: todayEars.userId })
    .from(todayEars)
    .innerJoin(locations, eq(locations.id, todayEars.locationId))
    .innerJoin(users, eq(users.id, todayEars.userId))
    .where(and(
      eq(todayEars.kind, kind), ne(todayEars.userId, authorId), eq(users.status, 'active'), apart(authorId, todayEars.userId),
      // The town itself, a village of theirs whose town it is, or the town of the village that they said.
      sql`(${locations.code} = ${place.code} or ${locations.code} = any(${sql.param(place.path)}::text[]) or ${place.code} = any(${locations.path}))`,
    ))
    .limit(most);
  const ready: string[] = [];
  for (const { userId } of near) if ((await consumeRateLimit(tx, RATE_LIMITS.todayTold, userId)).allowed) ready.push(userId);
  return ready;
}

async function ringNeighbours(tx: Executor, notice: { id: string; kind: TodayKind; title: string; amount: string; hour: string; place: Place; authorId: string }): Promise<number> {
  const { place } = notice;
  const ready = await whoAsked(tx, { kind: notice.kind, place, authorId: notice.authorId, most: TODAY_RULES.toldPerNotice });
  if (!ready.length) return 0;
  return notify(tx, ready.map((userId) => ({ userId, category: 'today' as const, type: `today.${notice.kind}`, titleKey: `today.notify.${notice.kind}`, bodyKey: 'today.notify.body', params: { title: notice.title, amount: notice.amount, place: place.name, hour: notice.hour }, href: `${HREF}#${notice.id}`, dedupeKey: `today:${notice.id}`, subjectId: notice.id })));
}

/** Somebody took it, or there is nothing left. */
export async function closeToday(tx: Executor, userId: string, id: string): Promise<void> {
  const [row] = await tx.update(todayNotices).set({ state: 'done' }).where(and(sql`${todayNotices.id}::text = ${id}`, eq(todayNotices.authorUserId, userId), eq(todayNotices.state, 'open'))).returning({ id: todayNotices.id });
  if (!row) throw errors.notFound(SUBJECT);
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'today.closed', subjectType: SUBJECT, subjectId: row.id, metadata: {} });
}

export type NoticeView = { id: string; kind: TodayKind; title: string; detail: string | null; corner: string | null; amountMinor: number; currency: string; place: string; startedAt: Date; untilAt: Date; own: boolean; author: { name: string; verified: boolean; since: Date }; /** Only for somebody with an account. */ phone: string | null };
/** What is open now: in this town and its villages, or in the whole country. */
export async function listToday(executor: Executor, { viewerId, placeCode, kind, now = new Date() }: { viewerId: string | null; placeCode?: string; kind?: TodayKind; now?: Date }): Promise<NoticeView[]> {
  const rows = await executor
    .select({
      id: todayNotices.id, kind: todayNotices.kind, title: todayNotices.title, detail: todayNotices.detail, corner: todayNotices.corner, amountMinor: todayNotices.amountMinor, currency: todayNotices.currencyCode, place: locations.name,
      startedAt: todayNotices.createdAt, untilAt: todayNotices.untilAt, authorId: todayNotices.authorUserId, name: users.displayName, verifiedAt: users.identityVerifiedAt, since: users.createdAt, phone: userProfiles.whatsappE164,
    })
    .from(todayNotices)
    .innerJoin(locations, eq(locations.id, todayNotices.locationId))
    .innerJoin(users, eq(users.id, todayNotices.authorUserId))
    .leftJoin(userProfiles, eq(userProfiles.userId, todayNotices.authorUserId))
    .where(and(
      eq(todayNotices.state, 'open'), gt(todayNotices.untilAt, now), eq(users.status, 'active'), kind ? eq(todayNotices.kind, kind) : undefined,
      placeCode ? sql`(${locations.code} = ${placeCode} or ${placeCode} = any(${locations.path}))` : undefined, viewerId ? apart(viewerId, todayNotices.authorUserId) : undefined,
    ))
    .orderBy(desc(todayNotices.createdAt))
    .limit(TODAY_RULES.shown);
  return rows.map(({ authorId, name, verifiedAt, since, phone, kind: of, ...row }) => ({ ...row, kind: of as TodayKind, own: authorId === viewerId, author: { name, verified: verifiedAt !== null, since }, phone: viewerId ? phone : null }));
}

export type Ear<Kind extends EarKind = TodayKind> = { kind: Kind; locationId: string; place: string };
export async function earsOf<Kind extends EarKind = TodayKind>(executor: Executor, userId: string, kinds: readonly Kind[] = TODAY_KINDS as readonly EarKind[] as readonly Kind[]): Promise<Array<Ear<Kind>>> {
  return (await executor.select({ kind: todayEars.kind, locationId: todayEars.locationId, place: locations.name }).from(todayEars).innerJoin(locations, eq(locations.id, todayEars.locationId)).where(and(eq(todayEars.userId, userId), inArray(todayEars.kind, [...kinds]))).orderBy(todayEars.createdAt)).map((row) => ({ ...row, kind: row.kind as Kind }));
}
/** "Avísame cuando haya": of one thing, in one town. */
export async function setEar(tx: Executor, userId: string, { kind, locationId, on, kinds = TODAY_KINDS }: { kind: unknown; locationId: string; on: boolean; kinds?: readonly EarKind[] }): Promise<void> {
  const of = kinds.find((one) => one === kind);
  if (!of) throw errors.validation('today.error.kind');
  if (!on) { await tx.delete(todayEars).where(and(eq(todayEars.userId, userId), eq(todayEars.kind, of), sql`${todayEars.locationId}::text = ${locationId}`)); return; }
  const place = await townOf(tx, locationId);
  if (!place) throw errors.validation('today.error.place');
  if ((await earsOf(tx, userId, kinds)).length >= TODAY_RULES.placesPerMember) throw errors.conflict('today.error.ears', { n: TODAY_RULES.placesPerMember });
  await tx.insert(todayEars).values({ userId, kind: of, locationId: place.id }).onConflictDoNothing();
}

/** Nothing is left of a notice two days after its hour, unless somebody is still looking at a report of it. */
export async function todayUpkeep(database: Database, now = new Date()): Promise<{ erased: number }> {
  const gone = await database
    .delete(todayNotices)
    .where(and(
      lt(todayNotices.untilAt, new Date(now.getTime() - TODAY_RULES.keepHours * HOUR)),
      sql`not exists (select 1 from ${tickets} t where t.subject_type = ${SUBJECT} and t.subject_id = ${todayNotices.id}::text and t.status in ${[...OPEN_TICKET_STATUSES]})`,
    ))
    .returning({ id: todayNotices.id });
  return { erased: gone.length };
}
