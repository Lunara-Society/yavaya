import { NextResponse } from 'next/server';
import { currentSession } from '@/server/auth/context';
import { getTranslator } from '@/i18n/server';
import { siteUrl } from '@/server/seo';
import { readTrade, writeTrade } from '@/server/domains/trade/http';
import { NO_STORE, failure, unauthenticated } from '../mobile/v1/fiado/respond';
export const dynamic = 'force-dynamic';
async function handle(request: Request) {
  const { t } = await getTranslator();
  const actor = (await currentSession())?.user.userId ?? null;
  try {
    if (request.method === 'GET' && !actor) return unauthenticated(t);
    const result = request.method === 'GET' ? await readTrade(actor!, request) : await writeTrade(actor, request);
    return NextResponse.json({ ok: true, ...result }, { headers: NO_STORE });
  } catch (e) {
    return failure(t, e);
  }
}
export const GET = handle;
export async function POST(request: Request) {
  if (request.headers.get('x-yavaya-trade') !== '1' || request.headers.get('origin') !== new URL(siteUrl()).origin)
    return new Response(null, { status: 403, headers: NO_STORE });
  return handle(request);
}
