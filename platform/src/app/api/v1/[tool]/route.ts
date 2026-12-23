import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { callerOf } from '@/server/domains/connect/caller';
import { ask, NO_STORE, readBody } from '@/server/domains/connect/http';
import { toolNamed, ToolRefusal } from '@/server/domains/connect/tools';

export const dynamic = 'force-dynamic';

/** The same tools as the connector, for a program that a member wrote. One key, one question, one answer. */
export async function POST(request: Request, { params }: { params: Promise<{ tool: string }> }): Promise<NextResponse> {
  const say = (status: number, body: Record<string, unknown>) => NextResponse.json(body, { status, headers: NO_STORE });
  const caller = await callerOf(db(), request.headers);
  if (!caller) return say(401, { error: 'unauthorized', message: 'Send your key as "Authorization: Bearer yvk_…".' });
  const { tool } = await params;
  if (!toolNamed(tool, caller)) return say(404, { error: 'not_found', message: 'There is no such tool. GET /api/v1 lists them.' });
  const text = await readBody(request);
  if (text === null) return say(413, { error: 'too_large' });
  let args: unknown;
  try {
    args = text.trim() ? JSON.parse(text) : {};
  } catch {
    return say(400, { error: 'not_json' });
  }
  try {
    return say(200, await ask(caller, tool, args));
  } catch (error) {
    if (error instanceof ToolRefusal) return say(error.status, { error: 'refused', message: error.message });
    console.error('connect.api', tool, error);
    return say(500, { error: 'internal' });
  }
}
