import { z } from 'zod';
import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { confirm, films, quote, refresh } from '@/server/domains/film-studio/service';
import { asFounder, shownFilm } from '../shared';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;
const asked = z.discriminatedUnion('act', [z.object({ act: z.literal('quote'), request: z.unknown() }), z.object({ act: z.literal('confirm'), batchId: z.string().uuid(), totalUsd: z.number().nonnegative() })]);

/** The history, page by page; `?ask=1` first asks the provider how the ones that are being made are doing. */
export const GET = (request: Request) =>
  asFounder(request, async (who) => {
    const { searchParams } = new URL(request.url);
    if (searchParams.get('ask') === '1') await refresh(db());
    const before = new Date(searchParams.get('before') ?? '');
    return { films: (await films(db(), who.userId, Number.isNaN(before.getTime()) ? {} : { before })).map(shownFilm) };
  });

/** A price, and the yes to it. */
export const POST = (request: Request) =>
  asFounder(request, async (who) => {
    const body = asked.safeParse(await request.json().catch(() => null));
    if (!body.success) throw errors.validation('film.error.request');
    if (body.data.act === 'quote') return { quote: await quote(db(), who, body.data.request) };
    return { films: (await confirm(db(), who, body.data)).map(shownFilm) };
  });
