'use server';

import { redirect } from 'next/navigation';
import { db } from '@/server/db/client';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { isDomainError } from '@/server/errors';
import { closeDeal, countDealTry } from '@/server/domains/mercadito/deals';

/** The buyer confirms the deal. Who they are comes from their session, and the rest is decided in the service. */
export async function closeDealAction(formData: FormData): Promise<void> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  const token = String(formData.get('token') ?? '').slice(0, 80);
  const page = `/trato/${encodeURIComponent(token)}`;
  let done: string;
  try {
    await countDealTry(db(), session.user.userId, 'scan');
    const deal = await db().transaction((tx) => closeDeal(tx, session.user.userId, token));
    done = `${page}?done=${encodeURIComponent(deal.seller)}`;
  } catch (error) {
    if (!isDomainError(error) || !error.expose) throw error;
    done = `${page}?error=${encodeURIComponent(error.messageKey)}`;
  }
  redirect(done);
}
