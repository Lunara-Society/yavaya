import { serverEnv } from '@/config/env';
import { isLocale } from '@/i18n/config';
import { db } from '@/server/db/client';
import { getTranslator } from '@/i18n/server';
import { currentSession } from '@/server/auth/context';
import { roxiPriceCheck } from '@/server/domains/roxi/service';
import { clientAddress, describeNetwork } from '@/server/security/network';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { json } from '../shared';

export const dynamic = 'force-dynamic';

/**
 * What similar things ask for near a place (read only). A member is counted
 * as one. Without a session it is Roxi's own service asking for somebody who
 * talks to her (docs/roxi/tools.json, `price_check`): the prices are the ones
 * anybody sees on Mercadito, and it is counted by network.
 */
export async function GET(request: Request) {
  const session = await currentSession();
  const env = serverEnv();
  const limit = session
    ? await consumeRateLimit(db(), RATE_LIMITS.roxiLookup, `user:${session.user.userId}`)
    : await consumeRateLimit(db(), RATE_LIMITS.roxiPrice, describeNetwork(clientAddress(request.headers, { trustedProxyCount: env.TRUSTED_PROXY_COUNT, header: env.CLIENT_IP_HEADER })).addressHash ?? 'unknown');
  if (!limit.allowed) return json({ error: 'too_many' }, 429);
  const url = new URL(request.url);
  const field = (name: string) => url.searchParams.get(name)?.slice(0, 80) || undefined;
  const spoken = field('language') ?? '';
  const locale = isLocale(spoken) ? spoken : (await getTranslator()).locale;
  return json(await roxiPriceCheck(db(), { locale, query: field('q'), category: field('category'), place: field('place') }));
}
