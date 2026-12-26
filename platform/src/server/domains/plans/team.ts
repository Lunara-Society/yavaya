import 'server-only';
import { and, desc, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import { addDays, addMonths, daysBetween, isDay } from '@/config/business-calendar';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import type { Executor } from '@/server/db/client';
import { businessClients, businessPayments, businessWork, rolePermissions, userRoles, users } from '@/server/db/schema';
import { errors } from '@/server/errors';
import { requirePermission, type AuthContext } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { notify } from '@/server/domains/notifications/service';
import { siteUrl } from '@/server/seo';
import { freeDays, givesOf, line, monthStart, nextMonth, offerOf, openCode, openPerson, planUrl, priceOf, receiptsOf, sealPerson, TEAM_PAGE, todayOf, workOf, type Client, type Done, type PlanKey, type PlanState, type Receipt, type WorkKind } from './base';
import { cardsReady, middayOf, setRenewal, withCards } from './billing';
import { readAsked, writeClient, type Asked } from './public';

/** The team's side: whoever holds `business.plans`. Every function asks for it again. */
const PERMISSION = 'business.plans';
const SUBJECT = 'business_client';
/** One at a time takes a place, or two would take the last one. */
const PLACES_LOCK = 7_301_226;

/** Whoever looks after the businesses hears it on their telephone. Without the telephone or the name of anybody: it may be read on a locked screen. */
export async function tellTeam(tx: Executor, clientId: string, about: 'asked' | 'card' | 'yes' | 'no' | 'cancels' | 'day' | 'warn' | 'late' | 'trouble' | 'ended', params: { name: string; town: string }, once = ''): Promise<number> {
  const team = await tx.selectDistinct({ userId: users.id }).from(userRoles).innerJoin(rolePermissions, eq(rolePermissions.roleKey, userRoles.roleKey)).innerJoin(users, eq(users.id, userRoles.userId))
    .where(and(eq(rolePermissions.permissionKey, PERMISSION), isNull(userRoles.revokedAt), eq(userRoles.scope, 'global'), eq(users.status, 'active'), or(isNull(userRoles.expiresAt), gt(userRoles.expiresAt, sql`now()`))));
  return notify(tx, team.map(({ userId }) => ({ userId, category: 'account' as const, type: `plans.${about}`, titleKey: `plans.notify.${about}`, bodyKey: 'plans.notify.body', params, href: `${TEAM_PAGE}#c-${clientId}`, dedupeKey: `plans:${about}:${clientId}${once ? `:${once}` : ''}`, subjectId: clientId })));
}

export type Todo = 'call' | 'card' | 'trouble' | 'publish' | 'ask' | 'collect' | 'settle' | 'work' | 'none';
export type ClientRow = {
  id: string; name: string; what: string; town: string; person: string; phone: string; note: string; state: PlanState; plan: PlanKey; priceMinor: number | null; currency: string; url: string; link: string | null; mayShow: boolean; todo: Todo;
  /** Which of the free days it is today, from 1. */ freeDay: number | null; publishedOn: string | null; freeUntil: string | null; askedOn: string | null; answer: string | null; /** Their card is registered: the month is charged by itself, that day. */ byCard: boolean; chargeOn: string | null; paidUntil: string | null; endedOn: string | null; createdAt: Date; done: Done; gives: Done; receipts: Receipt[];
};
const URGENT: readonly Todo[] = ['settle', 'trouble', 'ask', 'collect', 'call', 'card', 'publish', 'work', 'none'];
/** What has to be done for a business today. */
function todoOf(row: Client, done: Done, today: string, byCard: boolean): Todo {
  if (row.state === 'asked') return byCard ? 'card' : 'call';
  if (row.state === 'accepted') return 'publish';
  if (row.state === 'paying' && row.answer === 'no') return 'settle';
  if (row.cardTrouble) return 'trouble';
  if (!row.cardSubscription && row.state === 'free' && row.answer === 'yes') return row.freeUntil && today > addDays(row.freeUntil, -(P.founder.freeDays - P.askOnDay)) ? 'collect' : 'work';
  if (row.state === 'free' && !row.answer && !row.askedOn && row.askOn && today >= row.askOn) return 'ask';
  if (!row.cardSubscription && row.state === 'paying' && row.paidUntil && today >= row.paidUntil) return 'collect';
  if (row.state !== 'free' && row.state !== 'paying') return 'none';
  const gives = givesOf(row.plan);
  return row.answer !== 'no' && (done.image < gives.image || done.video < gives.video) ? 'work' : 'none';
}
export async function clientsOf(executor: Executor, actor: AuthContext | null, now = new Date()): Promise<{ rows: ClientRow[]; offer: Awaited<ReturnType<typeof offerOf>> }> {
  await requirePermission(executor, actor, PERMISSION);
  const today = todayOf(now);
  const all = await executor.select().from(businessClients).where(inArray(businessClients.state, ['asked', 'accepted', 'free', 'paying', 'ended'])).orderBy(desc(businessClients.updatedAt));
  const [rows, offer] = [[] as ClientRow[], await offerOf(executor, now)];
  for (const row of all) {
    const receipts = await receiptsOf(executor, row.id);
    const done = await workOf(executor, row.id, monthStart(row, receipts, today));
    rows.push({
      id: row.id, name: row.name, what: row.what, town: row.town, person: openPerson(row.personSealed), phone: openPerson(row.phoneSealed), note: openPerson(row.noteSealed), state: row.state as PlanState, plan: row.plan as PlanKey, priceMinor: row.priceMinor, currency: row.currencyCode,
      url: planUrl(openCode(row.codeSealed)), link: row.link, mayShow: row.mayShow, todo: todoOf(row, done, today, cardsReady() && offer.open), byCard: row.cardSubscription !== null, chargeOn: row.chargeOn, freeDay: row.state === 'free' && row.publishedOn ? daysBetween(row.publishedOn, today) + 1 : null, publishedOn: row.publishedOn, freeUntil: row.freeUntil, askedOn: row.askedOn,
      answer: row.answer, paidUntil: row.paidUntil, endedOn: row.endedOn, createdAt: row.createdAt, done, gives: givesOf(row.plan), receipts,
    });
  }
  return { rows: rows.sort((a, b) => URGENT.indexOf(a.todo) - URGENT.indexOf(b.todo)), offer };
}

async function open(tx: Executor, actor: AuthContext | null, id: string, states: readonly PlanState[]): Promise<{ who: AuthContext; row: Client }> {
  const who = await requirePermission(tx, actor, PERMISSION);
  const [row] = await tx.select().from(businessClients).where(eq(businessClients.id, id)).limit(1).for('update');
  if (!row) throw errors.notFound(SUBJECT);
  if (!states.includes(row.state as PlanState)) throw errors.conflict('plans.error.changed');
  return { who, row };
}
const audit = (tx: Executor, who: AuthContext, action: string, subjectId: string, metadata: Record<string, unknown> = {}) => recordAudit(tx, { actorType: 'user', actorUserId: who.userId, action: `plans.${action}`, subjectType: SUBJECT, subjectId, metadata });
const save = (tx: Executor, id: string, values: Partial<typeof businessClients.$inferInsert>, now: Date) => tx.update(businessClients).set({ ...values, updatedAt: now }).where(eq(businessClients.id, id));

/** Somebody of the team was there and writes them down. */
export async function addClient(tx: Executor, actor: AuthContext | null, input: Asked): Promise<string> {
  const who = await requirePermission(tx, actor, PERMISSION);
  const { id } = await writeClient(tx, readAsked(input), { broughtByUserId: who.userId });
  await audit(tx, who, 'written', id);
  return id;
}
/** They signed the conditions. Here the place is taken and the price is fixed: what the page said yesterday is not what counts. The founder's place is taken with a card (`card.ts`), and not here. */
export async function acceptClient(tx: Executor, actor: AuthContext | null, id: string, { plan, mayShow }: { plan: PlanKey; mayShow: boolean }, now = new Date()): Promise<PlanKey> {
  const { who } = await open(tx, actor, id, ['asked']);
  if (plan === 'plus' && !P.plus.open) throw errors.conflict('plans.error.changed');
  if (plan === 'founder' && P.founder.card) throw errors.conflict('plans.error.needs_card');
  await tx.execute(sql`select pg_advisory_xact_lock(${PLACES_LOCK})`);
  if (plan === 'founder' && !(await offerOf(tx, now)).open) throw errors.conflict('plans.error.no_places');
  await save(tx, id, { state: 'accepted', plan, priceMinor: priceOf(plan), acceptedAt: now, mayShow }, now);
  await audit(tx, who, 'accepted', id, { plan, mayShow });
  return plan;
}
/** Their page is on Yavaya. For a founder the free days begin; for the others, the first month to pay. */
export async function publishClient(tx: Executor, actor: AuthContext | null, id: string, link: string, now = new Date()): Promise<void> {
  const { who, row } = await open(tx, actor, id, ['accepted']);
  const path = ownPath(link);
  if (!path) throw errors.validation('plans.error.link');
  const today = todayOf(now);
  const free = row.plan === 'founder' ? freeDays(today) : null;
  await save(tx, id, { state: free ? 'free' : 'paying', link: path, publishedOn: today, freeUntil: free?.freeUntil ?? null, askOn: row.cardSubscription ? null : free?.askOn ?? null, ...(row.cardSubscription && free ? { chargeOn: free.chargeOn } : {}), ...(free ? {} : { answer: 'yes', paidUntil: addDays(today, -1) }) }, now);
  await audit(tx, who, 'published', id, { path });
  // Last: if the payment company does not answer, nothing was published and it is pressed again.
  if (row.cardSubscription && free) await withCards((stripe) => stripe.moveFirstCharge(row.cardSubscription!, middayOf(free.chargeOn)));
}
/** Only a page of ours, by its path. */
export function ownPath(link: string): string | null {
  try {
    const url = new URL(link.trim(), siteUrl());
    return url.origin === new URL(siteUrl()).origin && url.pathname.length > 1 ? `${url.pathname}${url.search}`.slice(0, 300) : null;
  } catch { return null; }
}
export async function noteWork(tx: Executor, actor: AuthContext | null, id: string, kind: WorkKind, now = new Date()): Promise<void> {
  const { who } = await open(tx, actor, id, ['free', 'paying']);
  await tx.insert(businessWork).values({ clientId: id, kind, doneOn: todayOf(now), byUserId: who.userId });
  await save(tx, id, {}, now);
}
/** The last one of that kind, noted by mistake. */
export async function undoWork(tx: Executor, actor: AuthContext | null, id: string, kind: WorkKind): Promise<void> {
  const { who } = await open(tx, actor, id, ['free', 'paying']);
  const [last] = await tx.select({ id: businessWork.id }).from(businessWork).where(and(eq(businessWork.clientId, id), eq(businessWork.kind, kind))).orderBy(desc(businessWork.createdAt)).limit(1);
  if (!last) return;
  await tx.delete(businessWork).where(eq(businessWork.id, last.id));
  await audit(tx, who, 'work_undone', id, { kind });
}
export async function markAsked(tx: Executor, actor: AuthContext | null, id: string, now = new Date()): Promise<void> {
  await open(tx, actor, id, ['free']);
  await save(tx, id, { askedOn: todayOf(now) }, now);
}
/** What they answered to the person who looks after them. */
export async function noteAnswer(tx: Executor, actor: AuthContext | null, id: string, answer: 'yes' | 'no', now = new Date()): Promise<void> {
  const { who, row } = await open(tx, actor, id, ['free', 'paying']);
  if (row.cardSubscription) await setRenewal(row.cardSubscription, answer === 'yes');
  await save(tx, id, { answer, answeredAt: now, askedOn: todayOf(now) }, now);
  await audit(tx, who, `answered_${answer}`, id);
}
/** Money received by hand or by transfer: a month, at the price that was fixed for them. Nobody types an amount. */
export async function receivePayment(tx: Executor, actor: AuthContext | null, id: string, method: Receipt['method'], now = new Date()): Promise<Receipt> {
  const { who, row } = await open(tx, actor, id, ['free', 'paying']);
  // Twice the same month: by hand and by itself.
  if (row.cardSubscription) throw errors.conflict('plans.error.by_card');
  const today = todayOf(now);
  const { from, until } = nextMonth(row, today);
  const [paid] = await tx.insert(businessPayments).values({ clientId: id, amountMinor: row.priceMinor ?? priceOf(row.plan as PlanKey), currencyCode: row.currencyCode, method, receivedOn: today, coversFrom: from, coversUntil: until, receivedByUserId: who.userId }).returning();
  await save(tx, id, { state: 'paying', answer: 'yes', paidFrom: row.paidFrom ?? from, paidUntil: until, priceUntil: row.priceUntil ?? addDays(addMonths(from, P.founder.keepsMonths), -1) }, now);
  await audit(tx, who, 'paid', id, { number: paid!.number, amountMinor: paid!.amountMinor, method });
  return { id: paid!.id, number: paid!.number, amountMinor: paid!.amountMinor, currency: paid!.currencyCode, method, receivedOn: today, from, until };
}
/** The last receipt, given back or written by mistake. Its number is not used again. */
export async function voidPayment(tx: Executor, actor: AuthContext | null, id: string, now = new Date()): Promise<void> {
  const { who, row } = await open(tx, actor, id, ['paying']);
  const [last, before] = (await receiptsOf(tx, id)).reverse();
  // Money of a card is given back where it was charged, and the clock would write it again.
  if (!last || last.method === 'card') throw errors.conflict('plans.error.changed');
  await tx.update(businessPayments).set({ voidedAt: now }).where(eq(businessPayments.id, last.id));
  await save(tx, id, before ? { paidUntil: before.until } : row.freeUntil ? { state: 'free', paidFrom: null, paidUntil: null, priceUntil: null } : { paidFrom: null, paidUntil: addDays(row.publishedOn ?? todayOf(now), -1), priceUntil: null }, now);
  await audit(tx, who, 'payment_voided', id, { number: last.number });
}
export async function noteClient(tx: Executor, actor: AuthContext | null, id: string, note: string, now = new Date()): Promise<void> {
  await open(tx, actor, id, ['asked', 'accepted', 'free', 'paying', 'ended']);
  const text = line(note, P.noteMaxLength);
  await save(tx, id, { noteSealed: text ? sealPerson(text) : null }, now);
}
/** They leave. What Yavaya gives for free stays with them: nothing of their account is touched here. */
export async function endClient(tx: Executor, actor: AuthContext | null, id: string, now = new Date()): Promise<void> {
  const { who, row } = await open(tx, actor, id, ['asked', 'accepted', 'free', 'paying']);
  await save(tx, id, row.state === 'asked' ? { state: 'discarded' } : { state: 'ended', endedOn: todayOf(now) }, now);
  await audit(tx, who, row.state === 'asked' ? 'discarded' : 'ended', id);
}
