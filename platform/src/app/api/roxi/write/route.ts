import { serverEnv } from '@/config/env';
import { SITE_STATS_RULES } from '@/config/business-rules';
import { getTranslator } from '@/i18n/server';
import { sameOrigin } from '@/app/api/go/upload';
import { currentSession } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { readBody } from '@/server/domains/connect/http';
import { LONGEST_PASTED } from '@/server/domains/roxi/writing/hear';
import { countWritten } from '@/server/domains/roxi/help-stats';
import { readList } from '@/server/domains/roxi/writing/list';
import { reply } from '@/server/domains/roxi/writing/reply';
import { REMEMBERED, talk } from '@/server/domains/roxi/writing/talk';
import { memberClock, memberPlace } from '@/server/domains/roxi/world';
import { EMERGENCY } from '@/server/domains/roxi/guides/facts';
import { clientAddress, describeNetwork } from '@/server/security/network';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { json } from '../shared';

export const dynamic = 'force-dynamic';

const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.slice(0, LONGEST_PASTED) : null);
/** A clock this machine knows, or none. */
function clock(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 60) return null;
  try { return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone; } catch { return null; }
}

/**
 * Somebody writes to Roxi, with an account or without one (docs/roxi/WRITING.md). The page sends the last things they
 * wrote, all of them each time, so that nothing of a conversation is kept here: it comes in the body, which no log
 * writes down, and is forgotten. What a member asks her to keep is the only thing that stays.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ ok: false }, 403);
  const session = await currentSession();
  const env = serverEnv();
  const who = session ? `user:${session.user.userId}` : `network:${describeNetwork(clientAddress(request.headers, { trustedProxyCount: env.TRUSTED_PROXY_COUNT, header: env.CLIENT_IP_HEADER })).addressHash ?? 'unknown'}`;
  if (!(await consumeRateLimit(db(), RATE_LIMITS.roxiWrite, who)).allowed) return json({ ok: false, error: 'too_many' }, 429);
  const body = await readBody(request);
  if (body === null) return json({ ok: false, error: 'too_large' }, 413);
  let sent: Record<string, unknown> | null = null;
  try { sent = JSON.parse(body) as Record<string, unknown> | null; } catch { /* Answered below. */ }
  const messages = (Array.isArray(sent?.messages) ? sent.messages : []).slice(-REMEMBERED).flatMap((message) => text(message) ?? []);
  if (!messages.length) return json({ ok: false, error: 'nothing_written' }, 400);

  const now = new Date();
  const { locale } = await getTranslator();
  const member = session ? { userId: session.user.userId, sessionId: session.sessionId } : undefined;
  const lives = member ? (await memberPlace(db(), member.userId))?.code.split('.')[1] : undefined;
  const said = typeof sent?.country === 'string' && sent.country in EMERGENCY ? sent.country : undefined;
  // A member's clock is the one of where they live; anybody else's is the one of their phone.
  const timeZone = (member && lives ? (await memberClock(db(), member.userId, now)).timeZone : clock(sent?.timeZone)) ?? SITE_STATS_RULES.dayTimeZone;
  const today = new Date(`${now.toLocaleDateString('en-CA', { timeZone })}T00:00:00Z`);
  const say = talk(messages, { locale, today, place: 'web', country: said ?? lives });
  await countWritten(db(), say);
  return json({ ok: true, ...(await reply(db(), say, { locale, place: 'web', now, timeZone, ...(member ? { member } : {}), ...(typeof sent?.id === 'string' ? { turn: sent.id } : {}), ...(sent?.list ? { list: readList(sent.list) } : {}) })), ...(say.country ? { country: say.country } : {}) });
}
