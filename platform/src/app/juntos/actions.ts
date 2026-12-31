'use server';

import { redirect } from 'next/navigation';
import type { Executor } from '@/server/db/client';
import { db } from '@/server/db/client';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { DomainError, errors, isDomainError } from '@/server/errors';
import { normalizeWhatsapp, parsePriceToMinor } from '@/server/domains/mercadito/rules';
import { getWhatsapp, setWhatsapp } from '@/server/domains/mercadito/service';
import { report } from '@/server/domains/safety/reports';
import { setEar } from '@/server/domains/today/service';
import { endBuy, isEnding, joinBuy, leaveBuy, SHARE, startBuy, TOGETHER_PAGE, TOGETHER_SUBJECT } from '@/server/domains/together/service';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';

/** "Compremos juntos" (docs/TOGETHER.md): plain forms that work on any telephone. Who may do what is decided in the service. */
const field = (form: FormData, name: string) => String(form.get(name) ?? '').slice(0, 400);

async function change(run: (tx: Executor, userId: string) => Promise<string>): Promise<never> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  let next = '';
  try {
    next = await db().transaction((tx) => run(tx, session.user.userId));
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    const more = Object.entries(error.details ?? {}).flatMap(([key, value]) => (typeof value === 'number' ? [[key, String(value)]] : []));
    next = `?${new URLSearchParams([['error', error.messageKey], ...more]).toString()}`;
  }
  redirect(`${TOGETHER_PAGE}${next}`);
}
/** The telephone, the first time: whoever shares a sack has to be able to write to the others. */
async function keepPhone(tx: Executor, userId: string, form: FormData): Promise<void> {
  if (await getWhatsapp(tx, userId)) return;
  const phone = normalizeWhatsapp(field(form, 'phone'));
  if (!phone) throw new DomainError('validation_failed', 'together.error.phone');
  await setWhatsapp(tx, { userId, phoneE164: phone });
}
/** Counted whether or not it works in the end. */
async function counted(userId: string, rule: 'togetherStart' | 'togetherJoin'): Promise<void> {
  if (!(await consumeRateLimit(db(), RATE_LIMITS[rule], userId)).allowed) throw new DomainError('rate_limited', 'together.error.wait');
}

export async function startAction(form: FormData): Promise<void> {
  await change(async (tx, userId) => {
    await counted(userId, 'togetherStart');
    await keepPhone(tx, userId, form);
    await startBuy(tx, userId, { title: field(form, 'title'), detail: field(form, 'detail'), corner: field(form, 'corner'), totalMinor: parsePriceToMinor(field(form, 'total')), parts: Number(field(form, 'parts')), mine: Number(field(form, 'mine')), locationId: field(form, 'locationId'), days: Number(field(form, 'days')) });
    return '?done=put';
  });
}
export async function joinAction(form: FormData): Promise<void> {
  await change(async (tx, userId) => {
    await counted(userId, 'togetherJoin');
    await keepPhone(tx, userId, form);
    const { full } = await joinBuy(tx, userId, field(form, 'id'), Number(field(form, 'parts')));
    return `?done=${full ? 'complete' : 'joined'}`;
  });
}
export async function leaveAction(form: FormData): Promise<void> {
  await change(async (tx, userId) => { await leaveBuy(tx, userId, field(form, 'id')); return '?done=left'; });
}
export async function endAction(form: FormData): Promise<void> {
  const how = field(form, 'how');
  await change(async (tx, userId) => {
    if (!isEnding(how)) throw errors.notFound(TOGETHER_SUBJECT);
    await endBuy(tx, userId, field(form, 'id'), how);
    return `?done=${how}`;
  });
}
export async function earAction(form: FormData): Promise<void> {
  const on = field(form, 'on') === 'yes';
  await change(async (tx, userId) => { await setEar(tx, userId, { kind: SHARE, locationId: field(form, 'locationId'), on, kinds: [SHARE] }); return `?done=${on ? 'ear' : 'deaf'}`; });
}
export async function reportAction(form: FormData): Promise<void> {
  await change(async (tx, userId) => {
    if (!(await consumeRateLimit(db(), RATE_LIMITS.report, userId)).allowed) throw new DomainError('rate_limited', 'safety.error.wait');
    await report(tx, userId, { kind: 'together', id: field(form, 'id'), reason: field(form, 'reason'), note: '' });
    return '?done=reported';
  });
}
