'use server';

import { redirect } from 'next/navigation';
import { currentSession } from '@/server/auth/context';
import { db } from '@/server/db/client';
import type { AuthContext } from '@/server/domains/access/authorize';
import { forgetMindKey, openMind, saveMindKey } from '@/server/domains/roxi/mind/key';
import { isDomainError } from '@/server/errors';

const PAGE = '/admin/cerebro';

/** Each of them checks again that it is the founder (key.ts); the page only says how it went. */
async function change(done: string, act: (who: AuthContext | null) => Promise<unknown>): Promise<never> {
  const session = await currentSession();
  let to = `${PAGE}?hecho=${done}`;
  try {
    await act(session ? { userId: session.user.userId, status: session.user.status } : null);
  } catch (error) {
    if (!(isDomainError(error) && error.expose)) throw error;
    to = `${PAGE}?error=${encodeURIComponent(error.messageKey)}`;
  }
  redirect(to);
}

export async function saveAction(form: FormData): Promise<void> {
  await change('saved', (who) => saveMindKey(db(), who, { account: String(form.get('account') ?? ''), key: String(form.get('key') ?? '') }));
}
export async function openAction(form: FormData): Promise<void> {
  const open = form.get('open') === 'yes';
  await change(open ? 'resumed' : 'paused', (who) => openMind(db(), who, open));
}
export async function forgetAction(): Promise<void> {
  await change('removed', (who) => forgetMindKey(db(), who));
}
