'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { CONNECT_PAGE } from '@/config/connect';
import type { MessageKey } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { db } from '@/server/db/client';
import { createKey, revokeKey } from '@/server/domains/connect/keys';
import { endGrant } from '@/server/domains/connect/oauth';
import { toClientError } from '@/server/errors';

export type KeyState = { key?: string; error?: string };

async function memberId(): Promise<string> {
  const session = await currentSession();
  if (!session) redirect(await signInPath());
  return session.user.userId;
}

/** The only time the whole key is said. */
export async function createKeyAction(_previous: KeyState, form: FormData): Promise<KeyState> {
  const userId = await memberId();
  try {
    const key = await createKey(db(), { userId, name: String(form.get('name') ?? ''), mine: form.get('mine') === 'yes', studio: form.get('studio') === 'yes' });
    revalidatePath(CONNECT_PAGE);
    return { key };
  } catch (error) {
    const { t } = await getTranslator();
    const { messageKey, details } = toClientError(error);
    return { error: t(messageKey as MessageKey, details as Record<string, string | number>) };
  }
}

export async function revokeKeyAction(form: FormData): Promise<void> {
  await revokeKey(db(), { userId: await memberId(), id: idIn(form) });
  revalidatePath(CONNECT_PAGE);
}

export async function endGrantAction(form: FormData): Promise<void> {
  await endGrant(db(), { userId: await memberId(), id: idIn(form) });
  revalidatePath(CONNECT_PAGE);
}

/** An id as our own page wrote it. Anything else is nobody's. */
const NOBODY = '00000000-0000-0000-0000-000000000000';
/** Matches a UUID; rejects "1". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%5B0-9a-f%5D%7B8%7D%28-%5B0-9a-f%5D%7B4%7D%29%7B3%7D-%5B0-9a-f%5D%7B12%7D%24 */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function idIn(form: FormData): string {
  const id = String(form.get('id') ?? '');
  return UUID.test(id) ? id : NOBODY;
}
