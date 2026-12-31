import 'server-only';
import { and, asc, count, desc, eq, gt, inArray, lt, lte, ne, sql } from 'drizzle-orm';
import { TOGETHER_RULES as R } from '@/config/business-rules';
import type { Database, Executor } from '@/server/db/client';
import { locations, sharedBuyPeople, sharedBuys, tickets, userProfiles, users } from '@/server/db/schema';
import { DomainError, errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { OPEN_TICKET_STATUSES } from '@/server/domains/moderation/tickets';
import { notify } from '@/server/domains/notifications/service';
import { check } from '@/server/domains/roxi/writing/scam';
import { apart, areBlocked } from '@/server/domains/safety/blocks';
import { line, NEVER, townOf, whoAsked } from '@/server/domains/today/service';
import { instantToWallTime, wallTimeToInstant } from '@/server/time/zoned';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { costOf, isShared } from './parts';

/**
 * "Compremos juntos" (docs/TOGETHER.md): a whole sack costs less by the pound than ten small bags. Somebody says what, what
 * it costs and into how many parts; the neighbours take parts until none is left, and then they agree on WhatsApp. Yavaya
 * neither buys nor holds anybody's money.
 */
export const SHARE = 'share' as const;
export const TOGETHER_SUBJECT = 'shared_buy';
export const TOGETHER_PAGE = '/juntos';
const DAY = 86_400_000;
/** Still going on: somebody waits for it. */
const ALIVE = ['open', 'full'] as const;

type Buy = typeof sharedBuys.$inferSelect;
type News = 'near' | 'joined' | 'left' | 'full' | 'off' | 'missed';

/** Who may take part, with a telephone that the others can write to. Locks the row: two telephones do not pass a limit together. */
async function able(tx: Executor, userId: string): Promise<{ name: string }> {
  const [who] = await tx.select({ status: users.status, name: users.displayName, phone: userProfiles.whatsappE164 }).from(users).leftJoin(userProfiles, eq(userProfiles.userId, users.id)).where(eq(users.id, userId)).limit(1).for('update', { of: users });
  if (who?.status === 'pending_verification') throw new DomainError('forbidden', 'together.error.verify_email');
  if (who?.status !== 'active') throw new DomainError('forbidden', 'together.error.account');
  if (!who.phone) throw errors.validation('together.error.phone');
  return { name: who.name };
}
const locked = async (tx: Executor, id: string): Promise<Buy | undefined> => (await tx.select().from(sharedBuys).where(sql`${sharedBuys.id}::text = ${id}`).limit(1).for('update'))[0];
const peopleOf = (tx: Executor, buyId: string) => tx.select().from(sharedBuyPeople).where(eq(sharedBuyPeople.buyId, buyId)).orderBy(asc(sharedBuyPeople.createdAt));
const taken = (buy: Pick<Buy, 'mine'>, people: ReadonlyArray<{ parts: number }>): number => people.reduce((sum, { parts }) => sum + parts, buy.mine);

const tell = (tx: Executor, buy: Buy, who: readonly string[], news: News, params: Record<string, string | number>, once: string): Promise<number> =>
  notify(tx, who.map((userId) => ({ userId, category: 'together' as const, type: `together.${news}`, titleKey: `together.notify.${news}`, bodyKey: `together.notify.${news}_body`, params: { title: buy.title, ...params }, href: `${TOGETHER_PAGE}#${buy.id}`, dedupeKey: `together:${news}:${buy.id}:${once}`, subjectId: buy.id })));

export type NewBuy = { title: unknown; detail?: unknown; corner?: unknown; totalMinor: number | null; parts: number; mine: number; locationId: string; days: number };
export async function startBuy(tx: Executor, userId: string, input: NewBuy, now = new Date()): Promise<{ id: string; told: number }> {
  await able(tx, userId);
  const title = line(input.title, R.titleMaxLength);
  if (title.length < R.titleMinLength) throw errors.validation('together.error.title');
  const [detail, corner] = [line(input.detail, R.detailMaxLength), line(input.corner, R.cornerMaxLength)];
  if (!input.totalMinor || input.totalMinor <= 0) throw errors.validation('together.error.total');
  const { parts, mine, days } = input;
  if (!Number.isInteger(parts) || parts < R.partsMin || parts > R.partsMax) throw errors.validation('together.error.parts', { min: R.partsMin, max: R.partsMax });
  if (!Number.isInteger(mine) || mine < 1 || mine >= parts) throw errors.validation('together.error.mine');
  const place = await townOf(tx, input.locationId);
  if (!place?.currency) throw errors.validation('together.error.place');
  if (!R.days.some((many) => many === days)) throw errors.validation('together.error.days');
  const all = [title, detail, corner].join('. ');
  if (!isShared(all)) throw errors.validation('together.error.medicine');
  const looks = check(all);
  if (looks.level === 'stop' || looks.site || looks.signs.some((sign) => NEVER.includes(sign))) throw errors.validation('together.error.scam');
  const [open] = await tx.select({ n: count() }).from(sharedBuys).where(and(eq(sharedBuys.ownerUserId, userId), inArray(sharedBuys.state, [...ALIVE]), gt(sharedBuys.untilAt, now)));
  if (Number(open?.n ?? 0) >= R.openPerMember) throw errors.conflict('together.error.many', { n: R.openPerMember });
  // Until the last minute of that day, by the clock of that town.
  const untilAt = wallTimeToInstant(`${instantToWallTime(new Date(now.getTime() + days * DAY), place.timeZone).slice(0, 10)}T23:59`, place.timeZone) ?? new Date(now.getTime() + days * DAY);

  const [buy] = await tx.insert(sharedBuys).values({ ownerUserId: userId, title, detail: detail || null, corner: corner || null, totalMinor: input.totalMinor, currencyCode: place.currency, parts, mine, locationId: place.id, untilAt, createdAt: now }).returning();
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'together.started', subjectType: TOGETHER_SUBJECT, subjectId: buy!.id, metadata: { parts, mine } });
  const near = await whoAsked(tx, { kind: SHARE, place, authorId: userId, most: R.toldPerNotice });
  const told = near.length ? await tell(tx, buy!, near, 'near', { amount: formatLocalPrice(costOf(buy!.totalMinor, parts), place.currency, 'es'), place: place.name, n: parts - mine }, 'new') : 0;
  if (told) await tx.update(sharedBuys).set({ told }).where(eq(sharedBuys.id, buy!.id));
  return { id: buy!.id, told };
}

