'use server';

import { redirect } from 'next/navigation';
import { TURN_RULES } from '@/config/business-rules';
import type { MessageKey } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { currentSession, requestContext } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { db } from '@/server/db/client';
import type { Executor } from '@/server/db/client';
import { DomainError, isDomainError } from '@/server/errors';
import { normalizeWhatsapp, parsePriceToMinor } from '@/server/domains/mercadito/rules';
import { getWhatsapp, setWhatsapp } from '@/server/domains/mercadito/service';
import { howTheyWork } from '@/server/domains/roxi/writing/turns';
import { report } from '@/server/domains/safety/reports';
import { bookTurn, dropTurn, moveTurn } from '@/server/domains/turns/customer';
import { acceptAll, agendaOf, askForAccount, cancelTurn, closeTime, DATE, markTurn, pauseAgenda, refusePhone, runLate, saveAgenda, writeDown } from '@/server/domains/turns/shop';
import { instantOf } from '@/server/domains/turns/base';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import type { Answer } from '@/ui/turns/picker';
import type { ToldAnswer } from '@/ui/turns/setup';
import { minutesOf, type Span } from '@/ui/turns/times';

/** "Reserva tu turno" (docs/TURNS.md). Who may do what is decided in the services; here it is only asked and answered. */
const [PAGE, BOOK] = ['/turno', '/turno/agenda'];
const field = (form: FormData, name: string, most = 300) => String(form.get(name) ?? '').slice(0, most);
const instant = (value: string): Date | null => { const at = Number(value); return Number.isSafeInteger(at) && at > 0 ? new Date(at) : null; };

/** Runs it, and says what went wrong in their language. What they had written stays on their screen. */
async function answered(run: () => Promise<string>): Promise<{ error: string } | null> {
  let next = '';
  try {
    next = await run();
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    const { t } = await getTranslator();
    const values = Object.fromEntries(Object.entries(error.details ?? {}).filter((entry): entry is [string, number] => typeof entry[1] === 'number'));
    return { error: t(error.messageKey as MessageKey, values) };
  }
  redirect(next);
}

export async function bookAction(_: Answer, form: FormData): Promise<Answer> {
  return answered(async () => {
    const [session, { addressHash }] = await Promise.all([currentSession(), requestContext()]);
    const slug = field(form, 'slug', 80);
    // Counted whether or not it is booked in the end.
    const allowed = (await consumeRateLimit(db(), RATE_LIMITS.turnNetwork, `${slug}:${addressHash ?? 'unknown'}`)).allowed;
    if (!allowed) throw new DomainError('rate_limited', 'turns.error.wait');
    const { code } = await db().transaction((tx) => bookTurn(tx, { slug, serviceId: field(form, 'service'), startsAt: instant(field(form, 'at')), who: field(form, 'who'), phone: field(form, 'phone'), ask: field(form, 'ask') }, { userId: session?.user.userId ?? null }));
    return `${PAGE}/t/${code}?nueva=1`;
  });
}
export async function moveAction(_: Answer, form: FormData): Promise<Answer> {
  return answered(async () => {
    const code = field(form, 'code', 20);
    if (!(await consumeRateLimit(db(), RATE_LIMITS.turnNetwork, `move:${(await requestContext()).addressHash ?? 'unknown'}`)).allowed) throw new DomainError('rate_limited', 'turns.error.wait');
    await db().transaction((tx) => moveTurn(tx, code, instant(field(form, 'at'))));
    return `${PAGE}/t/${encodeURIComponent(code)}?movida=1`;
  });
}
export async function dropAction(form: FormData): Promise<void> {
  const code = field(form, 'code', 20);
  try { await db().transaction((tx) => dropTurn(tx, code)); } catch (error) { if (!isDomainError(error)) throw error; }
  redirect(`${PAGE}/t/${encodeURIComponent(code)}`);
}
export async function reportAction(form: FormData): Promise<void> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  const slug = encodeURIComponent(field(form, 'slug', 80));
  if ((await consumeRateLimit(db(), RATE_LIMITS.report, session.user.userId)).allowed) await db().transaction((tx) => report(tx, session.user.userId, { kind: 'turns', id: field(form, 'id'), reason: field(form, 'reason'), note: '' }));
  redirect(`${PAGE}/${slug}?hecho=reportada`);
}

