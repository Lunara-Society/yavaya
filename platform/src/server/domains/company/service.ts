import 'server-only';
import { and, count, desc, eq, gt, inArray, isNotNull, isNull, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Executor } from '@/server/db/client';
import { companyCompanions, companyOffers, companyRequests, companyThanks, locations, users } from '@/server/db/schema';
import { COMPANY_RULES } from '@/config/business-rules';
import {
  COMPANION_GENDERS,
  COMPANION_PAY,
  COMPANION_PLEDGES,
  COMPANION_SKILLS,
  COMPANY_KINDS,
  COMPANY_NEEDS,
  COMPANY_PREFERENCES,
  COMPANY_UPDATES,
  PRIVATE_KINDS,
  REQUEST_PLEDGES,
  type CompanionGender,
  type CompanionPay,
  type CompanionSkill,
  type CompanyKind,
  type CompanyNeed,
  type CompanyPreference,
  type CompanyStatus,
  type CompanyUpdate,
} from '@/config/company';
import { DomainError, errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { apart, areBlocked } from '@/server/domains/safety/blocks';
import { formatYayId } from '@/server/domains/identity/yay-id';
import { memberPhonePrefix, normalizePhone, placePhonePrefix } from '@/server/domains/roxi/fiado';
import { notify } from '@/server/domains/notifications/service';
import { generateNumericCode, generateToken, safeEqual, sha256 } from '@/server/security/crypto';
import { RATE_LIMITS, consumeRateLimit } from '@/server/security/rate-limit';
import { canSealPrivate, openPrivate, sealPrivate } from '@/server/security/private-text';

/**
 * "No vas solo" (docs/COMPANY.md): a person who has to go to a hospital or an
 * appointment alone asks for company, and someone nearby goes with them.
 *
 * What protects them, in the order it happens:
 *
 * 1. The list of requests is shown only to members who signed up to keep
 *    company, and it holds no health, no hospital, no name and no words of
 *    the person's own: only what kind of company, which town and when.
 * 2. The person chooses who comes, seeing what Yavaya really knows of them.
 * 3. Only then do the two see each other's phone and the exact place.
 * 4. When they meet, the person says a four-digit code. Without it nobody
 *    can take the companion's place.
 * 5. The family can follow along through a link that says how it is going,
 *    never why.
 *
 * Yavaya holds no money, employs nobody and gives no medical care, and the
 * pages say so. Every change is audited with it, without the sealed parts.
 */

const PURPOSE = 'company.details';
const SUBJECT = 'company_request';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** A phone's clock can be a few minutes off, and "now" is when many people need this. */
const CLOCK_SLACK_MS = 15 * 60 * 1000;
const HOME = '/salud/compania';

/**
 * A request or member id: a UUID in its usual 8-4-4-4-12 hex form, any case. Matches
 * "0f8fad5b-d9cb-469f-a165-70867728950e"; rejects "0f8fad5b" and "../admin".
 * Try it: https://regex101.com/?regex=%5E%5B0-9a-f%5D%7B8%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B12%7D%24&flags=i
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Something that reads like a phone number: seven or more digits, with the spaces, dots and dashes
 * people put between them. Matches "8888 7777" and "+505-8888-7777"; never matches "C$ 300" or
 * "20 años". Try it: https://regex101.com/?regex=%28%3F%3A%5Cd%5B%5Cs.%5C-%5D%3F%29%7B7%2C%7D&flags=g
 */
const PHONE_LIKE = /(?:\d[\s.\-]?){7,}/;

/**
 * Control characters and runs of spaces, folded to one space. Matches a tab and the gap in
 * "Don   Luis"; never matches "Luis". Try it: https://regex101.com/?regex=%5B%5Cs%5Cu0000-%5Cu001f%5Cu007f%5D%2B&flags=g
 */
const BLANKS = /[\s\u0000-\u001f\u007f]+/g;

// --- Sealed details ------------------------------------------------------------------

type Details = { place: string; name: string; note: string; phone: string; code: string; follow: string };

const sealText = (text: string) => sealPrivate(PURPOSE, text, 'company.error.unavailable');
const openText = (sealed: string) => openPrivate(PURPOSE, sealed);

function openDetails(sealed: string): Details | null {
  const text = openText(sealed);
  return text ? (JSON.parse(text) as Details) : null;
}

/** Whether the feature can run here at all: it needs the key that seals the details. */
export const companyAvailable = canSealPrivate;

// --- Input ---------------------------------------------------------------------------

const tidy = (max: number) =>
  z
    .string()
    .optional()
    .transform((value) => (value ?? '').replace(BLANKS, ' ').trim().slice(0, max));

const pledged = (all: readonly string[]) =>
  z.array(z.string(), { message: 'company.error.pledge' }).refine((given) => all.every((pledge) => given.includes(pledge)), { message: 'company.error.pledge' });

export const requestSchema = z.object({
  forWhom: z.enum(['me', 'someone'], { message: 'company.error.for_whom' }),
  kind: z.enum(COMPANY_KINDS, { message: 'company.error.kind' }),
  needs: z.array(z.enum(COMPANY_NEEDS)).max(COMPANY_NEEDS.length).default([]),
  prefers: z.enum(COMPANY_PREFERENCES).default('any'),
  placeCode: z.string({ message: 'company.error.town' }).min(2, { message: 'company.error.town' }).max(80),
  startsAt: z.coerce.date({ message: 'company.error.when' }),
  hours: z.coerce.number().int().min(COMPANY_RULES.minHours, { message: 'company.error.hours' }).max(COMPANY_RULES.maxHours, { message: 'company.error.hours' }),
  canPay: z.boolean().default(false),
  place: tidy(COMPANY_RULES.placeMaxLength),
  name: tidy(COMPANY_RULES.nameMaxLength),
  note: tidy(COMPANY_RULES.noteMaxLength),
  phone: z.string().max(40),
  pledges: pledged(REQUEST_PLEDGES),
});
export type CompanyRequestInput = z.input<typeof requestSchema>;

export const companionSchema = z.object({
  kinds: z.array(z.enum(COMPANY_KINDS)).min(1, { message: 'company.error.kinds' }),
  skills: z.array(z.enum(COMPANION_SKILLS)).default([]),
  gender: z.enum(COMPANION_GENDERS).nullable().default(null),
  pay: z.enum(COMPANION_PAY, { message: 'company.error.pay' }),
  priceText: tidy(COMPANY_RULES.priceMaxLength),
  about: tidy(COMPANY_RULES.aboutMaxLength),
  placeCode: z.string({ message: 'company.error.town' }).min(2, { message: 'company.error.town' }).max(80),
  phone: z.string().max(40),
  pledges: pledged(COMPANION_PLEDGES),
});
export type CompanionInput = z.input<typeof companionSchema>;

function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? '';
    // zod's own messages are English sentences; ours are keys.
    throw errors.validation(message.startsWith('company.') ? message : 'company.error.incomplete');
  }
  return result.data;
}

