import { z } from 'zod';
import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { forgetKey, saveKey } from '@/server/domains/film-studio/key';
import { checkKey } from '@/server/domains/film-studio/service';
import { asFounder } from '../shared';

export const dynamic = 'force-dynamic';
const given = z.object({ key: z.string().min(1).max(500) });

/** The founder gives the provider's key. It goes in and never comes out: the answer only says that it was kept. */
export const PUT = (request: Request) =>
  asFounder(request, async (who) => {
    const body = given.safeParse(await request.json().catch(() => null));
    if (!body.success) throw errors.validation('film.error.key_shape');
    await saveKey(db(), who, body.data.key, checkKey);
    return {};
  });

export const DELETE = (request: Request) =>
  asFounder(request, async (who) => {
    await forgetKey(db(), who);
    return {};
  });
