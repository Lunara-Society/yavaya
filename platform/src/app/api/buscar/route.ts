import { serverEnv } from '@/config/env';
import { CONNECT_RULES, SITE_STATS_RULES } from '@/config/business-rules';
import { sameOrigin } from '@/app/api/go/upload';
import { json } from '@/app/api/roxi/shared';
import { getTranslator } from '@/i18n/server';
import { currentSession } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { answerAtOnce, countryOf } from '@/server/domains/discovery/at-once';
import { chosenPlace } from '@/server/place-choice';
import { clientAddress, describeNetwork } from '@/server/security/network';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { fromStoreApp } from '@/server/store-visit';

export const dynamic = 'force-dynamic';

const LONGEST = 300;
/** A clock this machine knows, or the one of where Yavaya began. */
function clock(value: unknown): string {
  if (typeof value === 'string' && value.length <= 60) try { return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone; } catch { /* Not a clock. */ }
  return SITE_STATS_RULES.dayTimeZone;
}

/**
 * The one box, asked at every pause of whoever is writing in it (ui/ciudad/box.tsx). What they write comes in the body, which no
 * log writes down; it is not kept, counted or sent anywhere (server/domains/discovery/at-once.ts).
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ ok: false }, 403);
  const env = serverEnv();
  const session = await currentSession();
  const who = session ? `user:${session.user.userId}` : `network:${describeNetwork(clientAddress(request.headers, { trustedProxyCount: env.TRUSTED_PROXY_COUNT, header: env.CLIENT_IP_HEADER })).addressHash ?? 'unknown'}`;
  if (!(await consumeRateLimit(db(), RATE_LIMITS.askBox, who)).allowed) return json({ ok: false, error: 'too_many' }, 429);
  const body = await request.text();
  if (body.length > CONNECT_RULES.bodyMaxBytes) return json({ ok: false, error: 'too_large' }, 413);
  let sent: Record<string, unknown> | null = null;
  try { sent = JSON.parse(body) as Record<string, unknown> | null; } catch { /* Answered below. */ }
  const said = typeof sent?.q === 'string' ? sent.q.slice(0, LONGEST).trim() : '';
  // A "?" alone is not a question.
  if (!/[\p{L}\p{N}]/u.test(said)) return json({ ok: false, error: 'nothing_written' }, 400);
  const { locale, t } = await getTranslator();
  const [place, store] = await Promise.all([chosenPlace(locale), fromStoreApp()]);
  const timeZone = clock(sent?.timeZone);
  const answer = await answerAtOnce(db(), { said, t, locale, viewerId: session?.user.userId ?? null, place: place ? { code: place.code, name: place.name } : null, country: countryOf(place?.code ?? null, timeZone), talk: !store, now: new Date(), timeZone });
  return json({ ok: true, answer });
}