async function activeMember(executor: Executor, userId: string): Promise<{ name: string }> {
  const [user] = await executor.select({ status: users.status, name: users.displayName }).from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw errors.unauthenticated();
  if (user.status === 'pending_verification') throw new DomainError('forbidden', 'board.error.verify_email');
  if (user.status !== 'active') throw new DomainError('forbidden', 'company.error.restricted');
  return { name: user.name };
}

async function town(executor: Executor, code: string): Promise<{ id: string; code: string; path: string[]; name: string }> {
  const [place] = await executor.select({ id: locations.id, code: locations.code, path: locations.path, name: locations.name, active: locations.isActive }).from(locations).where(eq(locations.code, code)).limit(1);
  if (!place?.active) throw errors.validation('company.error.town');
  return { ...place, path: (place.path as string[] | null) ?? [] };
}

/** A number typed without its country means the country of the town it was given for. */
async function phoneOf(executor: Executor, userId: string, typed: string, place: { code: string; path: string[] }): Promise<string> {
  const phone = normalizePhone(typed, (await placePhonePrefix(executor, place)) ?? (await memberPhonePrefix(executor, userId)));
  if (!phone) throw errors.validation('company.error.phone');
  return phone;
}

// --- Companions ----------------------------------------------------------------------

export type CompanionCard = {
  id: string;
  name: string;
  yayId: string;
  since: string;
  phoneVerified: boolean;
  gender: CompanionGender | null;
  kinds: CompanyKind[];
  skills: CompanionSkill[];
  pay: CompanionPay;
  priceText: string | null;
  about: string | null;
  town: string;
  /** Times they kept somebody company to the end, and people who thanked them. Counted, never typed. */
  times: number;
  thanks: number;
};

const companionColumns = {
  id: companyCompanions.userId,
  name: users.displayName,
  yayId: users.yayId,
  since: users.createdAt,
  phoneVerifiedAt: users.phoneVerifiedAt,
  gender: companyCompanions.gender,
  kinds: companyCompanions.kinds,
  skills: companyCompanions.skills,
  pay: companyCompanions.pay,
  priceText: companyCompanions.priceText,
  about: companyCompanions.about,
  town: locations.name,
  times: sql<number>`(select count(*)::int from company_requests r where r.companion_user_id = ${companyCompanions.userId} and r.status = 'done')`,
  thanks: sql<number>`(select count(*)::int from company_thanks t where t.to_user_id = ${companyCompanions.userId})`,
};