/** Nobody else fits: everybody hears it, and now they agree on how. */
async function filled(tx: Executor, buy: Buy, people: ReadonlyArray<{ userId: string; parts: number }>, at: number): Promise<void> {
  await tx.update(sharedBuys).set({ state: 'full' }).where(eq(sharedBuys.id, buy.id));
  await tell(tx, buy, [buy.ownerUserId, ...people.map(({ userId }) => userId)], 'full', {}, String(at));
}

/** Takes parts, or changes how many. */
export async function joinBuy(tx: Executor, userId: string, id: string, parts: number, now = new Date()): Promise<{ full: boolean }> {
  const { name } = await able(tx, userId);
  const buy = await locked(tx, id);
  if (!buy || buy.ownerUserId === userId || (await areBlocked(tx, userId, buy.ownerUserId))) throw errors.notFound(TOGETHER_SUBJECT);
  if (!ALIVE.some((state) => state === buy.state) || buy.untilAt <= now) throw errors.conflict('together.error.closed');
  if (!Number.isInteger(parts) || parts < 1) throw errors.validation('together.error.how_many');
  const people = await peopleOf(tx, buy.id);
  const before = people.find((one) => one.userId === userId);
  const others = people.filter((one) => one.userId !== userId);
  const left = buy.parts - taken(buy, others);
  if (parts > left) throw errors.conflict(left ? 'together.error.left' : 'together.error.none_left', { n: left });
  if (before?.parts === parts) return { full: buy.state === 'full' };
  if (!before) {
    const [mine] = await tx.select({ n: count() }).from(sharedBuyPeople).innerJoin(sharedBuys, eq(sharedBuys.id, sharedBuyPeople.buyId)).where(and(eq(sharedBuyPeople.userId, userId), inArray(sharedBuys.state, [...ALIVE]), gt(sharedBuys.untilAt, now)));
    if (Number(mine?.n ?? 0) >= R.joinedPerMember) throw errors.conflict('together.error.joined', { n: R.joinedPerMember });
  }
  await tx.insert(sharedBuyPeople).values({ buyId: buy.id, userId, parts, createdAt: now }).onConflictDoUpdate({ target: [sharedBuyPeople.buyId, sharedBuyPeople.userId], set: { parts } });
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'together.joined', subjectType: TOGETHER_SUBJECT, subjectId: buy.id, metadata: { parts } });
  const still = left - parts;
  if (!still) { await filled(tx, buy, [...others, { userId, parts }], now.getTime()); return { full: true }; }
  if (buy.state === 'full') await tx.update(sharedBuys).set({ state: 'open' }).where(eq(sharedBuys.id, buy.id));
  await tell(tx, buy, [buy.ownerUserId], 'joined', { name, parts, n: still }, `${userId}:${now.getTime()}`);
  return { full: false };
}

