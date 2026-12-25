'use server';

import { redirect } from 'next/navigation';
import type { Executor } from '@/server/db/client';
import { db } from '@/server/db/client';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { DomainError, isDomainError } from '@/server/errors';
import { normalizeWhatsapp, parsePriceToMinor } from '@/server/domains/mercadito/rules';
import { getWhatsapp, setWhatsapp } from '@/server/domains/mercadito/service';
import { hourToCome } from '@/server/domains/near/hour';
import { report } from '@/server/domains/safety/reports';
import { closeToday, publishToday, setEar, townOf } from '@/server/domains/today/service';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';

/** "Hoy cerca de ti" (docs/TODAY.md): plain forms that work on any telephone. Who may do what is decided in the service. */
const PAGE = '/hoy';
const field = (form: FormData, name: string) => String(form.get(name) ?? '').slice(0, 400);

/** `at`: where on the page they come back to. */
async function change(at: string, run: (tx: Executor, userId: string) => Promise<string>): Promise<never> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  let next = '';
  try {
    next = await db().transaction((tx) => run(tx, session.user.userId));
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    const more = Object.entries(error.details ?? {}).flatMap(([key, value]) => (typeof value === 'number' ? [[key, String(value)]] : []));
    next = `?${new URLSearchParams([['error', error.messageKey], ...more]).toString()}${at}`;
  }
  redirect(`${PAGE}${next}`);
}

export async function putAction(form: FormData): Promise<void> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  const { userId } = session.user;
  const now = new Date();
  await change('#nuevo', async (tx) => {
    // Counted whether or not it is put up in the end.
    if (!(await consumeRateLimit(db(), RATE_LIMITS.todayPublish, userId)).allowed) throw new DomainError('rate_limited', 'today.error.wait');
    if (!(await getWhatsapp(tx, userId))) {
      const phone = normalizeWhatsapp(field(form, 'phone'));
      if (!phone) throw new DomainError('validation_failed', 'today.error.phone');
      await setWhatsapp(tx, { userId, phoneE164: phone });
    }
    const locationId = field(form, 'locationId');
    const town = await townOf(tx, locationId);
    const { id } = await publishToday(tx, userId, {
      kind: field(form, 'kind'), title: field(form, 'title'), detail: field(form, 'detail'), corner: field(form, 'corner'), amountMinor: parsePriceToMinor(field(form, 'amount')), locationId,
      untilAt: town ? hourToCome(field(form, 'until'), town.timeZone, now) : null,
    }, now);
    return `?done=put#${id}`;
  });
}
export async function takenAction(form: FormData): Promise<void> {
  await change('', async (tx, userId) => { await closeToday(tx, userId, field(form, 'id')); return '?done=taken'; });
}
export async function earAction(form: FormData): Promise<void> {
  const on = field(form, 'on') === 'yes';
  await change('#avisame', async (tx, userId) => { await setEar(tx, userId, { kind: field(form, 'kind'), locationId: field(form, 'locationId'), on }); return `?done=${on ? 'ear' : 'deaf'}#avisame`; });
}
export async function reportAction(form: FormData): Promise<void> {
  await change('', async (tx, userId) => {
    if (!(await consumeRateLimit(db(), RATE_LIMITS.report, userId)).allowed) throw new DomainError('rate_limited', 'safety.error.wait');
    await report(tx, userId, { kind: 'today', id: field(form, 'id'), reason: field(form, 'reason'), note: '' });
    return '?done=reported';
  });
}