type CompanionRow = { [K in keyof typeof companionColumns]: unknown };

const companionCard = (row: CompanionRow): CompanionCard => ({
  id: row.id as string,
  name: row.name as string,
  yayId: formatYayId(row.yayId as string),
  since: (row.since as Date).toISOString(),
  phoneVerified: row.phoneVerifiedAt !== null,
  gender: row.gender as CompanionGender | null,
  kinds: row.kinds as CompanyKind[],
  skills: row.skills as CompanionSkill[],
  pay: row.pay as CompanionPay,
  priceText: row.priceText as string | null,
  about: row.about as string | null,
  town: row.town as string,
  times: Number(row.times),
  thanks: Number(row.thanks),
});

export type OwnCompanion = CompanionCard & { active: boolean; placeCode: string; phone: string };

/** The member's own companion page, with the phone only they (and whoever chooses them) see. */
export async function ownCompanion(executor: Executor, userId: string): Promise<OwnCompanion | null> {
  const [row] = await executor
    .select({ ...companionColumns, active: companyCompanions.active, placeCode: locations.code, phoneSealed: companyCompanions.phoneSealed })
    .from(companyCompanions)
    .innerJoin(users, eq(users.id, companyCompanions.userId))
    .innerJoin(locations, eq(locations.id, companyCompanions.locationId))
    .where(eq(companyCompanions.userId, userId))
    .limit(1);
  return row ? { ...companionCard(row), active: row.active, placeCode: row.placeCode, phone: openText(row.phoneSealed) ?? '' } : null;
}

export async function saveCompanion(tx: Executor, userId: string, raw: unknown): Promise<void> {
  await activeMember(tx, userId);
  const input = parse(companionSchema, raw);
  if (PHONE_LIKE.test(`${input.about} ${input.priceText}`)) throw errors.validation('company.error.phone_in_text');
  const [before] = await tx.select({ barredAt: companyCompanions.barredAt }).from(companyCompanions).where(eq(companyCompanions.userId, userId)).limit(1);
  if (before?.barredAt) throw new DomainError('forbidden', 'company.error.restricted');
  const place = await town(tx, input.placeCode);
  const values = {
    active: true,
    kinds: [...new Set(input.kinds)],
    skills: [...new Set(input.skills)],
    gender: input.gender,
    pay: input.pay,
    priceText: input.pay === 'free' ? null : input.priceText || null,
    about: input.about || null,
    locationId: place.id,
    phoneSealed: sealText(await phoneOf(tx, userId, input.phone, place)),
    pledgedAt: new Date(),
    updatedAt: new Date(),
  };
  await tx.insert(companyCompanions).values({ userId, ...values }).onConflictDoUpdate({ target: companyCompanions.userId, set: values });
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'company.companion_saved', subjectType: 'user', subjectId: userId, district: 'salud', metadata: { kinds: values.kinds, pay: values.pay } });
}

/** The companion's own switch: resting, or available again. */
export async function setCompanionActive(tx: Executor, userId: string, active: boolean): Promise<void> {
  const changed = await tx
    .update(companyCompanions)
    .set({ active, updatedAt: new Date() })
    .where(and(eq(companyCompanions.userId, userId), isNull(companyCompanions.barredAt)))
    .returning({ id: companyCompanions.userId });
  if (changed.length === 0) throw errors.notFound('company_companion');
}

// --- Requests ------------------------------------------------------------------------

type RequestRow = typeof companyRequests.$inferSelect;

/** When a request stops being something anybody can still act on. */
const closesAt = (row: Pick<RequestRow, 'startsAt' | 'hours'>) => row.startsAt.getTime() + (row.hours + COMPANY_RULES.graceHours) * HOUR_MS;

/** Open and still ahead: what companions are shown. A start just past still counts, someone may be on their way in. */
const ahead = () => and(eq(companyRequests.status, 'open'), gt(companyRequests.startsAt, sql`now() - interval '1 hour'`));

