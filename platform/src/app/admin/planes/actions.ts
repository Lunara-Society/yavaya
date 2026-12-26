'use server';

import { redirect } from 'next/navigation';
import type { MessageKey } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { db, type Executor } from '@/server/db/client';
import type { AuthContext } from '@/server/domains/access/authorize';
import { isPlan, isWork, TEAM_PAGE } from '@/server/domains/plans/base';
import { acceptClient, addClient, endClient, markAsked, noteAnswer, noteClient, noteWork, publishClient, receivePayment, undoWork, voidPayment } from '@/server/domains/plans/team';
import { isDomainError } from '@/server/errors';

/** The list of the team (docs/PLANS-BUSINESS.md). Who may do what is decided in the service. */
const field = (form: FormData, name: string, most = 200) => String(form.get(name) ?? '').slice(0, most);
async function actor(): Promise<AuthContext> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  return { userId: session.user.userId, status: session.user.status };
}
/** Everything that is pressed comes back to the same business, with what happened written on it. */
async function onOne(form: FormData, run: (tx: Executor, who: AuthContext, id: string) => Promise<string | { done: string; n: number }>): Promise<never> {
  const [who, id] = [await actor(), field(form, 'id', 40)];
  let query: Record<string, string>;
  try {
    const result = await db().transaction((tx) => run(tx, who, id));
    query = typeof result === 'string' ? { hecho: result } : { hecho: result.done, n: String(result.n) };
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    query = { error: error.messageKey };
  }
  redirect(`${TEAM_PAGE}?${new URLSearchParams({ ...query, de: id })}#c-${encodeURIComponent(id)}`);
}
export async function addAction(_: { error: string } | null, form: FormData): Promise<{ error: string } | null> {
  const who = await actor();
  let id: string;
  try {
    id = await db().transaction((tx) => addClient(tx, who, { name: field(form, 'name'), what: field(form, 'what'), town: field(form, 'town'), person: field(form, 'person'), phone: field(form, 'phone', 40) }));
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    return { error: (await getTranslator()).t(error.messageKey as MessageKey) };
  }
  redirect(`${TEAM_PAGE}?hecho=added&de=${id}#c-${id}`);
}
export async function acceptAction(form: FormData): Promise<void> {
  const plan = field(form, 'plan');
  await onOne(form, async (tx, who, id) => { await acceptClient(tx, who, id, { plan: isPlan(plan) ? plan : 'normal', mayShow: form.get('show') === 'yes' }); return 'accepted'; });
}
export async function publishAction(form: FormData): Promise<void> {
  await onOne(form, async (tx, who, id) => { await publishClient(tx, who, id, field(form, 'link', 400)); return 'published'; });
}
export async function workAction(form: FormData): Promise<void> {
  const kind = field(form, 'kind');
  await onOne(form, async (tx, who, id) => { if (isWork(kind)) await (form.get('undo') ? undoWork(tx, who, id, kind) : noteWork(tx, who, id, kind)); return 'saved'; });
}
export async function askedAction(form: FormData): Promise<void> {
  await onOne(form, async (tx, who, id) => { await markAsked(tx, who, id); return 'saved'; });
}
export async function answeredAction(form: FormData): Promise<void> {
  await onOne(form, async (tx, who, id) => { await noteAnswer(tx, who, id, field(form, 'answer') === 'yes' ? 'yes' : 'no'); return 'saved'; });
}
export async function paidAction(form: FormData): Promise<void> {
  await onOne(form, async (tx, who, id) => ({ done: 'paid', n: (await receivePayment(tx, who, id, field(form, 'method') === 'transfer' ? 'transfer' : 'cash')).number }));
}
export async function voidAction(form: FormData): Promise<void> {
  await onOne(form, async (tx, who, id) => { await voidPayment(tx, who, id); return 'voided'; });
}
export async function noteAction(form: FormData): Promise<void> {
  await onOne(form, async (tx, who, id) => { await noteClient(tx, who, id, field(form, 'note', 800)); return 'saved'; });
}
export async function endAction(form: FormData): Promise<void> {
  await onOne(form, async (tx, who, id) => { await endClient(tx, who, id); return 'ended'; });
}
