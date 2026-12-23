import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { NO_STORE, readBody } from '@/server/domains/connect/http';
import { OAuthError, trade } from '@/server/domains/connect/oauth';

export const dynamic = 'force-dynamic';

/** The assistant trades its code, or what renews, for a pass. */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    return NextResponse.json(await trade(db(), new URLSearchParams((await readBody(request)) ?? '')), { headers: NO_STORE });
  } catch (error) {
    if (!(error instanceof OAuthError)) throw error;
    return NextResponse.json({ error: error.error, error_description: error.description }, { status: 400, headers: NO_STORE });
  }
}
