import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq, gt, isNotNull, lte, or } from 'drizzle-orm';
import { addDays, addMonths, daysBetween } from '@/config/business-calendar';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import type { Database, Executor } from '@/server/db/client';
import { businessClients, businessPayments } from '@/server/db/schema';
import { DomainError, errors } from '@/server/errors';
import { recordAudit } from '@/server/domains/audit/service';
import { createTranslator } from '@/i18n';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { sayFull } from '@/ui/plans/say';
import { cards, cardsReady, middayOf, withCards } from './billing';
import { codeHash, offerOf, openCode, openEmail, planUrl, sealEmail, todayOf, type Client } from './base';
import { mailBusiness, type Mail } from './mail';
import { tellTeam } from './team';

/**
 * The card of a business (docs/PLANS-BUSINESS.md, "The card"). The owner's order of 26 December 2026: it is registered at the start, that
 * day C$0 is charged, and when the free days end the month is charged by itself, until they cancel. What the payment company says is
 * what counts: nothing here believes the browser.
 */
const MONEY = (minor: number) => formatLocalPrice(minor, P.currency, 'es');
const audit = (tx: Executor, action: string, subjectId: string, metadata: Record<string, unknown> = {}) => recordAudit(tx, { actorType: 'system', action: `plans.${action}`, subjectType: 'business_client', subjectId, metadata });
const lockOne = async (tx: Executor, id: string): Promise<Client | null> => (await tx.select().from(businessClients).where(eq(businessClients.id, id)).limit(1).for('update'))[0] ?? null;

/** Opens the page where the card is registered. `agreed`: they ticked that it will be charged by itself. */
export async function startCard(database: Database, code: string, agreed: boolean, mayShow = false, now = new Date()): Promise<string> {
  if (!agreed) throw errors.validation('plans.error.agree');
  const [row] = await database.select().from(businessClients).where(eq(businessClients.codeHash, codeHash(code))).limit(1);
  if (!row || row.state === 'discarded') throw errors.notFound('plan');
  if (row.state !== 'asked') throw errors.conflict('plans.error.changed');
  if (!cardsReady()) throw new DomainError('integration_unconfigured', 'plans.error.card');
  if (!(await offerOf(database, now)).open) throw errors.conflict('plans.error.no_places');
  // One page at a time, or two cards could be registered for one business.
  if (row.cardSession) {
    if (await confirmCard(database, row.id, now)) throw errors.conflict('plans.error.changed');
    await withCards((stripe) => stripe.closeFreeStart(row.cardSession!)).catch(() => undefined);
  }
  const t = createTranslator('es');
  const back = planUrl(openCode(row.codeSealed));
  const { founder } = P;
  const { id, url } = await withCards((stripe) => stripe.createFreeStart({
    reference: `plan-${row.id}-${randomUUID()}`, money: { amountMinor: founder.priceMinor, currency: P.currency }, description: t('plans.stripe.name', { name: row.name }), freeDays: founder.freeDays,
    note: t('plans.stripe.note', { days: founder.freeDays, price: MONEY(founder.priceMinor), zero: MONEY(0) }), returnUrl: `${back}?tarjeta=1`, cancelUrl: back,
  }));
  await database.transaction(async (tx) => {
    await tx.update(businessClients).set({ cardSession: id, mayShow, updatedAt: now }).where(eq(businessClients.id, row.id));
    await audit(tx, 'card_agreed', row.id, { priceMinor: founder.priceMinor, freeDays: founder.freeDays });
  });
  return url;
}

