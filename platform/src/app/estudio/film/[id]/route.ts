import { and, eq } from 'drizzle-orm';
import { serve, UUID } from '@/app/api/estudio/shared';
import { db } from '@/server/db/client';
import { filmJobs } from '@/server/db/schema';
import { atTheStudio } from '../../who';

export const dynamic = 'force-dynamic';

/** An ad, for whoever ordered it and for nobody else; `?download=1` saves it. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { userId } = await atTheStudio();
  const { id } = await params;
  const [film] = UUID.test(id) ? await db().select({ key: filmJobs.storageKey }).from(filmJobs).where(and(eq(filmJobs.id, id), eq(filmJobs.ownerUserId, userId))).limit(1) : [];
  if (!film?.key) return new Response(null, { status: 404 });
  return serve(request, { key: film.key, type: 'video/mp4', ...(new URL(request.url).searchParams.get('download') === '1' ? { name: `yavaya-${id.slice(0, 8)}.mp4` } : {}) });
}
