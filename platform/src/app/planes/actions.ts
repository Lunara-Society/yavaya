'use server';

import { redirect } from 'next/navigation';
import type { MessageKey } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { currentSession, requestContext } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { offerOf } from '@/server/domains/plans/base';
import { cardsReady } from '@/server/domains/plans/billing';
import { startCard } from '@/server/domains/plans/card';
import { answerPlan, askForPlan, keepPlan } from '@/server/domains/plans/public';
import { signInPath } from '@/server/auth/sign-in-path';
import { DomainError, isDomainError } from '@/server/errors';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';

/** "Planes para negocios" (docs/PLANS-BUSINESS.md), for whoever asks and for whoever has the address of a plan. */
const PAGE = '/planes';
const field = (form: FormData, name: string, most = 200) => String(form.get(name) ?? '').slice(0, most);
const allowed = async (what: string) => (await consumeRateLimit(db(), RATE_LIMITS.planNetwork, `${what}:${(await requestContext()).addressHash ?? 'unknown'}`)).allowed;

export async function askAction(_: { error: string } | null, form: FormData): Promise<{ error: string } | null> {
  let next: string;
  try {
    if (!(await allowed('ask'))) throw new DomainError('rate_limited', 'plans.error.wait');
    const session = await currentSession();
    const [agreed, mayShow] = [form.get('agree') === 'yes', form.get('show') === 'yes'];
    // Before anything is kept: with the promotion open and the tick missing, nobody is written down.
    if (cardsReady() && !agreed && (await offerOf(db(), new Date())).open) throw new DomainError('validation_failed', 'plans.error.agree');
    const { code } = await db().transaction((tx) => askForPlan(tx, { name: field(form, 'name'), what: field(form, 'what'), town: field(form, 'town'), person: field(form, 'person'), phone: field(form, 'phone', 40) }, session?.user.userId ?? null));
    next = code ? `${PAGE}/mi/${code}?nuevo=1` : `${PAGE}?gracias=1`;
    // Straight on to their card. If its page does not answer, their own page has the button.
    if (code && agreed && cardsReady()) next = await startCard(db(), code, true, mayShow).catch(() => next);
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    return { error: (await getTranslator()).t(error.messageKey as MessageKey) };
  }
  redirect(next);
}
/** What did not work is said on their page: a cancellation that failed and looked done would be charged. */
async function onMine(code: string, what: string, run: () => Promise<string | void>): Promise<never> {
  const page = `${PAGE}/mi/${encodeURIComponent(code)}`;
  let next = page;
  try {
    if (!(await allowed(what))) throw new DomainError('rate_limited', 'plans.error.wait');
    next = (await run()) ?? page;
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    next = `${page}?error=${encodeURIComponent(error.messageKey)}`;
  }
  redirect(next);
}
export async function answerAction(form: FormData): Promise<void> {
  const [code, answer] = [field(form, 'code', 20), field(form, 'answer')];
  await onMine(code, 'answer', async () => { if (answer === 'yes' || answer === 'no') await db().transaction((tx) => answerPlan(tx, code, answer)); });
}
export async function cardAction(form: FormData): Promise<void> {
  const code = field(form, 'code', 20);
  await onMine(code, 'ask', () => startCard(db(), code, form.get('agree') === 'yes', form.get('show') === 'yes'));
}
export async function keepAction(form: FormData): Promise<void> {
  const [code, session] = [field(form, 'code', 20), await currentSession()];
  if (!session) redirect(await signInPath());
  await onMine(code, 'answer', () => db().transaction((tx) => keepPlan(tx, code, session.user.userId)));
}
