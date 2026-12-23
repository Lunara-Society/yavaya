import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { callerOf } from '@/server/domains/connect/caller';
import { ask, challenge, NO_STORE, readBody } from '@/server/domains/connect/http';
import { answerMcp, parseFailure } from '@/server/domains/connect/mcp';
import { toolsFor } from '@/server/domains/connect/tools';
import { siteUrl } from '@/server/seo';

export const dynamic = 'force-dynamic';

/** Pages that may ask from a browser. Cookies are never read here, so this is one more lock and not the only one. */
const ORIGINS = ['https://claude.ai', 'https://claude.com', 'https://chatgpt.com'];

/** Yavaya's connector for Claude, ChatGPT and any other assistant that speaks MCP (docs/CONNECT.md). */
export async function POST(request: Request): Promise<NextResponse> {
  const origin = request.headers.get('origin');
  if (origin && origin !== siteUrl() && !ORIGINS.includes(origin)) return new NextResponse(null, { status: 403 });
  const caller = await callerOf(db(), request.headers);
  if (!caller) return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers: { ...NO_STORE, 'WWW-Authenticate': challenge(request.headers.has('authorization'), new URL(request.url).pathname) } });
  const text = await readBody(request);
  if (text === null) return new NextResponse(null, { status: 413 });
  let message: unknown;
  try {
    message = JSON.parse(text);
  } catch {
    return NextResponse.json(parseFailure.body, { status: parseFailure.status, headers: NO_STORE });
  }
  const { status, body } = await answerMcp(message, request.headers, (name, args) => ask(caller, name, args), toolsFor(caller));
  return body ? NextResponse.json(body, { status, headers: NO_STORE }) : new NextResponse(null, { status });
}

/** There is no line to keep open: every question brings its own answer. */
export function GET(): NextResponse {
  return new NextResponse(null, { status: 405, headers: { Allow: 'POST' } });
}
export const DELETE = GET;
