import { NextResponse } from 'next/server';
import { db } from '@/server/db/client';
import { bearerToken } from '@/server/auth/bearer';
import { validateSession } from '@/server/auth/session';
import { alphaAccessAllowed } from '@/server/domains/access/alpha';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };

/** No cookies, no arbitrary member ID or email, and no allowlist disclosure. */
export async function GET(request: Request) {
  const token = bearerToken(request.headers.get('authorization'));
  const session = token ? await validateSession(db(), token) : null;
  if (!session) return NextResponse.json({ allowed: false }, { status: 401, headers });
  const allowed = await alphaAccessAllowed(db(), {
    userId: session.user.userId, status: session.user.status,
  });
  return NextResponse.json({ allowed }, { status: allowed ? 200 : 403, headers });
}
