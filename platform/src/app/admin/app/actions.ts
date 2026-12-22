'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/server/db/client';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { APP_DECISIONS, resolveAppTicket } from '@/server/domains/safety/reports';

/** A ticket id: a UUID. Matches "0f8fad5b-d9cb-469f-a165-70867728950e"; rejects "x". Try it: https://regex101.com/?regex=%5E%5B0-9a-f-%5D%7B36%7D%24&flags=i */
const ID = /^[0-9a-f-]{36}$/i;
const NOTE_MAX = 2000;

/** Authority is checked inside the service, in the same transaction as the decision. */
export async function resolveAppTicketAction(formData: FormData): Promise<void> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  const ticketId = String(formData.get('ticketId') ?? '');
  const decision = APP_DECISIONS.find((item) => item === formData.get('decision'));
  if (!ID.test(ticketId) || !decision) redirect('/admin/app');
  const note = String(formData.get('note') ?? '').trim().slice(0, NOTE_MAX) || null;
  await db().transaction((tx) => resolveAppTicket(tx, { actor: { userId: session.user.userId, status: session.user.status }, ticketId, decision, note }));
  revalidatePath('/admin/app');
  redirect('/admin/app');
}