export async function createRequest(tx: Executor, userId: string, raw: unknown, now = new Date()): Promise<string> {
  await activeMember(tx, userId);
  const input = parse(requestSchema, raw);
  const start = input.startsAt.getTime();
  if (start < now.getTime() - CLOCK_SLACK_MS || start > now.getTime() + COMPANY_RULES.maxDaysAhead * DAY_MS) throw errors.validation('company.error.when');
  const place = await town(tx, input.placeCode);
  // Lock the member's row first, so two requests sent at once cannot both pass the count.
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
  const [open] = await tx.select({ n: count() }).from(companyRequests).where(and(eq(companyRequests.requesterUserId, userId), ahead()));
  if ((open?.n ?? 0) >= COMPANY_RULES.maxOpenRequests) throw errors.conflict('company.error.too_many', { max: COMPANY_RULES.maxOpenRequests });

  const follow = generateToken(24);
  const details: Details = {
    place: input.place,
    name: input.name,
    note: input.note,
    phone: await phoneOf(tx, userId, input.phone, place),
    code: generateNumericCode(COMPANY_RULES.codeDigits),
    follow,
  };
  const [row] = await tx
    .insert(companyRequests)
    .values({
      requesterUserId: userId,
      forWhom: input.forWhom,
      kind: input.kind,
      needs: [...new Set(input.needs)],
      prefers: input.prefers,
      locationId: place.id,
      startsAt: input.startsAt,
      hours: input.hours,
      canPay: input.canPay,
      detailsSealed: sealText(JSON.stringify(details)),
      followHash: sha256(follow),
    })
    .returning({ id: companyRequests.id });
  const requestId = row!.id;
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'company.requested', subjectType: SUBJECT, subjectId: requestId, district: 'salud', metadata: { kind: input.kind, hours: input.hours } });
  await tellCompanions(tx, { requestId, userId, kind: input.kind, prefers: input.prefers, place });
  return requestId;
}

/** Tells the companions whose place covers the request, each once. */
async function tellCompanions(tx: Executor, params: { requestId: string; userId: string; kind: CompanyKind; prefers: CompanyPreference; place: { id: string; code: string; path: string[]; name: string } }): Promise<void> {
  const around = [params.place.code, ...params.place.path];
  const rows = await tx
    .select({ userId: companyCompanions.userId })
    .from(companyCompanions)
    .innerJoin(users, eq(users.id, companyCompanions.userId))
    .innerJoin(locations, eq(locations.id, companyCompanions.locationId))
    .where(
      and(
        eq(companyCompanions.active, true),
        eq(users.status, 'active'),
        ne(companyCompanions.userId, params.userId),
        inArray(locations.code, around),
        sql`${params.kind} = any(${companyCompanions.kinds})`,
        params.prefers === 'any' ? undefined : eq(companyCompanions.gender, params.prefers),
        apart(params.userId, users.id),
      ),
    )
    .orderBy(desc(companyCompanions.updatedAt))
    .limit(COMPANY_RULES.notifyLimit);
  await notify(
    tx,
    rows.map((row) => ({
      userId: row.userId,
      category: 'districts' as const,
      type: 'company.request',
      titleKey: 'notify.company.request',
      params: { place: params.place.name },
      href: HOME,
      dedupeKey: `company.request:${params.requestId}:${row.userId}`,
      subjectId: params.requestId,
    })),
  );
}

export type OpenRequest = {
  id: string;
  kind: CompanyKind;
  needs: CompanyNeed[];
  prefers: CompanyPreference;
  town: string;
  startsAt: string;
  hours: number;
  canPay: boolean;
  /** Whether this companion already said they can go. */
  offered: boolean;
  /** False when it is a private visit and this companion is still new. */
  allowed: boolean;
};

/** How many people are waiting for somebody, for everyone to see: a number and nothing else. */
export async function waitingCount(executor: Executor): Promise<number> {
  const [row] = await executor.select({ n: count() }).from(companyRequests).where(ahead());
  return row?.n ?? 0;
}

/**
 * The requests a companion could take: inside their place, of the kinds they chose, soonest
 * first. Only someone who signed up and made the promises may read it: a list of people who are
 * going to be alone is not public.
 */
