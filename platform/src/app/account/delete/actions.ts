'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/server/db/client';
import { currentSession } from '@/server/auth/context';
import { clearSessionCookie } from '@/server/auth/cookies';
import { signInPath } from '@/server/auth/sign-in-path';
import { deleteOwnAccount } from '@/server/domains/identity/deletion';
import { runCleanup } from '@/server/domains/ops/cleanup';

/**
 * The web half of account deletion (Google Play asks for an in-app option and a public page).
 * A plain form, so it works without JavaScript. The checkbox is the confirmation: the button
 * alone never deletes.
 */
export async function deleteAccountAction(formData: FormData): Promise<void> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  if (formData.get('confirm') !== 'yes') redirect('/account/delete?confirmar=1');

  await db().transaction((tx) => deleteOwnAccount(tx, { userId: session.user.userId }));
  // The files go only after the deletion committed, so a rollback never loses them. What fails is tried again by the tick (ops/cleanup.ts).
  await runCleanup(db()).catch(() => undefined);
  await clearSessionCookie();
  revalidatePath('/', 'layout');
  redirect('/account/delete?hecho=1');
}
