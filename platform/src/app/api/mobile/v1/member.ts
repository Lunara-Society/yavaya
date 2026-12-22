import { NextResponse } from 'next/server';
import type { Translator } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { NO_STORE, bearerMember, failure, unauthenticated } from './fiado/respond';

/**
 * The shape every newer app endpoint shares: read the language, the member
 * and the body, run, answer `{ ok: true, ... }` or the error in the member's
 * own language. Only a Bearer session counts as the member (fiado/respond.ts),
 * so another website can never act through somebody's browser.
 */
type Segments = Record<string, string>;
type Shared = { request: Request; locale: string; t: Translator; body: Record<string, unknown>; params: Segments };
type Context = { params: Promise<Segments> };
type Handler = (request: Request, context: Context) => Promise<NextResponse>;

async function shared(request: Request, context: Context): Promise<Shared> {
  const { locale, t } = await getTranslator();
  // A photo form is read by the one endpoint that takes photos; everything else is JSON.
  const json = request.method !== 'GET' && (request.headers.get('content-type') ?? '').includes('application/json');
  const parsed: unknown = json ? await request.json().catch(() => null) : null;
  return { request, locale, t, body: (typeof parsed === 'object' && parsed !== null ? parsed : {}) as Record<string, unknown>, params: (await context.params) ?? {} };
}

export const forMember =
  (run: (args: Shared & { userId: string }) => Promise<object | void>): Handler =>
  async (request, context) => {
    const args = await shared(request, context);
    const userId = await bearerMember(request);
    if (!userId) return unauthenticated(args.t);
    try {
      return NextResponse.json({ ok: true, ...((await run({ ...args, userId })) ?? {}) }, { headers: NO_STORE });
    } catch (error) {
      return failure(args.t, error);
    }
  };

/** Open to everyone; `userId` is the member when there is one. */
export const forAnyone =
  (run: (args: Shared & { userId: string | null }) => Promise<object | void>): Handler =>
  async (request, context) => {
    const args = await shared(request, context);
    try {
      return NextResponse.json({ ok: true, ...((await run({ ...args, userId: await bearerMember(request) })) ?? {}) }, { headers: NO_STORE });
    } catch (error) {
      return failure(args.t, error);
    }
  };

export const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');
