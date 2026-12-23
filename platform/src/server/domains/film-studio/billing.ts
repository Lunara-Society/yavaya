import 'server-only';
import { and, eq, lt, ne } from 'drizzle-orm';
import { FILM_CURRENCY, FILM_PACKS, FILM_SALES, planOf, rankOf, type FilmPlanKey } from '@/config/film-plans';
import type { Database } from '@/server/db/client';
import { filmPlans, users } from '@/server/db/schema';
import { DomainError, errors } from '@/server/errors';
import { isAdmin } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { memberCountry, routeFor } from '@/server/domains/payments/routing';
import { startCheckout, stripeProvider } from '@/server/domains/payments/service';
import { heldPlan, setFilmPlan } from './credits';

/** Paying for the studio (docs/STUDIO-PLANS.md): the monthly plans, more credits, and stopping. Nothing here begins while FILM_SALES is closed. */
export const salesReady = (): boolean => FILM_SALES.open && stripeProvider() !== null;

async function mayPay(database: Database, userId: string): Promise<void> {
  if (!salesReady()) throw new DomainError('integration_unconfigured', 'ads.error.closed');
  if (routeFor(await memberCountry(database, userId)).status !== 'ready') throw new DomainError('integration_unconfigured', 'payments.error.country');
  const [user] = await database.select({ status: users.status }).from(users).where(eq(users.id, userId)).limit(1);
  if (user?.status !== 'active') throw new DomainError('forbidden', 'payments.error.account');
  // Test cards are not money: with them only an administrator can buy.
  if (stripeProvider()?.testMode() && !(await isAdmin(database, userId))) throw errors.integrationUnconfigured('payments');
}

type Purchase = { userId: string; key: string; attemptId: string; appUrl: string; description: string };
const addresses = (appUrl: string) => {
  const base = appUrl.replace(/\/$/, '');
  return { returnUrl: `${base}/api/payments/stripe/return?next=studio`, cancelUrl: `${base}/estudio?purchase=cancelled` };
};

export async function startFilmPlan(database: Database, params: Purchase): Promise<string> {
  await mayPay(database, params.userId);
  const plan = planOf(params.key);
  if (!plan) throw errors.validation('ads.error.plan');
  const held = await heldPlan(database, params.userId);
  if (held?.plan === plan.key && !held.canceling) throw errors.conflict('ads.error.already');
  if (held && rankOf(held.plan) > rankOf(plan.key)) throw errors.conflict('ads.error.smaller');
  const { redirectUrl } = await startCheckout(database, { domain: 'film_plan', providerKey: 'stripe', userId: params.userId, amountMinor: plan.priceMinor, currency: FILM_CURRENCY, intent: { plan: plan.key }, idempotencyKey: `film_plan:${params.userId}:${params.attemptId}`, description: params.description, ...addresses(params.appUrl), recurring: 'month' });
  return redirectUrl;
}

/** More credits are for who has a plan, as in Higgsfield's. */
export async function startFilmPack(database: Database, params: Purchase): Promise<string> {
  await mayPay(database, params.userId);
  const pack = FILM_PACKS.find((one) => one.key === params.key);
  if (!pack) throw errors.validation('ads.error.plan');
  if (!(await heldPlan(database, params.userId))) throw errors.conflict('ads.error.plan_first');
  const { redirectUrl } = await startCheckout(database, { domain: 'film_credits', providerKey: 'stripe', userId: params.userId, amountMinor: pack.priceMinor, currency: FILM_CURRENCY, intent: { credits: pack.credits }, idempotencyKey: `film_credits:${params.userId}:${params.attemptId}`, description: params.description, ...addresses(params.appUrl) });
  return redirectUrl;
}

/** Stops or takes up again the renewal. What was paid lasts to its end. It works with sales closed too: nobody is kept paying. */
export async function renewFilmPlan(database: Database, userId: string, renew: boolean): Promise<void> {
  const held = await heldPlan(database, userId);
  if (!held || held.canceling !== renew) throw errors.conflict('ads.error.no_plan');
  const stripe = stripeProvider();
  if (!stripe) throw errors.integrationUnconfigured('payments');
  if (renew) await stripe.resumeSubscription(held.subscriptionId);
  else await stripe.cancelSubscription(held.subscriptionId, 'period_end');
  await database.transaction(async (tx) => {
    await tx.update(filmPlans).set({ status: renew ? 'active' : 'canceling', updatedAt: new Date() }).where(eq(filmPlans.userId, userId));
    await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: renew ? 'film_studio.plan_resumed' : 'film_studio.plan_cancelled', subjectType: 'user', subjectId: userId, metadata: { plan: held.plan } });
  });
}

const OVER = ['canceled', 'unpaid', 'incomplete_expired'];

/** The payment provider renews by itself; this only learns of it, for each plan whose month is over. */
export async function filmPlansUpkeep(database: Database, now = new Date()): Promise<{ renewed: number; ended: number }> {
  const due = await database.select().from(filmPlans).where(and(ne(filmPlans.status, 'ended'), lt(filmPlans.periodEnd, now)));
  const stripe = due.length ? stripeProvider() : null;
  let renewed = 0;
  let ended = 0;
  if (!stripe) return { renewed, ended };
  for (const row of due) {
    try {
      const sub = await stripe.getSubscription(row.providerSubscriptionId);
      if (['active', 'trialing'].includes(sub.status) && sub.periodStart && sub.periodEnd && sub.periodEnd > row.periodEnd) {
        const period = { periodStart: sub.periodStart, periodEnd: sub.periodEnd };
        await database.transaction(async (tx) => {
          await setFilmPlan(tx, { userId: row.userId, plan: row.plan as FilmPlanKey, subscriptionId: row.providerSubscriptionId, ...period, canceling: sub.cancelAtPeriodEnd });
          await recordAudit(tx, { actorType: 'system', action: 'film_studio.plan_renewed', subjectType: 'user', subjectId: row.userId, metadata: { plan: row.plan } });
        });
        renewed += 1;
      } else if (OVER.includes(sub.status)) {
        await database.update(filmPlans).set({ status: 'ended', updatedAt: now }).where(eq(filmPlans.userId, row.userId));
        ended += 1;
      }
      // Any other answer: they are still trying the card. Until it is paid, the plan counts as none.
    } catch (error) {
      console.error('film plan upkeep', error instanceof Error ? error.name : 'failed');
    }
  }
  return { renewed, ended };
}