// The shop -----------------------------------------------------------------------
/** What they told, written on the sheet. It is read here and forgotten: only what they save is kept. */
export async function tellAction(_: ToldAnswer, form: FormData): Promise<ToldAnswer> {
  const { week, services, trade, name } = howTheyWork(field(form, 'said', 600));
  const heard = week || services.length ? { ...(week ? { week } : {}), ...(trade ? { trade } : {}), ...(name ? { name } : {}), services: services.slice(0, TURN_RULES.services).map((one) => ({ name: one.name, minutes: one.minutes, price: one.price === undefined ? '' : String(one.price) })) } : null;
  return { heard, time: Date.now() };
}
function weekOf(form: FormData): Span[][] {
  const [restFrom, restTo] = form.get('rest') ? [minutesOf(field(form, 'restFrom')), minutesOf(field(form, 'restTo'))] : [null, null];
  return Array.from({ length: 7 }, (_, day) => {
    const [from, to] = [minutesOf(field(form, `from${day}`)), minutesOf(field(form, `to${day}`))];
    if (!form.get(`open${day}`) || from === null || to === null) return [];
    return restFrom !== null && restTo !== null && restFrom > from && restTo < to && restFrom < restTo ? [[from, restFrom], [restTo, to]] : [[from, to]];
  });
}
export async function saveAction(_: { error: string } | null, form: FormData): Promise<{ error: string } | null> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  const { userId } = session.user;
  return answered(async () => {
    const [names, minutes, prices] = ['service', 'minutes', 'price'].map((name) => form.getAll(name).map((value) => String(value).slice(0, 60)));
    const { created } = await db().transaction(async (tx) => {
      if (!(await getWhatsapp(tx, userId))) {
        const phone = normalizeWhatsapp(field(form, 'phone', 30));
        if (!phone) throw new DomainError('validation_failed', 'turns.error.phone');
        await setWhatsapp(tx, { userId, phoneE164: phone });
      }
      return saveAgenda(tx, userId, {
        name: field(form, 'name'), trade: field(form, 'trade'), locationId: field(form, 'locationId'), corner: field(form, 'corner'), note: field(form, 'note'), week: weekOf(form),
        services: names!.slice(0, TURN_RULES.services + 1).map((name, i) => ({ name, minutes: minutes![i], priceMinor: parsePriceToMinor(prices![i] ?? '') })),
      });
    });
    return `${BOOK}?hecho=${created ? 'opened' : 'saved'}`;
  });
}

/** Everything that is pressed on their own day comes back to it, with what happened written on top. */
async function onMyDay(form: FormData, run: (tx: Executor, userId: string) => Promise<{ done: string; day?: string; n?: number; at?: string }>): Promise<never> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  const day = DATE.test(field(form, 'd')) ? field(form, 'd') : '';
  let query: Record<string, string> = {};
  let at = '';
  try {
    const result = await db().transaction((tx) => run(tx, session.user.userId));
    query = { hecho: result.done, ...(result.n ? { n: String(result.n) } : {}), ...(result.day ?? day ? { d: result.day ?? day } : {}) };
    at = result.at ?? '';
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    query = { error: error.messageKey, ...(day ? { d: day } : {}) };
  }
  redirect(`${BOOK}?${new URLSearchParams(query)}${at ? `#${at}` : ''}`);
}
export async function markAction(form: FormData): Promise<void> {
  const state = field(form, 'state');
  await onMyDay(form, async (tx, userId) => ({ done: '', ...(await markTurn(tx, userId, field(form, 'id'), state === 'came' || state === 'missed' ? state : 'booked')) }));
}
export async function cancelAction(form: FormData): Promise<void> {
  await onMyDay(form, async (tx, userId) => { const { told, day } = await cancelTurn(tx, userId, field(form, 'id')); return { done: form.get('block') ? '' : told ? 'cancelled' : 'cancelled_write', day }; });
}
export async function refuseAction(form: FormData): Promise<void> {
  await onMyDay(form, async (tx, userId) => { await refusePhone(tx, userId, field(form, 'id')); return { done: 'refused' }; });
}
export async function lateAction(form: FormData): Promise<void> {
  const minutes = Number(field(form, 'minutes'));
  await onMyDay(form, async (tx, userId) => { await runLate(tx, userId, minutes); return { done: minutes ? 'late' : 'on_time' }; });
}
export async function pauseAction(form: FormData): Promise<void> {
  const open = field(form, 'open') === 'yes';
  await onMyDay(form, async (tx, userId) => { await pauseAgenda(tx, userId, open); return { done: open ? 'reopened' : 'paused' }; });
}
export async function acceptAction(form: FormData): Promise<void> {
  await onMyDay(form, async (tx, userId) => { await acceptAll(tx, userId); return { done: 'accepted' }; });
}
export async function membersAction(form: FormData): Promise<void> {
  const on = field(form, 'on') === 'yes';
  await onMyDay(form, async (tx, userId) => { await askForAccount(tx, userId, on); return { done: on ? 'known' : 'anyone' }; });
}
export async function writeAction(form: FormData): Promise<void> {
  await onMyDay(form, async (tx, userId) => {
    const mine = await agendaOf(tx, userId);
    const [day, minutes] = [field(form, 'day'), minutesOf(field(form, 'hour'))];
    const { id, day: on } = await writeDown(tx, userId, { serviceId: field(form, 'service'), who: field(form, 'who'), phone: field(form, 'phone'), startsAt: mine && DATE.test(day) && minutes !== null ? instantOf(day, minutes, mine.timeZone) : null });
    return { done: 'added', day: on, at: id };
  });
}
export async function closeAction(form: FormData): Promise<void> {
  await onMyDay(form, async (tx, userId) => {
    const all = form.get('all') !== null;
    const day = field(form, 'day');
    const { inside } = await closeTime(tx, userId, { day, from: all ? 0 : minutesOf(field(form, 'from')) ?? -1, to: all ? 1440 : minutesOf(field(form, 'to')) ?? -1 });
    return { done: inside ? 'closed_with' : 'closed', day, n: inside };
  });
}
