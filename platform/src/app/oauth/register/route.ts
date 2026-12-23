import { NextResponse } from 'next/server';
import { requestContext } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { NO_STORE, readBody } from '@/server/domains/connect/http';
import { OAuthError, registerClient } from '@/server/domains/connect/oauth';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';

export const dynamic = 'force-dynamic';

/** An assistant introduces itself (RFC 7591). That lets it in nowhere: a member has to say yes. */
export async function POST(request: Request): Promise<NextResponse> {
  const { addressHash } = await requestContext();
  const limit = await consumeRateLimit(db(), RATE_LIMITS.connectRegister, addressHash ?? 'unknown');
  if (!limit.allowed) return NextResponse.json({ error: 'temporarily_unavailable' }, { status: 429, headers: { ...NO_STORE, 'Retry-After': String(limit.retryAfterSeconds) } });
  try {
    const raw: unknown = JSON.parse((await readBody(request)) ?? 'null');
    const client = await registerClient(db(), raw);
    return NextResponse.json(
      { client_id: client.id, client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000), client_name: client.name, redirect_uris: client.redirectUris, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' },
      { status: 201, headers: NO_STORE },
    );
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ error: 'invalid_client_metadata' }, { status: 400, headers: NO_STORE });
    if (!(error instanceof OAuthError)) throw error;
    return NextResponse.json({ error: error.error, error_description: error.description }, { status: 400, headers: NO_STORE });
  }
}
