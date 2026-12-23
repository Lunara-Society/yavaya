import { db } from '@/server/db/client';
import { errors } from '@/server/errors';
import { addAsset } from '@/server/domains/film-studio/library';
import { asFounder, shownAsset } from '../shared';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** A new file for the library, as raw bytes: `?title=…&roxi=1`. */
export const POST = (request: Request) =>
  asFounder(request, async (who) => {
    if (!request.body) throw errors.validation('film.error.type');
    const { searchParams } = new URL(request.url);
    const asset = await addAsset(db(), who, { title: searchParams.get('title') ?? '', roxi: searchParams.get('roxi') === '1', contentType: request.headers.get('content-type') ?? '', body: request.body });
    return { asset: shownAsset(asset) };
  });
