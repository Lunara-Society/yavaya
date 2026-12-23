import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/server/db/client';
import { filmJobs } from '@/server/db/schema';
import { errors } from '@/server/errors';
import { reuseFilm } from '@/server/domains/film-studio/library';
import { stop } from '@/server/domains/film-studio/service';
import { asFounder, serve, shownAsset, UUID } from '../../shared';

export const dynamic = 'force-dynamic';
type Named = { params: Promise<{ id: string }> };
const idOf = async ({ params }: Named) => {
  const { id } = await params;
  if (!UUID.test(id)) throw errors.notFound('film');
  return id;
};
const asked = z.object({ act: z.enum(['stop', 'reuse']) });

/** The film itself, the original; `?download=1` saves it. */
export const GET = (request: Request, named: Named) =>
  asFounder(request, async (who) => {
    const id = await idOf(named);
    const [film] = await db().select({ key: filmJobs.storageKey }).from(filmJobs).where(and(eq(filmJobs.id, id), eq(filmJobs.ownerUserId, who.userId))).limit(1);
    if (!film?.key) throw errors.notFound('film');
    return serve(request, { key: film.key, type: 'video/mp4', ...(new URL(request.url).searchParams.get('download') === '1' ? { name: `yavaya-${id.slice(0, 8)}.mp4` } : {}) });
  });

export const POST = (request: Request, named: Named) =>
  asFounder(request, async (who) => {
    const body = asked.safeParse(await request.json().catch(() => null));
    if (!body.success) throw errors.validation('film.error.request');
    if (body.data.act === 'reuse') return { asset: shownAsset(await reuseFilm(db(), who, await idOf(named))) };
    await stop(db(), who, await idOf(named));
    return {};
  });