export async function openRequests(executor: Executor, userId: string): Promise<OpenRequest[]> {
  const companion = await ownCompanion(executor, userId);
  if (!companion?.active) throw new DomainError('forbidden', 'company.error.not_companion');
  const rows = await executor
    .select({
      id: companyRequests.id,
      kind: companyRequests.kind,
      needs: companyRequests.needs,
      prefers: companyRequests.prefers,
      town: locations.name,
      startsAt: companyRequests.startsAt,
      hours: companyRequests.hours,
      canPay: companyRequests.canPay,
      offered: sql<boolean>`exists (select 1 from company_offers o where o.request_id = ${companyRequests.id} and o.companion_user_id = ${userId})`,
    })
    .from(companyRequests)
    .innerJoin(users, eq(users.id, companyRequests.requesterUserId))
    .innerJoin(locations, eq(locations.id, companyRequests.locationId))
    .where(
      and(
        ahead(),
        ne(companyRequests.requesterUserId, userId),
        inArray(companyRequests.kind, companion.kinds),
        sql`(${locations.code} = ${companion.placeCode} or ${companion.placeCode} = any(${locations.path}))`,
        companion.gender ? inArray(companyRequests.prefers, ['any', companion.gender]) : eq(companyRequests.prefers, 'any'),
        apart(userId, users.id),
      ),
    )
    .orderBy(companyRequests.startsAt)
    .limit(COMPANY_RULES.pageSize);
  return rows.map((row) => ({
    ...row,
    kind: row.kind as CompanyKind,
    needs: row.needs as CompanyNeed[],
    prefers: row.prefers as CompanyPreference,
    startsAt: row.startsAt.toISOString(),
    offered: Boolean(row.offered),
    allowed: mayVisit(row.kind as CompanyKind, companion.times),
  }));
}

const mayVisit = (kind: CompanyKind, times: number) => !PRIVATE_KINDS.includes(kind) || times >= COMPANY_RULES.privateVisitsAfter;

async function requestForUpdate(tx: Executor, id: string): Promise<RequestRow> {
  if (!UUID.test(id)) throw errors.notFound(SUBJECT);
  const [row] = await tx.select().from(companyRequests).where(eq(companyRequests.id, id)).for('update').limit(1);
  if (!row) throw errors.notFound(SUBJECT);
  return row;
}

/** "Puedo ir": a companion offers. The person is told, and chooses. */
export async function offerCompany(tx: Executor, userId: string, requestId: string): Promise<void> {
  const { name } = await activeMember(tx, userId);
  const row = await requestForUpdate(tx, requestId);
  const listed = await openRequests(tx, userId);
  const mine = listed.find((item) => item.id === row.id);
  // Whatever keeps it off their list (another town, a block, someone already chosen) keeps them from offering.
  if (!mine) throw errors.notFound(SUBJECT);
  if (!mine.allowed) throw new DomainError('forbidden', 'company.error.private_first');
  if (mine.offered) return;
  const [pending] = await tx
    .select({ n: count() })
    .from(companyOffers)
    .innerJoin(companyRequests, eq(companyRequests.id, companyOffers.requestId))
    .where(and(eq(companyOffers.companionUserId, userId), ahead()));
  if ((pending?.n ?? 0) >= COMPANY_RULES.maxPendingOffers) throw errors.conflict('company.error.too_many_offers', { max: COMPANY_RULES.maxPendingOffers });
  await tx.insert(companyOffers).values({ requestId: row.id, companionUserId: userId });
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'company.offered', subjectType: SUBJECT, subjectId: row.id, district: 'salud', metadata: {} });
  await notify(tx, [
    { userId: row.requesterUserId, category: 'districts', type: 'company.offer', titleKey: 'notify.company.offer', params: { name }, href: HOME, dedupeKey: `company.offer:${row.id}:${userId}`, subjectId: row.id },
  ]);
}

/** Taking an offer back before being chosen. */
export async function withdrawOffer(tx: Executor, userId: string, requestId: string): Promise<void> {
  const row = await requestForUpdate(tx, requestId);
  if (row.status !== 'open') throw errors.conflict('company.error.moved_on');
  await tx.delete(companyOffers).where(and(eq(companyOffers.requestId, row.id), eq(companyOffers.companionUserId, userId)));
}

/** The person chooses who comes. From here the two can see each other's phone and the exact place. */
export async function chooseCompanion(tx: Executor, userId: string, params: { requestId: string; companionId: string }): Promise<void> {
  const { name } = await activeMember(tx, userId);
  const row = await requestForUpdate(tx, params.requestId);
  if (row.requesterUserId !== userId) throw errors.notFound(SUBJECT);
  if (row.status !== 'open' || closesAt(row) < Date.now()) throw errors.conflict('company.error.moved_on');
  if (!UUID.test(params.companionId)) throw errors.notFound('company_companion');
  const [offer] = await tx
    .select({ id: companyOffers.companionUserId })
    .from(companyOffers)
    .innerJoin(users, eq(users.id, companyOffers.companionUserId))
    .where(and(eq(companyOffers.requestId, row.id), eq(companyOffers.companionUserId, params.companionId), eq(users.status, 'active')))
    .limit(1);
  if (!offer || (await areBlocked(tx, userId, params.companionId))) throw errors.notFound('company_companion');
  await tx.update(companyRequests).set({ status: 'matched', companionUserId: offer.id, matchedAt: new Date() }).where(eq(companyRequests.id, row.id));
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'company.matched', subjectType: SUBJECT, subjectId: row.id, district: 'salud', metadata: { companion: offer.id } });
  await notify(tx, [{ userId: offer.id, category: 'districts', type: 'company.chosen', titleKey: 'notify.company.chosen', params: { name }, href: HOME, dedupeKey: `company.chosen:${row.id}:${offer.id}`, subjectId: row.id }]);
}

