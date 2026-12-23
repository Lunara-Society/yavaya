import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { NO_STORE, readBody } from '@/server/domains/connect/http';
import { revokeToken } from '@/server/domains/connect/oauth';

export const dynamic = 'force-dynamic';

/** The assistant was disconnected at its own side. The answer is always the same: it says nothing about the token. */
export async function POST(request: Request): Promise<NextResponse> {
  const token = new URLSearchParams((await readBody(request)) ?? '').get('token');
  if (token) await revokeToken(db(), token);
  return new NextResponse(null, { status: 200, headers: NO_STORE });
}
