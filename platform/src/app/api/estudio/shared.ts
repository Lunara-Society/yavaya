import 'server-only';
import { db } from '@/server/db/client';
import { currentSession } from '@/server/auth/context';
import type { AuthContext } from '@/server/domains/access/authorize';
import { requireFounder } from '@/server/domains/film-studio/access';
import { store, type Asset } from '@/server/domains/film-studio/library';
import type { Film } from '@/server/domains/film-studio/service';
import type { ByteRange } from '@/server/domains/media/storage';
import { json, refusal, sameOrigin } from '../mirador/shared';

export { json };
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Every door of the studio: the founder, asking from this site. For anybody else there is nothing here. */
export async function asFounder(request: Request, act: (who: AuthContext) => Promise<unknown>): Promise<Response> {
  try {
    const session = await currentSession();
    const who = await requireFounder(db(), session ? { userId: session.user.userId, status: session.user.status } : null);
    if (request.method !== 'GET' && !sameOrigin(request)) return json({ ok: false, error: 'error.forbidden' }, 403);
    const result = await act(who);
    return result instanceof Response ? result : json({ ok: true, ...(result as object) });
  } catch (error) {
    return refusal(error, 'film-studio');
  }
}

/** What the page may know of a film. Where it waits at the provider and what was sent there stay here. */
export const shownFilm = ({ id, engine, mode, prompt, seconds, aspect, inputs, state, priceUsd, failure, byteSize, correlationId, submittedAt, finishedAt }: Film) => ({ id, engine, mode, prompt, seconds, aspect, inputs: inputs as ShownInput[], state, usd: Number(priceUsd), failure, byteSize, correlationId, submittedAt: submittedAt?.toISOString() ?? null, finishedAt: finishedAt?.toISOString() ?? null });
type ShownInput = { id: string; kind: string; title: string; source?: boolean };
export type ShownFilm = ReturnType<typeof shownFilm>;
export const shownAsset = ({ id, kind, title, roxi, byteSize, durationMs, width, height }: Asset) => ({ id, kind, title, roxi, byteSize, seconds: durationMs === null ? null : durationMs / 1000, width, height });
export type ShownAsset = ReturnType<typeof shownAsset>;

/** `bytes=0-` or `bytes=100-200`. Try it: https://regex101.com/?regex=%5Ebytes%3D%28%5Cd%2B%29-%28%5Cd%2A%29%24&testString=bytes%3D0-1023 */
const RANGE = /^bytes=(\d+)-(\d*)$/;

/** A file of the studio, exactly as it is kept, in the pieces that a player asks for. */
export async function serve(request: Request, file: { key: string; type: string; name?: string }): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': file.type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', 'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff',
    ...(file.name ? { 'Content-Disposition': `attachment; filename="${file.name}"` } : {}),
  };
  const asked = request.headers.get('range');
  const match = asked ? RANGE.exec(asked.trim()) : null;
  if (asked && !match) return new Response(null, { status: 416, headers });
  const range: ByteRange | undefined = match ? { start: Number(match[1]), ...(match[2] ? { end: Number(match[2]) } : {}) } : undefined;
  const stored = await store().stream!(file.key, range);
  if (!stored) return json({ ok: false, error: 'error.not_found' }, 404);
  if ('unsatisfiable' in stored) return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${stored.size}` } });
  headers['Content-Length'] = String(stored.length);
  if (stored.range) headers['Content-Range'] = `bytes ${stored.range.start}-${stored.range.end}/${stored.size}`;
  return new Response(stored.body, { status: stored.range ? 206 : 200, headers });
}
