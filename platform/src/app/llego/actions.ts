'use server';

import { redirect } from 'next/navigation';
import { NEAR_RULES } from '@/config/business-rules';
import type { Executor } from '@/server/db/client';
import { db } from '@/server/db/client';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { isDomainError } from '@/server/errors';
import { arrive, beginJourney, changeLink, joinPeople, leavePeople, moreTime, sayWell, stopJourney } from '@/server/domains/near/service';
import { hourToCome } from '@/server/domains/near/hour';
import { viewerTimeZone } from '@/server/time/viewer';

/** "Avísame cuando llegues" (docs/NEAR.md): plain forms that work on any telephone. Who may do what is decided in the service. */
const PAGE = '/llego';
const field = (form: FormData, name: string) => String(form.get(name) ?? '').slice(0, 200);

async function change(run: (tx: Executor, userId: string) => Promise<string | void>, back = PAGE): Promise<never> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  let next = PAGE;
  try {
    const done = await db().transaction((tx) => run(tx, session.user.userId));
    if (done) next = `${PAGE}?done=${done}`;
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    next = `${back}?error=${encodeURIComponent(error.messageKey)}`;
  }
  redirect(next);
}

export async function beginAction(form: FormData): Promise<void> {
  const now = new Date();
  await change(async (tx, userId) => {
    // "En 2 horas", or the hour that they wrote in their own clock.
    const minutes = Number(field(form, 'in'));
    const dueAt = minutes > 0 ? new Date(now.getTime() + Math.min(minutes, NEAR_RULES.longestHours * 60) * 60_000) : hourToCome(field(form, 'at'), await viewerTimeZone(userId), now);
    await beginJourney(tx, userId, { place: field(form, 'place'), dueAt: dueAt ?? now }, now);
  });
}
export async function answerAction(form: FormData): Promise<void> {
  const steps: Record<string, (tx: Executor, userId: string) => Promise<string | void>> = {
    arrived: async (tx, userId) => { await arrive(tx, userId); },
    more: async (tx, userId) => { await moreTime(tx, userId); },
    stop: async (tx, userId) => { await stopJourney(tx, userId); },
    well: async (tx, userId) => ((await sayWell(tx, userId)).told ? 'well' : 'alone'),
    link: async (tx, userId) => { await changeLink(tx, userId); return 'link'; },
    leave: async (tx, userId) => { await leavePeople(tx, userId, field(form, 'id')); return 'left'; },
  };
  const step = Object.hasOwn(steps, field(form, 'step')) ? steps[field(form, 'step')] : undefined;
  if (!step) redirect(PAGE);
  await change(step);
}
export async function joinAction(form: FormData): Promise<void> {
  const code = field(form, 'code');
  await change(async (tx, userId) => { await joinPeople(tx, userId, code); return 'joined'; }, `${PAGE}/${encodeURIComponent(code)}`);
}
