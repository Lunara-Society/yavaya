import 'server-only';
import { and, eq, lt, ne } from 'drizzle-orm';
import { STUDIO_3D } from '@/config/studio-3d';
import type { Database } from '@/server/db/client';
import { studioPasses, users } from '@/server/db/schema';
import { DomainError, errors } from '@/server/errors';
import { isAdmin } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { memberCountry, routeFor } from '@/server/domains/payments/routing';
import { startCheckout, stripeProvider } from '@/server/domains/payments/service';
import { heldPass, setPass } from './pass';

/** Paying for the 3D studio (docs/STUDIO-3D.md): beginning, stopping, and learning of each renewal. */
export const passesReady = (): boolean => STUDIO_3D.open && stripeProvider() !== null;

export async function startPass(database: Database, params: { userId: string; attemptId: string; appUrl: string; description: string }): Promise<string> {
  if (!passesReady()) throw new DomainError('integration_unconfigured', 'studio3d.error.closed');
  if (routeFor(await memberCountry(database, params.userId)).status !== 'ready') throw new DomainError('integration_unconfigured', 'payments.error.country');
  const [user] = await database.select({ status: users.status }).from(users).where(eq(users.id, params.userId)).limit(1);
  if (user?.status !== 'active') throw new DomainError('forbidden', 'payments.error.account');
  // Test cards are not money: with them only an administrator can buy.
  if (stripeProvider()?.testMode() && !(await isAdmin(database, params.userId))) throw errors.integrationUnconfigured('payments');
  if (await heldPass(database, params.userId)) throw errors.conflict('studio3d.error.already');
  const base = params.appUrl.replace(/\/$/, '');
  const { redirectUrl } = await startCheckout(database, {
    domain: 'studio_pass',
    providerKey: 'stripe',
    userId: params.userId,
    amountMinor: STUDIO_3D.priceMinor,
    currency: STUDIO_3D.currency,
    intent: { pass: 'studio_3d' },
    idempotencyKey: `studio_pass:${params.userId}:${params.attemptId}`,
    description: params.description,
    returnUrl: `${base}/api/payments/stripe/return?next=studio3d`,
    cancelUrl: `${base}/estudio/3d?purchase=cancelled`,
    recurring: 'month',
  });
  return redirectUrl;
}

/** Stops or takes up again the renewal. What was paid lasts to its end. It works with sales closed too: nobody is kept paying. */
export async function renewPass(database: Database, userId: string, renew: boolean): Promise<void> {
  const held = await heldPass(database, userId);
  if (!held || held.canceling !== renew) throw errors.conflict('studio3d.error.no_pass');
  const stripe = stripeProvider();
  if (!stripe) throw errors.integrationUnconfigured('payments');
  if (renew) await stripe.resumeSubscription(held.subscriptionId);
  else await stripe.cancelSubscription(held.subscriptionId, 'period_end');
  await database.transaction(async (tx) => {
    await tx.update(studioPasses).set({ status: renew ? 'active' : 'canceling', updatedAt: new Date() }).where(eq(studioPasses.userId, userId));
    await recordAudit(tx, { actorType: 'user', actorUserId: userId, action: renew ? 'studio_3d.pass_resumed' : 'studio_3d.pass_cancelled', subjectType: 'user', subjectId: userId, metadata: {} });
  });
}

const OVER = ['canceled', 'unpaid', 'incomplete_expired'];

/** The payment provider renews by itself; this only learns of it, for each pass whose month is over. */
export async function passUpkeep(database: Database, now = new Date()): Promise<{ renewed: number; ended: number }> {
  const due = await database.select().from(studioPasses).where(and(ne(studioPasses.status, 'ended'), lt(studioPasses.periodEnd, now)));
  const stripe = due.length ? stripeProvider() : null;
  let [renewed, ended] = [0, 0];
  if (!stripe) return { renewed, ended };
  for (const row of due) {
    try {
      const sub = await stripe.getSubscription(row.providerSubscriptionId);
      if (['active', 'trialing'].includes(sub.status) && sub.periodStart && sub.periodEnd && sub.periodEnd > row.periodEnd) {
        const period = { periodStart: sub.periodStart, periodEnd: sub.periodEnd };
        await database.transaction(async (tx) => {
          await setPass(tx, { userId: row.userId, subscriptionId: row.providerSubscriptionId, ...period, canceling: sub.cancelAtPeriodEnd });
          await recordAudit(tx, { actorType: 'system', action: 'studio_3d.pass_renewed', subjectType: 'user', subjectId: row.userId, metadata: {} });
        });
        renewed += 1;
      } else if (OVER.includes(sub.status)) {
        await database.update(studioPasses).set({ status: 'ended', updatedAt: now }).where(eq(studioPasses.userId, row.userId));
        ended += 1;
      }
      // Any other answer: they are still trying the card. Until it is paid, there is no pass.
    } catch (error) {
      console.error('studio pass upkeep', error instanceof Error ? error.name : 'failed');
    }
  }
  return { renewed, ended };
}
