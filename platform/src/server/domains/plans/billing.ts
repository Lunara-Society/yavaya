import 'server-only';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import type { StripeProvider } from '@/server/domains/payments/providers/stripe';
import { stripeProvider } from '@/server/domains/payments/service';
import { DomainError } from '@/server/errors';
import { wallTimeToInstant } from '@/server/time/zoned';

/** What "Planes para negocios" asks of the payment company (docs/PLANS-BUSINESS.md). The number of the card is written on its page and never comes here. */
export function cards(): StripeProvider | null {
  const stripe = stripeProvider();
  // Test cards are not money: a business that registers one on the real site would never pay.
  return stripe && !(stripe.testMode() && process.env.NODE_ENV === 'production') ? stripe : null;
}
/** Takes a place with a card, today. */
export const cardsReady = (): boolean => P.founder.card && cards() !== null;
/** Whoever pressed has to hear that it did not work: a cancellation that failed in silence would be charged. */
export async function withCards<T>(ask: (stripe: StripeProvider) => Promise<T>): Promise<T> {
  const stripe = cards();
  if (!stripe) throw new DomainError('integration_unconfigured', 'plans.error.card');
  try { return await ask(stripe); } catch (error) {
    console.error('business plan card:', error instanceof Error ? error.message : 'failed');
    throw new DomainError('integration_unconfigured', 'plans.error.card');
  }
}
/** Whether the next month is charged. Stopping it leaves what is free, or paid, to its end. */
export const setRenewal = (subscription: string, renew: boolean): Promise<void> => withCards((stripe) => (renew ? stripe.resumeSubscription(subscription) : stripe.cancelSubscription(subscription, 'period_end')));
/** Midday of that day in Nicaragua: nobody is charged while they sleep on their last free day. */
export const middayOf = (day: string): Date => wallTimeToInstant(`${day}T12:00`, P.timeZone)!;