/** Whether their card is registered, as the payment company says. Here the place is taken and the price is fixed. */
export async function confirmCard(database: Database, id: string, now = new Date()): Promise<boolean> {
  const [before] = await database.select().from(businessClients).where(eq(businessClients.id, id)).limit(1);
  if (!before?.cardSession) return before?.cardOn != null;
  const session = before.cardSession;
  const read = await withCards((stripe) => stripe.readFreeStart(session));
  if (read.status === 'open') return false;
  const { subscription, email } = read;
  const chargeOn = addDays(todayOf(now), P.founder.freeDays);
  const done = await database.transaction(async (tx) => {
    const row = await lockOne(tx, id);
    if (!row || row.cardSession !== session) return null;
    if (!subscription || row.state !== 'asked') {
      // It ran out, or they had left: a subscription without a plan is stopped by the clock (`cardUpkeep`).
      await tx.update(businessClients).set({ cardSession: null, ...(subscription ? { cardSubscription: subscription } : {}), updatedAt: now }).where(eq(businessClients.id, id));
      return null;
    }
    // The places are looked at when the page is opened. Whoever was already on it keeps the price that it showed them.
    await tx.update(businessClients).set({ state: 'accepted', plan: 'founder', priceMinor: P.founder.priceMinor, acceptedAt: now, answer: 'yes', answeredAt: now, cardSession: null, cardSubscription: subscription, cardOn: now, chargeOn, emailSealed: email ? sealEmail(email) : null, updatedAt: now }).where(eq(businessClients.id, id));
    await audit(tx, 'card_registered', id);
    await tellTeam(tx, id, 'card', { name: row.name, town: row.town });
    return row;
  });
  if (done && email) await write(done, email, 'start');
  return done !== null;
}

/** By their address, when they come back from the page of the card. */
export async function confirmByCode(database: Database, code: string, now = new Date()): Promise<boolean> {
  const [row] = await database.select({ id: businessClients.id }).from(businessClients).where(eq(businessClients.codeHash, codeHash(code))).limit(1);
  return row ? confirmCard(database, row.id, now) : false;
}

const write = (row: Client, email: string, what: Mail, more: { date?: string; url?: string } = {}) => mailBusiness(email, what, { name: row.name, days: P.founder.freeDays, price: MONEY(row.priceMinor ?? P.founder.priceMinor), zero: MONEY(0), date: more.date ? sayFull(more.date, 'es') : '' }, more.url ?? planUrl(openCode(row.codeSealed)));

/** Where a month that did not go through is paid with another card. Asked at that moment: the address changes. */
export async function payWithAnother(subscription: string): Promise<string | null> {
  return cards()?.lastBill(subscription).then((bill) => bill?.payUrl ?? null, () => null) ?? null;
}

