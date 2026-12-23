import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { currentSession } from '@/server/auth/context';
import { loginHref } from '@/server/auth/return-path';
import { db } from '@/server/db/client';
import { maker, type Maker } from '@/server/domains/film-studio/ads';

/** Who is at the studio's door. For whoever may not be here it does not exist. */
export async function atTheStudio(): Promise<Maker> {
  const session = await currentSession();
  const who = await maker(db(), session ? { userId: session.user.userId, status: session.user.status } : null);
  if (who) return who;
  if (!session) redirect(loginHref('/estudio'));
  return notFound();
}
