import 'server-only';
import { and, eq, isNotNull, notExists, inArray, sql } from 'drizzle-orm';
import { creditsFor, PACK_MONTHS, planOf, rankOf, type FilmPlanKey } from '@/config/film-plans';
import type { Executor } from '@/server/db/client';
import { cleanupTasks, filmCreditAccounts, filmCreditLedger, filmJobs, filmPlans } from '@/server/db/schema';
import { errors } from '@/server/errors';

/**
 * Credits for films (docs/STUDIO-PLANS.md): what a member has, and every
 * movement of it.
 *
 * Two purses. The plan's is filled at the start of each month that was paid
 * and does not add up; the bought one lasts a year. A film is paid for whole
 * before it is asked for, from the plan's first, and neither goes below zero:
 * nobody can spend what was not paid. A film that did not come out gives its
 * credits back, each to the purse that it came from.
 *
 * A movement is unique per (member, reason, reference), so paying or giving
 * back twice for the same thing changes nothing.
 */
export type Held = { plan: FilmPlanKey; canceling: boolean; periodStart: Date; periodEnd: Date; subscriptionId: string } | null;

/** The plan in force. One whose month is over counts as none until its renewal is known. */
export async function heldPlan(executor: Executor, userId: string, now = new Date()): Promise<Held> {
  const [row] = await executor.select().from(filmPlans).where(eq(filmPlans.userId, userId)).limit(1);
  const plan = planOf(row?.plan);
  if (!row || !plan || row.status === 'ended' || row.periodEnd <= now) return null;
  return { plan: plan.key, canceling: row.status === 'canceling', periodStart: row.periodStart, periodEnd: row.periodEnd, subscriptionId: row.providerSubscriptionId };
}

type Account = typeof filmCreditAccounts.$inferSelect;
type Move = { plan: number; bought: number; reason: 'month' | 'over' | 'bought' | 'lapsed' | 'film' | 'back'; reference: string };

async function move(tx: Executor, account: Account, by: Move, also: Partial<Pick<Account, 'periodKey' | 'boughtUntil'>> = {}): Promise<Account | null> {
  const next = { ...account, planCredits: account.planCredits + by.plan, boughtCredits: account.boughtCredits + by.bought, ...also, updatedAt: new Date() };
  const written = await tx.insert(filmCreditLedger).values({ userId: account.userId, planDelta: by.plan, boughtDelta: by.bought, reason: by.reason, reference: by.reference, planAfter: next.planCredits, boughtAfter: next.boughtCredits }).onConflictDoNothing().returning({ id: filmCreditLedger.id });
  if (!written.length) return null;
  const { userId, ...values } = next;
  await tx.update(filmCreditAccounts).set(values).where(eq(filmCreditAccounts.userId, userId));
  return next;
}

/** The member's purses, held for this transaction and brought up to today. */
async function settled(tx: Executor, userId: string, now: Date): Promise<{ account: Account; held: Held }> {
  await tx.insert(filmCreditAccounts).values({ userId }).onConflictDoNothing();
  let [account] = (await tx.select().from(filmCreditAccounts).where(eq(filmCreditAccounts.userId, userId)).for('update')) as [Account];
  const held = await heldPlan(tx, userId, now);
  if (account.boughtCredits > 0 && account.boughtUntil && account.boughtUntil <= now) account = (await move(tx, account, { plan: 0, bought: -account.boughtCredits, reason: 'lapsed', reference: account.boughtUntil.toISOString() })) ?? account;
  const key = held ? `${held.plan}:${held.subscriptionId}:${held.periodStart.toISOString()}` : '';
  if (key === account.periodKey) return { account, held };
  if (!held) {
    // The month that was paid is over. What it gave does not wait for another one.
    const over = await move(tx, account, { plan: -account.planCredits, bought: 0, reason: 'over', reference: account.periodKey }, { periodKey: '' });
    return { account: over ?? account, held };
  }
  const full = planOf(held.plan)!.monthlyCredits;
  // Who moves up in the middle of a month keeps what was left: they paid for it.
  const before = account.periodKey.split(':')[0];
  const up = planOf(before) !== undefined && rankOf(before as FilmPlanKey) < rankOf(held.plan);
  const target = up ? full + account.planCredits : full;
  return { account: (await move(tx, account, { plan: target - account.planCredits, bought: 0, reason: 'month', reference: key }, { periodKey: key })) ?? account, held };
}

export type Purse = { held: Held; planCredits: number; boughtCredits: number; boughtUntil: Date | null; available: number; agreedAt: Date | null };

