'use server';

import { redirect } from 'next/navigation';
import type { MessageKey } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { currentSession, requestContext } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { answerPlan, askForPlan } from '@/server/domains/plans/public';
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
    const { code } = await db().transaction((tx) => askForPlan(tx, { name: field(form, 'name'), what: field(form, 'what'), town: field(form, 'town'), person: field(form, 'person'), phone: field(form, 'phone', 40) }, session?.user.userId ?? null));
    next = code ? `${PAGE}/mi/${code}?nuevo=1` : `${PAGE}?gracias=1`;
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    return { error: (await getTranslator()).t(error.messageKey as MessageKey) };
  }
  redirect(next);
}
export async function answerAction(form: FormData): Promise<void> {
  const [code, answer] = [field(form, 'code', 20), field(form, 'answer')];
  if ((answer === 'yes' || answer === 'no') && (await allowed('answer'))) {
    try { await db().transaction((tx) => answerPlan(tx, code, answer)); } catch (error) { if (!isDomainError(error)) throw error; }
  }
  redirect(`${PAGE}/mi/${encodeURIComponent(code)}`);
}