/** Gives the parts back, for somebody else. */
export async function leaveBuy(tx: Executor, userId: string, id: string, now = new Date()): Promise<void> {
  const buy = await locked(tx, id);
  const [gone] = buy ? await tx.delete(sharedBuyPeople).where(and(eq(sharedBuyPeople.buyId, buy.id), eq(sharedBuyPeople.userId, userId))).returning() : [];
  if (!buy || !gone) throw errors.notFound(TOGETHER_SUBJECT);
  if (!ALIVE.some((state) => state === buy.state)) return;
  await tx.update(sharedBuys).set({ state: 'open' }).where(eq(sharedBuys.id, buy.id));
  const [who] = await tx.select({ name: users.displayName }).from(users).where(eq(users.id, userId)).limit(1);
  await tell(tx, buy, [buy.ownerUserId], 'left', { name: who?.name ?? '', parts: gone.parts }, `${userId}:${now.getTime()}`);
}

/** Whoever began it: "me quedo con lo que falta", "ya lo compramos", or "ya no". */
export type Ending = 'rest' | 'done' | 'off';
export const isEnding = (value: unknown): value is Ending => value === 'rest' || value === 'done' || value === 'off';
export async function endBuy(tx: Executor, userId: string, id: string, how: Ending, now = new Date()): Promise<void> {
  const buy = await locked(tx, id);
  if (!buy || buy.ownerUserId !== userId || !ALIVE.some((state) => state === buy.state)) throw errors.notFound(TOGETHER_SUBJECT);
  const people = await peopleOf(tx, buy.id);
  if (how === 'rest') {
    const left = buy.parts - taken(buy, people);
    if (!people.length) throw errors.conflict('together.error.alone');
    if (left) await tx.update(sharedBuys).set({ mine: buy.mine + left }).where(eq(sharedBuys.id, buy.id));
    await filled(tx, buy, people, now.getTime());
  } else {
    await tx.update(sharedBuys).set({ state: how }).where(eq(sharedBuys.id, buy.id));
    if (how === 'off') await tell(tx, buy, people.map((one) => one.userId), 'off', {}, 'off');
  }
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: `together.${how}`, subjectType: TOGETHER_SUBJECT, subjectId: buy.id, metadata: { people: people.length } });
}

export type BuyView = {
  id: string; title: string; detail: string | null; corner: string | null; totalMinor: number; currency: string; parts: number; taken: number; mine: number; place: string; country: string; untilAt: Date; state: string; own: boolean;
  /** How many parts are of whoever looks, if any. */
  joined: number;
  author: { name: string; verified: boolean; since: Date };
  /** Of whoever began it. Only for somebody with an account. */
  phone: string | null;
  /** Who takes the rest, with their telephone. Only for whoever began it. */
  people: Array<{ name: string; phone: string | null; parts: number }>;
};
/** What can still be joined, in this town and its villages or everywhere; and, first, whatever they are a part of. */
export async function listBuys(executor: Executor, { viewerId, placeCode, now = new Date() }: { viewerId: string | null; placeCode?: string; now?: Date }): Promise<{ yours: BuyView[]; others: BuyView[] }> {
  const rows = await executor
    .select({ buy: sharedBuys, place: locations.name, path: locations.path, code: locations.code, name: users.displayName, verifiedAt: users.identityVerifiedAt, since: users.createdAt, phone: userProfiles.whatsappE164 })
    .from(sharedBuys)
    .innerJoin(locations, eq(locations.id, sharedBuys.locationId))
    .innerJoin(users, eq(users.id, sharedBuys.ownerUserId))
    .leftJoin(userProfiles, eq(userProfiles.userId, sharedBuys.ownerUserId))
    .where(and(
      eq(users.status, 'active'), ne(sharedBuys.state, 'removed'), viewerId ? apart(viewerId, sharedBuys.ownerUserId) : undefined,
      sql`(${and(eq(sharedBuys.state, 'open'), gt(sharedBuys.untilAt, now), placeCode ? sql`(${locations.code} = ${placeCode} or ${placeCode} = any(${locations.path}))` : undefined)}${viewerId ? sql` or (${ne(sharedBuys.state, 'off')} and (${sharedBuys.ownerUserId} = ${viewerId} or exists (select 1 from ${sharedBuyPeople} p where p.buy_id = ${sharedBuys.id} and p.user_id = ${viewerId})))` : sql``})`,
    ))
    .orderBy(desc(sharedBuys.createdAt))
    .limit(R.shown);
  const ids = rows.map(({ buy }) => buy.id);
  const all = ids.length ? await executor.select({ buyId: sharedBuyPeople.buyId, userId: sharedBuyPeople.userId, parts: sharedBuyPeople.parts, name: users.displayName, phone: userProfiles.whatsappE164 }).from(sharedBuyPeople).innerJoin(users, eq(users.id, sharedBuyPeople.userId)).leftJoin(userProfiles, eq(userProfiles.userId, sharedBuyPeople.userId)).where(inArray(sharedBuyPeople.buyId, ids)).orderBy(asc(sharedBuyPeople.createdAt)) : [];
  const views = rows.map(({ buy, place, path, code, name, verifiedAt, since, phone }): BuyView => {
    const people = all.filter(({ buyId }) => buyId === buy.id);
    const own = buy.ownerUserId === viewerId;
    return {
      id: buy.id, title: buy.title, detail: buy.detail, corner: buy.corner, totalMinor: buy.totalMinor, currency: buy.currencyCode, parts: buy.parts, taken: taken(buy, people), mine: buy.mine, place, country: countryOf([...(path ?? []), code]), untilAt: buy.untilAt, state: buy.state, own,
      joined: people.find(({ userId }) => userId === viewerId)?.parts ?? 0, author: { name, verified: verifiedAt !== null, since }, phone: viewerId ? phone : null, people: own ? people.map((one) => ({ name: one.name, phone: one.phone, parts: one.parts })) : [],
    };
  });
  return { yours: views.filter((one) => one.own || one.joined), others: views.filter((one) => !one.own && !one.joined) };
}
/** "ca.ni.mn.managua" is of "ni". */
const countryOf = (codes: readonly string[]): string => codes.map((code) => code.split('.')).find((pieces) => pieces.length >= 2)?.[1] ?? '';