const OVER = ['canceled', 'unpaid', 'incomplete_expired'];
export type CardWork = { registered: number; moved: number; warned: number; charged: number; troubled: number; stopped: number };
/** By the clock: pages that were closed half way, days that have to move, the e-mail before the first charge, and each month that was charged. */
export async function cardUpkeep(database: Database, now = new Date()): Promise<CardWork> {
  const work: CardWork = { registered: 0, moved: 0, warned: 0, charged: 0, troubled: 0, stopped: 0 };
  const stripe = cards();
  if (!stripe) return work;
  const today = todayOf(now);
  const each = async (rows: Client[], name: string, act: (row: Client) => Promise<void>) => { for (const row of rows) try { await act(row); } catch (error) { console.error('business plan card:', name, error instanceof Error ? error.message : 'failed'); } };

  await each(await database.select().from(businessClients).where(isNotNull(businessClients.cardSession)), 'confirm', async (row) => { if (await confirmCard(database, row.id, now)) work.registered += 1; });

  // Whoever left, however they left, is not charged again. It stays written until the payment company says so.
  await each(await database.select().from(businessClients).where(and(isNotNull(businessClients.cardSubscription), or(eq(businessClients.state, 'ended'), eq(businessClients.state, 'discarded'), eq(businessClients.state, 'asked')))), 'stop', async (row) => {
    const { status } = await stripe.getSubscription(row.cardSubscription!);
    if (!OVER.includes(status)) await stripe.cancelSubscription(row.cardSubscription!, 'now');
    await database.update(businessClients).set({ cardSubscription: null, chargeOn: null, cardTrouble: false }).where(eq(businessClients.id, row.id));
    work.stopped += 1;
  });

  // Their page is not published yet: the free days have not begun, and the charge waits.
  await each(await database.select().from(businessClients).where(and(eq(businessClients.state, 'accepted'), isNotNull(businessClients.cardSubscription), lte(businessClients.chargeOn, addDays(today, P.warnDaysBefore + 1)))), 'move', async (row) => {
    const chargeOn = addDays(today, P.founder.freeDays);
    await stripe.moveFirstCharge(row.cardSubscription!, middayOf(chargeOn));
    await database.update(businessClients).set({ chargeOn }).where(eq(businessClients.id, row.id));
    work.moved += 1;
  });

  // One e-mail before the first charge, and never on the day itself: "cancela antes de esa fecha" would be too late.
  await each(await database.select().from(businessClients).where(and(eq(businessClients.state, 'free'), eq(businessClients.answer, 'yes'), isNotNull(businessClients.cardSubscription), gt(businessClients.chargeOn, today), lte(businessClients.chargeOn, addDays(today, P.warnDaysBefore)))), 'warn', async (row) => {
    if (!row.chargeOn || row.warnedFor === row.chargeOn) return;
    // Written down only when it went out: if the mail is down it is tried again, and after a day the team is told to write.
    if (await write(row, openEmail(row.emailSealed), 'warn', { date: row.chargeOn })) { await database.update(businessClients).set({ warnedFor: row.chargeOn }).where(eq(businessClients.id, row.id)); work.warned += 1; return; }
    if (daysBetween(today, row.chargeOn) < P.warnDaysBefore) await tellTeam(database, row.id, 'warn', { name: row.name, town: row.town }, row.chargeOn);
  });

  // The day of the charge, and after it.
  await each(await database.select().from(businessClients).where(and(or(eq(businessClients.state, 'free'), eq(businessClients.state, 'paying')), isNotNull(businessClients.cardSubscription), or(lte(businessClients.chargeOn, today), eq(businessClients.cardTrouble, true)))), 'charge', async (row) => {
    const [{ status }, bill] = [await stripe.getSubscription(row.cardSubscription!), await stripe.lastBill(row.cardSubscription!)];
    if (bill?.paid && bill.amountMinor > 0 && bill.from && bill.until && (await noteCharge(database, row.id, { amountMinor: bill.amountMinor, from: todayOf(bill.from), next: todayOf(bill.until) }, now))) {
      work.charged += 1;
      await write(row, openEmail(row.emailSealed), 'charged', { date: todayOf(bill.until) });
      return;
    }
    if (OVER.includes(status)) { await endOf(database, row, now); work.stopped += 1; return; }
    if (status !== 'past_due') return;
    if (row.chargeOn && row.chargeOn < addDays(today, -P.graceDays)) { await stripe.cancelSubscription(row.cardSubscription!, 'now'); await endOf(database, row, now); work.stopped += 1; return; }
    if (row.cardTrouble) return;
    await database.transaction(async (tx) => {
      await tx.update(businessClients).set({ cardTrouble: true, updatedAt: now }).where(eq(businessClients.id, row.id));
      await tellTeam(tx, row.id, 'trouble', { name: row.name, town: row.town }, row.chargeOn ?? today);
    });
    await write(row, openEmail(row.emailSealed), 'trouble', bill?.payUrl ? { url: bill.payUrl } : {});
    work.troubled += 1;
  });
  return work;
}

/** A month that was charged, once: the same bill read again writes nothing. */
async function noteCharge(database: Database, id: string, { amountMinor, from, next }: { amountMinor: number; from: string; next: string }, now: Date): Promise<boolean> {
  return database.transaction(async (tx) => {
    const row = await lockOne(tx, id);
    if (!row) return false;
    const [had] = await tx.select({ id: businessPayments.id }).from(businessPayments).where(and(eq(businessPayments.clientId, id), eq(businessPayments.method, 'card'), eq(businessPayments.coversFrom, from))).limit(1);
    if (had) return false;
    const until = addDays(next, -1);
    const [paid] = await tx.insert(businessPayments).values({ clientId: id, amountMinor, currencyCode: row.currencyCode, method: 'card', receivedOn: todayOf(now), coversFrom: from, coversUntil: until }).returning();
    await tx.update(businessClients).set({ state: 'paying', paidFrom: row.paidFrom ?? from, paidUntil: until, chargeOn: next, cardTrouble: false, priceUntil: row.priceUntil ?? addDays(addMonths(from, P.founder.keepsMonths), -1), updatedAt: now }).where(eq(businessClients.id, id));
    await audit(tx, 'card_charged', id, { number: paid!.number, amountMinor });
    return true;
  });
}
async function endOf(database: Database, row: Client, now: Date): Promise<void> {
  await database.transaction(async (tx) => {
    await tx.update(businessClients).set({ state: 'ended', endedOn: todayOf(now), cardSubscription: null, chargeOn: null, cardTrouble: false, updatedAt: now }).where(eq(businessClients.id, row.id));
    await tellTeam(tx, row.id, 'ended', { name: row.name, town: row.town }, todayOf(now));
  });
}