export async function purse(executor: Executor, userId: string, now = new Date()): Promise<Purse> {
  return executor.transaction(async (tx) => {
    const { account, held } = await settled(tx, userId, now);
    return { held, planCredits: account.planCredits, boughtCredits: account.boughtCredits, boughtUntil: account.boughtCredits > 0 ? account.boughtUntil : null, available: account.planCredits + account.boughtCredits, agreedAt: account.agreedAt };
  });
}

/** They are of age and take the studio's rules. */
export async function agree(executor: Executor, userId: string): Promise<void> {
  const agreedAt = new Date();
  await executor.insert(filmCreditAccounts).values({ userId, agreedAt }).onConflictDoUpdate({ target: filmCreditAccounts.userId, set: { agreedAt } });
}

/** Pays for one film, whole, or refuses. Inside the transaction that lets the film go. */
export async function payForFilm(tx: Executor, params: { userId: string; filmId: string; seconds: number; now?: Date }): Promise<void> {
  const { account } = await settled(tx, params.userId, params.now ?? new Date());
  const cost = creditsFor(params.seconds);
  const plan = Math.min(cost, account.planCredits);
  if (cost - plan > account.boughtCredits) throw errors.validation('ads.error.credits', { cost, have: account.planCredits + account.boughtCredits });
  if (!(await move(tx, account, { plan: -plan, bought: plan - cost, reason: 'film', reference: params.filmId }))) throw errors.conflict('film.error.begun');
}

const NOT_MADE = ['failed', 'nsfw', 'canceled'];

/** Gives back what was paid for every film that did not come out. Whoever finds one first does it, once. */
export async function giveBack(executor: Executor): Promise<number> {
  const already = executor.select({ one: sql`1` }).from(filmCreditLedger).where(and(eq(filmCreditLedger.reason, 'back'), sql`${filmCreditLedger.reference} = ${filmJobs.id}::text`));
  const lost = await executor.select({ id: filmJobs.id, userId: filmJobs.ownerUserId }).from(filmJobs).where(and(inArray(filmJobs.state, NOT_MADE), isNotNull(filmJobs.credits), notExists(already)));
  let returned = 0;
  for (const film of lost) {
    await executor.transaction(async (tx) => {
      const [paid] = await tx.select().from(filmCreditLedger).where(and(eq(filmCreditLedger.userId, film.userId), eq(filmCreditLedger.reason, 'film'), eq(filmCreditLedger.reference, film.id))).limit(1);
      if (!paid) return;
      const { account } = await settled(tx, film.userId, new Date());
      if (await move(tx, account, { plan: -paid.planDelta, bought: -paid.boughtDelta, reason: 'back', reference: film.id })) returned += 1;
    });
  }
  return returned;
}

/** Credits bought, once per payment. All that were bought last a year from the newest. */
export async function addBought(tx: Executor, params: { userId: string; credits: number; reference: string; now?: Date }): Promise<void> {
  const now = params.now ?? new Date();
  const { account } = await settled(tx, params.userId, now);
  const boughtUntil = new Date(now);
  boughtUntil.setUTCMonth(boughtUntil.getUTCMonth() + PACK_MONTHS);
  await move(tx, account, { plan: 0, bought: params.credits, reason: 'bought', reference: params.reference }, { boughtUntil });
}

/**
 * A plan begins or goes on for another month: the dates are the payment
 * provider's. One that it replaces is written down to be stopped there, with
 * the same insistence as after a deleted account (ops/cleanup.ts): two plans
 * must never go on charging.
 */
export async function setFilmPlan(tx: Executor, params: { userId: string; plan: FilmPlanKey; subscriptionId: string; periodStart: Date; periodEnd: Date; canceling?: boolean }): Promise<void> {
  const [before] = await tx.select().from(filmPlans).where(eq(filmPlans.userId, params.userId)).for('update');
  if (before && before.status !== 'ended' && before.providerSubscriptionId !== params.subscriptionId) await tx.insert(cleanupTasks).values({ kind: 'subscription', ref: before.providerSubscriptionId });
  const values = { plan: params.plan, status: params.canceling ? 'canceling' : 'active', providerSubscriptionId: params.subscriptionId, periodStart: params.periodStart, periodEnd: params.periodEnd, updatedAt: new Date() };
  await tx.insert(filmPlans).values({ userId: params.userId, ...values }).onConflictDoUpdate({ target: filmPlans.userId, set: values });
}