/** Its day came first: whoever waited is told. A week later nothing is left, unless somebody is still looking at a report of it. */
export async function togetherUpkeep(database: Database, now = new Date()): Promise<{ missed: number; erased: number }> {
  const late = await database.select({ id: sharedBuys.id }).from(sharedBuys).where(and(eq(sharedBuys.state, 'open'), lte(sharedBuys.untilAt, now)));
  for (const { id } of late) {
    await database.transaction(async (tx) => {
      const buy = await locked(tx, id);
      if (buy?.state !== 'open') return;
      const people = await peopleOf(tx, id);
      await tx.update(sharedBuys).set({ state: 'missed' }).where(eq(sharedBuys.id, id));
      await tell(tx, buy, [buy.ownerUserId, ...people.map(({ userId }) => userId)], 'missed', { n: buy.parts - taken(buy, people) }, 'missed');
    });
  }
  const gone = await database
    .delete(sharedBuys)
    .where(and(
      lt(sharedBuys.untilAt, new Date(now.getTime() - R.keepDays * DAY)),
      sql`not exists (select 1 from ${tickets} t where t.subject_type = ${TOGETHER_SUBJECT} and t.subject_id = ${sharedBuys.id}::text and t.status in ${[...OPEN_TICKET_STATUSES]})`,
    ))
    .returning({ id: sharedBuys.id });
  return { missed: late.length, erased: gone.length };
}

/** Somebody leaves Yavaya: their parts are free again, and whoever waited for a sack of theirs is told that there is none. */
export async function closeTogetherOf(tx: Executor, userId: string, now = new Date()): Promise<void> {
  const joined = await tx.select({ id: sharedBuyPeople.buyId }).from(sharedBuyPeople).where(eq(sharedBuyPeople.userId, userId));
  for (const { id } of joined) await leaveBuy(tx, userId, id, now);
  for (const { id } of await tx.select({ id: sharedBuys.id }).from(sharedBuys).where(eq(sharedBuys.ownerUserId, userId))) {
    const buy = (await locked(tx, id))!;
    if (ALIVE.some((state) => state === buy.state)) await tell(tx, buy, (await peopleOf(tx, id)).map((one) => one.userId), 'off', {}, 'off');
    // A scammer does not wipe the proof by leaving.
    await tx.execute(sql`delete from ${sharedBuys} where ${sharedBuys.id} = ${id} and not exists (select 1 from reports r where r.subject_id = ${id}::text)`);
    await tx.update(sharedBuys).set({ state: 'removed' }).where(eq(sharedBuys.id, id));
    await tx.delete(sharedBuyPeople).where(eq(sharedBuyPeople.buyId, id));
  }
}
