import 'server-only';
import { redirect } from 'next/navigation';
import { currentSession } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { maker, type Maker } from '@/server/domains/film-studio/ads';

/** Who is at the door of the studio that films with outside engines. Whoever may not be here is taken to ours, which is for everybody (docs/STUDIO-3D.md). */
export async function atTheStudio(): Promise<Maker> {
  const session = await currentSession();
  const who = await maker(db(), session ? { userId: session.user.userId, status: session.user.status } : null);
  if (who) return who;
  redirect('/estudio/3d');
}
