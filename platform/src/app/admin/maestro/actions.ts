'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { currentSession } from '@/server/auth/context';
import { db } from '@/server/db/client';
import type { AuthContext } from '@/server/domains/access/authorize';
import { requireFounder } from '@/server/domains/film-studio/access';
import { closeClass, openClass } from '@/server/domains/roxi/school/class';
import { publishLessons, removeLesson } from '@/server/domains/roxi/school/store';

const PAGE = '/admin/maestro';
/** An id as our own page wrote it. Matches a UUID; rejects "1". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%5B0-9a-f%5D%7B8%7D%28-%5B0-9a-f%5D%7B4%7D%29%7B3%7D-%5B0-9a-f%5D%7B12%7D%24 */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Each service checks again that it is the founder. */
async function me(): Promise<AuthContext | null> {
  const session = await currentSession();
  return session ? { userId: session.user.userId, status: session.user.status } : null;
}

export type Opened = { key?: string };
/** The only time the whole key is said. */
export async function openAction(): Promise<Opened> {
  const key = await openClass(db(), await me());
  revalidatePath(PAGE);
  return { key };
}
export async function closeAction(): Promise<void> {
  const { userId } = await requireFounder(db(), await me());
  await closeClass(db(), userId, 'founder');
  redirect(`${PAGE}?hecho=closed`);
}
export async function publishAction(form: FormData): Promise<void> {
  const id = String(form.get('id') ?? '');
  const n = await publishLessons(db(), await me(), UUID.test(id) ? [id] : undefined);
  redirect(`${PAGE}?hecho=${n ? 'published' : 'nothing'}`);
}
export async function removeAction(form: FormData): Promise<void> {
  const id = String(form.get('id') ?? '');
  if (UUID.test(id)) await removeLesson(db(), await me(), id);
  redirect(`${PAGE}?hecho=removed`);
}
