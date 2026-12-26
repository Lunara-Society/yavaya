import 'server-only';
import { and, count, eq, gte, inArray, isNull } from 'drizzle-orm';
import { addDays, addMonths, daysBetween } from '@/config/business-calendar';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import { serverEnv } from '@/config/env';
import type { Executor } from '@/server/db/client';
import { businessClients, businessPayments, businessWork } from '@/server/db/schema';
import { DomainError } from '@/server/errors';
import { signalHash } from '@/server/security/crypto';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { siteUrl } from '@/server/seo';
import { instantToWallTime } from '@/server/time/zoned';

/**
 * "Planes para negocios" (docs/PLANS-BUSINESS.md). What the page of everybody (public.ts), the team's list (team.ts) and the clock
 * (clock.ts) share.
 */
export const PLAN_STATES = ['asked', 'accepted', 'free', 'paying', 'ended', 'discarded'] as const;
export type PlanState = (typeof PLAN_STATES)[number];
export const PLAN_KEYS = ['founder', 'normal', 'plus'] as const;
export type PlanKey = (typeof PLAN_KEYS)[number];
export const WORK_KINDS = ['image', 'video', 'change', 'feature'] as const;
export type WorkKind = (typeof WORK_KINDS)[number];
export const isPlan = (value: unknown): value is PlanKey => PLAN_KEYS.some((one) => one === value);
export const isWork = (value: unknown): value is WorkKind => WORK_KINDS.some((one) => one === value);
export const PLANS_PAGE = '/planes';
export const TEAM_PAGE = '/admin/planes';

const keys = () => { const env = serverEnv(); return [usableKey(env.ROXI_KEY), usableKey(env.ROXI_KEY_PREVIOUS)] as const; };
export const plansAvailable = (): boolean => keys()[0] !== null;
const [PERSON, CODE, PHONE, EMAIL] = ['plans.person', 'plans.code', 'plans.phone', 'plans.email'];
const put = (purpose: string, text: string): string => { const [key] = keys(); if (!key) throw new DomainError('integration_unconfigured', 'plans.error.unavailable'); return seal(key, purpose, text); };
const take = (purpose: string, text: string | null): string => { if (!text) return ''; try { return unsealAny([...keys()], purpose, text); } catch { return ''; } };
export const sealPerson = (text: string): string => put(PERSON, text);
export const openPerson = (text: string | null): string => take(PERSON, text);
export const sealEmail = (text: string): string => put(EMAIL, text);
export const openEmail = (text: string | null): string => take(EMAIL, text);
export const sealCode = (code: string): string => put(CODE, code);
export const openCode = (text: string | null): string => take(CODE, text);
/** What people put in the middle of a code. Matches the "-" of "K7MT-R4QX"; rejects "K7". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%5EA-Z0-9%5D%2B */
const BETWEEN = /[^A-Z0-9]+/g;
export const cleanCode = (code: string): string => code.toUpperCase().replace(BETWEEN, '').slice(0, P.codeLength + 1);
export const codeHash = (code: string): string => signalHash(CODE, cleanCode(code));
export const phoneMark = (digits: string): string => signalHash(PHONE, digits);
export const planUrl = (code: string): string => `${siteUrl()}${PLANS_PAGE}/mi/${code}`;
export const todayOf = (now: Date): string => instantToWallTime(now, P.timeZone).slice(0, 10);

/** Any run of spaces, to make one of it. Matches "a  b"; rejects "ab". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Cs%2B */
const SPACES = /\s+/g;
export const line = (value: unknown, longest: number): string => (typeof value === 'string' ? value.normalize('NFC').replace(SPACES, ' ').trim().slice(0, longest) : '');

export type Client = typeof businessClients.$inferSelect;

/** The states that hold one of the fifty places. Whoever only asked has none yet, and whoever left gives it back. */
const HOLDS: readonly PlanState[] = ['accepted', 'free', 'paying'];
export type Offer = { /** Somebody can still take the promotion today. */ open: boolean; left: number; places: number; until: string };
export async function offerOf(executor: Executor, now: Date): Promise<Offer> {
  const [taken] = await executor.select({ n: count() }).from(businessClients).where(and(eq(businessClients.plan, 'founder'), inArray(businessClients.state, [...HOLDS])));
  const left = Math.max(0, P.founder.places - Number(taken?.n ?? 0));
  return { open: left > 0 && todayOf(now) <= P.founder.until, left, places: P.founder.places, until: P.founder.until };
}
export const priceOf = (plan: PlanKey): number => P[plan].priceMinor;
export const givesOf = (plan: string): Readonly<Record<WorkKind, number>> => (plan === 'plus' ? P.gives.plus : P.gives.normal);

/** The free days that begin the day it is published, which is the first of them. With a card nobody asks: it is charged the day after the last one. */
export const freeDays = (publishedOn: string) => ({ freeUntil: addDays(publishedOn, P.founder.freeDays - 1), askOn: addDays(publishedOn, P.askOnDay - 1), chargeOn: addDays(publishedOn, P.founder.freeDays) });
/** A month begins where the last one ended, unless they come back after a while. */
export function nextMonth(client: Pick<Client, 'freeUntil' | 'paidUntil'>, today: string): { from: string; until: string } {
  const last = client.paidUntil ?? client.freeUntil;
  const from = last && daysBetween(last, today) <= P.graceDays ? addDays(last, 1) : today;
  return { from, until: addDays(addMonths(from, 1), -1) };
}
/** Since when the work of "this month" is counted: the first day of the month that runs today. Whoever pays before it begins is still in the one before. */
export const monthStart = (client: Pick<Client, 'publishedOn'>, receipts: ReadonlyArray<{ from: string }>, today: string): string | null => receipts.filter(({ from }) => from <= today).at(-1)?.from ?? client.publishedOn;

export type Done = Readonly<Record<WorkKind, number>>;
export async function workOf(executor: Executor, clientId: string, since: string | null): Promise<Done> {
  const rows = await executor.select({ kind: businessWork.kind, n: count() }).from(businessWork).where(and(eq(businessWork.clientId, clientId), since ? gte(businessWork.doneOn, since) : undefined)).groupBy(businessWork.kind);
  return Object.fromEntries(WORK_KINDS.map((kind) => [kind, Number(rows.find((row) => row.kind === kind)?.n ?? 0)])) as Done;
}
export type Receipt = { id: string; number: number; amountMinor: number; currency: string; method: 'card' | 'cash' | 'transfer'; receivedOn: string; from: string; until: string };
export async function receiptsOf(executor: Executor, clientId: string): Promise<Receipt[]> {
  const rows = await executor.select().from(businessPayments).where(and(eq(businessPayments.clientId, clientId), isNull(businessPayments.voidedAt))).orderBy(businessPayments.coversFrom);
  return rows.map((row) => ({ id: row.id, number: row.number, amountMinor: row.amountMinor, currency: row.currencyCode, method: row.method as Receipt['method'], receivedOn: row.receivedOn, from: row.coversFrom, until: row.coversUntil }));
}