/** The companion says the code the person told them: they are together. */
export async function arrive(tx: Executor, userId: string, params: { requestId: string; code: unknown }): Promise<void> {
  const row = await requestForUpdate(tx, params.requestId);
  if (row.companionUserId !== userId) throw errors.notFound(SUBJECT);
  if (row.status === 'here') return;
  if (row.status !== 'matched' || closesAt(row) < Date.now()) throw errors.conflict('company.error.moved_on');
  const details = openDetails(row.detailsSealed);
  if (!details) throw new DomainError('integration_unconfigured', 'company.error.unavailable');
  if (typeof params.code !== 'string' || !safeEqual(params.code.trim(), details.code)) throw errors.validation('company.error.code');
  const now = new Date();
  await tx.update(companyRequests).set({ status: 'here', hereAt: now, lastUpdate: 'fine', lastUpdateAt: now }).where(eq(companyRequests.id, row.id));
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'company.arrived', subjectType: SUBJECT, subjectId: row.id, district: 'salud', metadata: {} });
  await notify(tx, [{ userId: row.requesterUserId, category: 'districts', type: 'company.here', titleKey: 'notify.company.here', href: HOME, dedupeKey: `company.here:${row.id}`, subjectId: row.id }]);
}

/** One guess at a code, counted before it is checked so guessing cannot go on. */
export async function countCodeGuess(executor: Executor, requestId: string): Promise<void> {
  const rate = await consumeRateLimit(executor, RATE_LIMITS.companyCode, requestId);
  if (!rate.allowed) throw new DomainError('rate_limited', 'company.error.code_wait');
}

/** How it is going, in one of a few fixed phrases. It reaches the person who asked and the family's link. */
export async function sendUpdate(tx: Executor, userId: string, params: { requestId: string; update: unknown }): Promise<void> {
  const row = await requestForUpdate(tx, params.requestId);
  if (row.companionUserId !== userId) throw errors.notFound(SUBJECT);
  if (row.status !== 'here') throw errors.conflict('company.error.moved_on');
  const update = COMPANY_UPDATES.find((item) => item === params.update);
  if (!update) throw errors.validation('company.error.update');
  await tx.update(companyRequests).set({ lastUpdate: update, lastUpdateAt: new Date() }).where(eq(companyRequests.id, row.id));
}

/** Either of the two says it is over. */
export async function finish(tx: Executor, userId: string, requestId: string): Promise<void> {
  const row = await requestForUpdate(tx, requestId);
  if (row.requesterUserId !== userId && row.companionUserId !== userId) throw errors.notFound(SUBJECT);
  if (row.status === 'done') return;
  if (row.status !== 'here') throw errors.conflict('company.error.moved_on');
  await tx.update(companyRequests).set({ status: 'done', endedAt: new Date() }).where(eq(companyRequests.id, row.id));
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: 'company.finished', subjectType: SUBJECT, subjectId: row.id, district: 'salud', metadata: {} });
  const other = row.requesterUserId === userId ? row.companionUserId : row.requesterUserId;
  if (other) await notify(tx, [{ userId: other, category: 'districts', type: 'company.done', titleKey: 'notify.company.done', href: HOME, dedupeKey: `company.done:${row.id}:${other}`, subjectId: row.id }]);
}

/**
 * The person no longer needs it, or the companion cannot go. When a companion drops out in time
 * the request opens again by itself, so the person is not left alone by it.
 */
