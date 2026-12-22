'use server';

import { redirect } from 'next/navigation';
import type { Executor } from '@/server/db/client';
import { db } from '@/server/db/client';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { isDomainError } from '@/server/errors';
import { mailSoon } from '@/server/domains/sunrise/mail-soon';
import { acceptInvite, countCodeTry, inviteToSunrise, raiseSun, saveSunrise, sayWeSpoke, sendHug, setSunriseEmail, stopSharing } from '@/server/domains/sunrise/service';
import { viewerTimeZone } from '@/server/time/viewer';
import { SUNRISE_RULES } from '@/config/business-rules';

/**
 * "Buenos días" on the website: plain forms that work on any phone, an iPhone
 * included, without JavaScript. Who may do what is decided in the service.
 */
const PAGE = '/salud/buenos-dias';
const WEEK = 7;
const field = (form: FormData, name: string) => String(form.get(name) ?? '').slice(0, 80);

/** Runs one change for whoever is signed in and comes back to the page, with what went wrong if anything did. */
async function change(run: (tx: Executor, userId: string, timeZone: string) => Promise<unknown>, done = PAGE): Promise<never> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  const { userId } = session.user;
  const timeZone = await viewerTimeZone(userId);
  let next = done;
  try {
    await db().transaction((tx) => run(tx, userId, timeZone));
    mailSoon();
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    next = `${PAGE}?error=${encodeURIComponent(error.messageKey)}`;
  }
  redirect(next);
}

export async function raiseAction(form: FormData): Promise<void> {
  await change((tx, userId, timeZone) => raiseSun(tx, userId, { timeZone, call: field(form, 'call') === '1' }));
}

export async function hourAction(form: FormData): Promise<void> {
  await change((tx, userId, timeZone) => saveSunrise(tx, userId, { timeZone, byMinute: field(form, 'by') }));
}

export async function restAction(form: FormData): Promise<void> {
  await change((tx, userId, timeZone) => saveSunrise(tx, userId, { timeZone, restDays: field(form, 'rest') === '1' ? WEEK : 0 }));
}

export async function pairAction(form: FormData): Promise<void> {
  const id = field(form, 'id');
  const steps: Record<string, (tx: Executor, userId: string) => Promise<void>> = {
    hug: (tx, userId) => sendHug(tx, userId, id),
    spoke: (tx, userId) => sayWeSpoke(tx, userId, id),
    mail: (tx, userId) => setSunriseEmail(tx, userId, id, true),
    quiet: (tx, userId) => setSunriseEmail(tx, userId, id, false),
    stop: (tx, userId) => stopSharing(tx, userId, id),
  };
  const step = Object.hasOwn(steps, field(form, 'step')) ? steps[field(form, 'step')] : undefined;
  if (!step) redirect(PAGE);
  await change(step);
}

export async function inviteAction(form: FormData): Promise<void> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  const { userId } = session.user;
  const timeZone = await viewerTimeZone(userId);
  let next: string;
  try {
    const { code } = await db().transaction((tx) => inviteToSunrise(tx, userId, { whose: field(form, 'whose'), timeZone }));
    next = `${PAGE}?invite=${code}#invite`;
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    next = `${PAGE}?error=${encodeURIComponent(error.messageKey)}`;
  }
  redirect(next);
}

export async function acceptAction(form: FormData): Promise<void> {
  const code = field(form, 'code').slice(0, SUNRISE_RULES.codeLength * 2);
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  const { userId } = session.user;
  const page = `${PAGE}/${encodeURIComponent(code)}`;
  const timeZone = await viewerTimeZone(userId);
  let next = PAGE;
  try {
    // Counted before it is looked at, and outside the change it guards.
    await countCodeTry(db(), userId);
    await db().transaction((tx) => acceptInvite(tx, userId, code, { timeZone, byEmail: form.get('email') === 'on' }));
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    next = `${page}?error=${encodeURIComponent(error.messageKey)}`;
  }
  redirect(next);
}
