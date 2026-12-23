'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { serverEnv } from '@/config/env';
import { FILM_PACKS, planOf } from '@/config/film-plans';
import type { MessageKey } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { db } from '@/server/db/client';
import { adRequest, orderAd, quoteAd } from '@/server/domains/film-studio/ads';
import { renewFilmPlan, startFilmPack, startFilmPlan } from '@/server/domains/film-studio/billing';
import { agree } from '@/server/domains/film-studio/credits';
import { refresh } from '@/server/domains/film-studio/service';
import { DomainError, toClientError } from '@/server/errors';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { refuseSaleInStoreApp } from '@/server/store-visit';
import { atTheStudio } from './who';

const PAGE = '/estudio';
/** Matches a UUID; rejects "1". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%5B0-9a-f%5D%7B8%7D%28-%5B0-9a-f%5D%7B4%7D%29%7B3%7D-%5B0-9a-f%5D%7B12%7D%24 */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const idIn = (form: FormData, name: string): string => {
  const id = String(form.get(name) ?? '');
  return UUID.test(id) ? id : '';
};

/** Does it and says where to go next; a refusal goes back to the page in words. */
async function act(next: () => Promise<string>): Promise<never> {
  let to: string;
  try {
    to = await next();
  } catch (error) {
    const { messageKey, details } = toClientError(error);
    const numbers = Object.entries(details).filter(([, value]) => typeof value === 'number').map(([key, value]) => [key, String(value)]);
    to = `${PAGE}?${new URLSearchParams([['error', messageKey], ...numbers])}`;
  }
  redirect(to);
}

export async function agreeAction(form: FormData): Promise<void> {
  const { userId } = await atTheStudio();
  if (form.get('agree') === 'yes') await agree(db(), userId);
  revalidatePath(PAGE);
}

export async function priceAction(form: FormData): Promise<void> {
  const who = await atTheStudio();
  await act(async () => `${PAGE}?ask=${await quoteAd(db(), who, adRequest({ listingId: idIn(form, 'listing'), style: form.get('style'), seconds: form.get('seconds'), make: form.get('make') }))}`);
}

export async function orderAction(form: FormData): Promise<void> {
  const who = await atTheStudio();
  await act(async () => {
    await orderAd(db(), who, idIn(form, 'ask') || crypto.randomUUID());
    return `${PAGE}#videos`;
  });
}

/** While the page is open, it asks how the films are going. */
export async function lookAction(): Promise<void> {
  await atTheStudio();
  await refresh(db());
  revalidatePath(PAGE);
}

export async function buyAction(form: FormData): Promise<void> {
  const { userId } = await atTheStudio();
  await act(async () => {
    await refuseSaleInStoreApp();
    const limit = await consumeRateLimit(db(), RATE_LIMITS.paymentCheckout, `user:${userId}`);
    if (!limit.allowed) throw new DomainError('rate_limited', 'payments.error.rate_limited');
    const { t } = await getTranslator();
    const purchase = { userId, attemptId: idIn(form, 'attempt') || crypto.randomUUID(), appUrl: serverEnv().APP_URL };
    const plan = planOf(form.get('plan'));
    if (plan) return startFilmPlan(db(), { ...purchase, key: plan.key, description: t('ads.plan.checkout', { plan: t(`ads.plan.${plan.key}` as MessageKey), credits: plan.monthlyCredits }) });
    const key = String(form.get('pack') ?? '');
    return startFilmPack(db(), { ...purchase, key, description: t('ads.pack.checkout', { credits: FILM_PACKS.find((pack) => pack.key === key)?.credits ?? 0 }) });
  });
}

export async function renewAction(form: FormData): Promise<void> {
  const { userId } = await atTheStudio();
  await act(async () => {
    await renewFilmPlan(db(), userId, form.get('renew') === 'yes');
    return PAGE;
  });
}