export async function cancel(tx: Executor, userId: string, requestId: string): Promise<void> {
  const row = await requestForUpdate(tx, requestId);
  const own = row.requesterUserId === userId;
  if (!own && row.companionUserId !== userId) throw errors.notFound(SUBJECT);
  if (row.status !== 'open' && row.status !== 'matched') throw errors.conflict('company.error.moved_on');
  await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: own ? 'company.cancelled' : 'company.companion_left', subjectType: SUBJECT, subjectId: row.id, district: 'salud', metadata: {} });
  if (own) {
    await tx.update(companyRequests).set({ status: 'cancelled', endedAt: new Date() }).where(eq(companyRequests.id, row.id));
    if (row.companionUserId) await notify(tx, [{ userId: row.companionUserId, category: 'districts', type: 'company.cancelled', titleKey: 'notify.company.cancelled', href: HOME, dedupeKey: `company.cancelled:${row.id}`, subjectId: row.id }]);
    return;
  }
  await tx.delete(companyOffers).where(and(eq(companyOffers.requestId, row.id), eq(companyOffers.companionUserId, userId)));
  // A new code: the one the companion may already have been told is worth nothing now.
  const details = openDetails(row.detailsSealed);
  const detailsSealed = details ? sealText(JSON.stringify({ ...details, code: generateNumericCode(COMPANY_RULES.codeDigits) })) : row.detailsSealed;
  await tx.update(companyRequests).set({ status: 'open', companionUserId: null, matchedAt: null, detailsSealed }).where(eq(companyRequests.id, row.id));
  await notify(tx, [{ userId: row.requesterUserId, category: 'districts', type: 'company.reopened', titleKey: 'notify.company.reopened', href: HOME, dedupeKey: `company.reopened:${row.id}:${userId}`, subjectId: row.id }]);
}

/** "Gracias", once each, after it is over. */
export async function thank(tx: Executor, userId: string, requestId: string): Promise<void> {
  const row = await requestForUpdate(tx, requestId);
  const to = row.requesterUserId === userId ? row.companionUserId : row.companionUserId === userId ? row.requesterUserId : null;
  if (!to) throw errors.notFound(SUBJECT);
  if (row.status !== 'done') throw errors.conflict('company.error.moved_on');
  const { name } = await activeMember(tx, userId);
  const added = await tx.insert(companyThanks).values({ requestId: row.id, fromUserId: userId, toUserId: to }).onConflictDoNothing().returning({ id: companyThanks.requestId });
  if (added.length) await notify(tx, [{ userId: to, category: 'districts', type: 'company.thanks', titleKey: 'notify.company.thanks', params: { name }, href: HOME, dedupeKey: `company.thanks:${row.id}:${userId}`, subjectId: row.id }]);
}

// --- What each person sees -------------------------------------------------------------

export type CompanyView = {
  id: string;
  role: 'asked' | 'companion';
  forWhom: 'me' | 'someone';
  kind: CompanyKind;
  needs: CompanyNeed[];
  town: string;
  startsAt: string;
  hours: number;
  canPay: boolean;
  /** `missed` when its time passed with nobody chosen or nobody arriving. */
  status: CompanyStatus | 'missed';
  hereAt: string | null;
  endedAt: string | null;
  update: { key: CompanyUpdate; at: string } | null;
  thanked: boolean;
  /** The person's own: the companion, the code to say and the family's link. */
  companion: (CompanionCard & { phone: string | null }) | null;
  offers: CompanionCard[];
  code: string | null;
  follow: string | null;
  /** The companion's: who they are going to be with, where, and what matters. */
  person: { name: string; place: string; note: string; phone: string } | null;
};

