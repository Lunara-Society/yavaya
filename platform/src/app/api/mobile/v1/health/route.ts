import { db } from '@/server/db/client';
import { requestContext } from '@/server/auth/context';
import { readHealth, recordHealth } from '@/server/domains/ops/app-health';
import { RATE_LIMITS, consumeRateLimit } from '@/server/security/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * What the app counted and what broke (docs/APP-HEALTH.md). Anyone can call
 * it, so it trusts nothing and always answers an empty 204. The network is
 * used, hashed, only to refuse a flood; it is never stored with the counts.
 */
export async function POST(request: Request): Promise<Response> {
  const nothing = new Response(null, { status: 204 });
  const context = await requestContext();
  const rate = await consumeRateLimit(db(), RATE_LIMITS.appHealth, context.addressHash ?? 'unknown');
  if (!rate.allowed) return nothing;
  const message = readHealth(await request.json().catch(() => null));
  await recordHealth(db(), message).catch((error: unknown) => console.error('app.health', error instanceof Error ? error.message : 'failed'));
  return nothing;
}
