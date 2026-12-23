import { z } from 'zod';
import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { changeAsset, chosen } from '@/server/domains/film-studio/library';
import { asFounder, serve, UUID } from '../../shared';

export const dynamic = 'force-dynamic';
type Named = { params: Promise<{ id: string }> };
const idOf = async ({ params }: Named) => {
  const { id } = await params;
  if (!UUID.test(id)) throw errors.notFound('film_asset');
  return id;
};
const change = z.object({ roxi: z.boolean().optional(), removed: z.literal(true).optional() });

export const GET = (request: Request, named: Named) =>
  asFounder(request, async (who) => {
    const [asset] = await chosen(db(), who.userId, [await idOf(named)]);
    return serve(request, { key: asset!.storageKey, type: asset!.contentType });
  });

export const PATCH = (request: Request, named: Named) =>
  asFounder(request, async (who) => {
    const asked = change.safeParse(await request.json().catch(() => null));
    if (!asked.success) throw errors.validation('film.error.request');
    await changeAsset(db(), who, await idOf(named), asked.data);
    return {};
  });