/** Everything of the member's: what they asked for, and whom they are accompanying. */
export async function myCompany(executor: Executor, userId: string, now = new Date()): Promise<CompanyView[]> {
  const rows = await executor
    .select({ request: companyRequests, town: locations.name })
    .from(companyRequests)
    .innerJoin(locations, eq(locations.id, companyRequests.locationId))
    .where(or(eq(companyRequests.requesterUserId, userId), eq(companyRequests.companionUserId, userId)))
    .orderBy(desc(companyRequests.startsAt))
    .limit(COMPANY_RULES.pageSize);
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.request.id);
  const companionIds = rows.flatMap((row) => (row.request.companionUserId ? [row.request.companionUserId] : []));
  const [offers, companions, thanks] = await Promise.all([
    executor
      .select({ requestId: companyOffers.requestId, ...companionColumns })
      .from(companyOffers)
      .innerJoin(companyRequests, eq(companyRequests.id, companyOffers.requestId))
      .innerJoin(companyCompanions, eq(companyCompanions.userId, companyOffers.companionUserId))
      .innerJoin(users, eq(users.id, companyCompanions.userId))
      .innerJoin(locations, eq(locations.id, companyCompanions.locationId))
      .where(and(inArray(companyOffers.requestId, ids), eq(companyRequests.requesterUserId, userId), eq(users.status, 'active'), apart(userId, users.id)))
      .orderBy(companyOffers.createdAt),
    companionIds.length
      ? executor
          .select({ ...companionColumns, phoneSealed: companyCompanions.phoneSealed })
          .from(companyCompanions)
          .innerJoin(users, eq(users.id, companyCompanions.userId))
          .innerJoin(locations, eq(locations.id, companyCompanions.locationId))
          .where(inArray(companyCompanions.userId, companionIds))
      : [],
    executor.select({ requestId: companyThanks.requestId }).from(companyThanks).where(and(inArray(companyThanks.requestId, ids), eq(companyThanks.fromUserId, userId))),
  ]);
  const thanked = new Set(thanks.map((row) => row.requestId));
  return rows.map(({ request, town: townName }) => {
    const asked = request.requesterUserId === userId;
    const details = openDetails(request.detailsSealed);
    const chosen = companions.find((row) => row.id === request.companionUserId);
    const missed = (request.status === 'open' && request.startsAt.getTime() < now.getTime() - HOUR_MS) || (request.status !== 'done' && request.status !== 'cancelled' && closesAt(request) < now.getTime());
    const status = missed ? 'missed' : (request.status as CompanyStatus);
    const together = status === 'matched' || status === 'here' || (status === 'done' && request.endedAt !== null && request.endedAt.getTime() + COMPANY_RULES.detailsHoursAfter * HOUR_MS > now.getTime());
    return {
      id: request.id,
      role: asked ? ('asked' as const) : ('companion' as const),
      forWhom: request.forWhom as 'me' | 'someone',
      kind: request.kind as CompanyKind,
      needs: request.needs as CompanyNeed[],
      town: townName,
      startsAt: request.startsAt.toISOString(),
      hours: request.hours,
      canPay: request.canPay,
      status,
      hereAt: request.hereAt?.toISOString() ?? null,
      endedAt: request.endedAt?.toISOString() ?? null,
      update: request.lastUpdate && request.lastUpdateAt ? { key: request.lastUpdate as CompanyUpdate, at: request.lastUpdateAt.toISOString() } : null,
      thanked: thanked.has(request.id),
      companion: asked && chosen ? { ...companionCard(chosen), phone: together ? openText(chosen.phoneSealed) : null } : null,
      offers: asked && status === 'open' ? offers.filter((row) => row.requestId === request.id).map(companionCard) : [],
      code: asked && status === 'matched' ? (details?.code ?? null) : null,
      follow: asked && status !== 'cancelled' && status !== 'missed' ? (details?.follow ?? null) : null,
      person: !asked && together && details ? { name: details.name, place: details.place, note: details.note, phone: details.phone } : null,
    };
  });
}

export type FollowView = {
  kind: CompanyKind;
  town: string;
  startsAt: Date;
  hours: number;
  status: CompanyStatus | 'missed';
  companion: { name: string; yayId: string; times: number; thanks: number } | null;
  hereAt: Date | null;
  endedAt: Date | null;
  update: { key: CompanyUpdate; at: Date } | null;
};

/** The family's link: how it is going and who is there. Never where exactly, never who the person is, never why. */
export async function followRequest(executor: Executor, token: string, now = new Date()): Promise<FollowView | null> {
  const [row] = await executor
    .select({ request: companyRequests, town: locations.name })
    .from(companyRequests)
    .innerJoin(locations, eq(locations.id, companyRequests.locationId))
    .where(eq(companyRequests.followHash, sha256(token)))
    .limit(1);
  if (!row) return null;
  const { request } = row;
  const over = request.endedAt?.getTime() ?? closesAt(request);
  if (over + COMPANY_RULES.followDaysAfter * DAY_MS < now.getTime()) return null;
  const [companion] = request.companionUserId
    ? await executor
        .select(companionColumns)
        .from(companyCompanions)
        .innerJoin(users, eq(users.id, companyCompanions.userId))
        .innerJoin(locations, eq(locations.id, companyCompanions.locationId))
        .where(and(eq(companyCompanions.userId, request.companionUserId), isNotNull(users.yayId)))
        .limit(1)
    : [];
  const card = companion ? companionCard(companion) : null;
  const missed = request.status !== 'done' && request.status !== 'cancelled' && closesAt(request) < now.getTime();
  return {
    kind: request.kind as CompanyKind,
    town: row.town,
    startsAt: request.startsAt,
    hours: request.hours,
    status: missed ? 'missed' : (request.status as CompanyStatus),
    companion: card ? { name: card.name, yayId: card.yayId, times: card.times, thanks: card.thanks } : null,
    hereAt: request.hereAt,
    endedAt: request.endedAt,
    update: request.lastUpdate && request.lastUpdateAt ? { key: request.lastUpdate as CompanyUpdate, at: request.lastUpdateAt } : null,
  };
}
