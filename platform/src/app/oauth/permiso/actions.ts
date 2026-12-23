'use server';

import { redirect } from 'next/navigation';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { db } from '@/server/db/client';
import { allow, answerAddress } from '@/server/domains/connect/oauth';
import { dropAsked, readAsked } from '@/server/domains/connect/pending';

/** The member's answer, to what they read and to nothing else: another request that came in between is not answered by it. */
export async function decideAction(form: FormData): Promise<void> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  const asked = await readAsked();
  if (!asked || form.get('asked') !== asked.challenge) redirect('/oauth/permiso');
  const answer = form.get('answer') === 'yes' ? { code: await allow(db(), session.user.userId, asked, form.get('studio') === 'yes') } : { error: 'access_denied' };
  await dropAsked();
  redirect(answerAddress(asked, answer));
}
