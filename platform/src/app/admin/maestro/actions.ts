'use server';

import { revalidatePath } from 'next/cache';
import { SCHOOL_RULES } from '@/config/business-rules';
import { getTranslator } from '@/i18n/server';
import { siteUrl } from '@/server/seo';
import { told } from '@/server/domains/roxi/school/message';
import { readGiven } from '@/server/domains/roxi/school/given';
import { takeAbilities, takeLessons } from '@/server/domains/roxi/school/take';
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

export type Opened = { text?: string };
/** The message with the whole key in it: the only time that it is said. */
export async function openAction(): Promise<Opened> {
  const key = await openClass(db(), await me());
  revalidatePath(PAGE);
  return { text: told(siteUrl(), key) };
}
export type Pasted = { said?: string; error?: string; fix?: string };
/** So much of a chat at once; past that it is not lessons. */
const PASTE_MOST = 400_000;
/** What his assistant wrote in the chat, when it cannot come in by itself. The same checks as by the door. */
export async function pasteAction(_before: Pasted, form: FormData): Promise<Pasted> {
  const { userId } = await requireFounder(db(), await me());
  const { t } = await getTranslator();
  const given = readGiven(String(form.get('text') ?? '').slice(0, PASTE_MOST));
  if (!given) return { error: t('school.paste.none') };
  if (given.lessons.length > SCHOOL_RULES.pasteMost || given.abilities.length > SCHOOL_RULES.pasteMost) return { error: t('school.paste.many', { n: SCHOOL_RULES.pasteMost }) };
  const [lessons, abilities] = [await takeLessons(db(), userId, given.lessons), await takeAbilities(db(), userId, given.abilities)];
  const no = [...lessons.flatMap((one) => (one.kept ? [] : [{ slug: one.slug, why: one.why }])), ...abilities.flatMap(({ name, kept, why }) => (kept ? [] : [{ ability: name, why }]))];
  revalidatePath(PAGE);
  return {
    said: t('school.paste.said', { n: lessons.filter(({ kept }) => kept).length, no: no.length }),
    ...(no.length ? { fix: `These were refused. Put each one right and write it again, whole, with the same slug, in one code block with {"lessons": [ ... ]}:\n${JSON.stringify(no, null, 1)}` } : {}),
  };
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
