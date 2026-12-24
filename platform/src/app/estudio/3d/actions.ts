'use server';

import { redirect } from 'next/navigation';
import { serverEnv } from '@/config/env';
import { studioWords } from '@/i18n/studio-3d';
import { getTranslator } from '@/i18n/server';
import { currentSession } from '@/server/auth/context';
import { loginHref } from '@/server/auth/return-path';
import { db } from '@/server/db/client';
import { renewPass, startPass } from '@/server/domains/studio-3d/billing';
import { DomainError, toClientError } from '@/server/errors';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { refuseSaleInStoreApp } from '@/server/store-visit';

const PAGE = '/estudio/3d';
/** Matches a UUID; rejects "1". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%5B0-9a-f%5D%7B8%7D%28-%5B0-9a-f%5D%7B4%7D%29%7B3%7D-%5B0-9a-f%5D%7B12%7D%24 */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Does it and says where to go next; a refusal goes back to the page in words. */
async function act(next: (userId: string) => Promise<string>): Promise<never> {
  const session = await currentSession();
  if (!session) redirect(loginHref(PAGE));
  let to: string;
  try {
    to = await next(session.user.userId);
  } catch (error) {
    to = `${PAGE}?${new URLSearchParams({ error: toClientError(error).messageKey })}`;
  }
  redirect(to);
}

export async function takePass(form: FormData): Promise<void> {
  await act(async (userId) => {
    await refuseSaleInStoreApp();
    const limit = await consumeRateLimit(db(), RATE_LIMITS.paymentCheckout, `user:${userId}`);
    if (!limit.allowed) throw new DomainError('rate_limited', 'payments.error.rate_limited');
    const attempt = String(form.get('attempt') ?? '');
    const { locale } = await getTranslator();
    return startPass(db(), { userId, attemptId: UUID.test(attempt) ? attempt : crypto.randomUUID(), appUrl: serverEnv().APP_URL, description: studioWords(locale).checkout });
  });
}

export async function keepPass(form: FormData): Promise<void> {
  await act(async (userId) => {
    await renewPass(db(), userId, form.get('renew') === 'yes');
    return PAGE;
  });
}
