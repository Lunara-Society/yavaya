import { serverEnv } from '@/config/env';
import { CONNECT_RULES, MIND_RULES, SITE_STATS_RULES } from '@/config/business-rules';
import { getTranslator } from '@/i18n/server';
import { sameOrigin } from '@/app/api/go/upload';
import { currentSession } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { LONGEST_PASTED } from '@/server/domains/roxi/writing/hear';
import { countWritten } from '@/server/domains/roxi/help-stats';
import { readList } from '@/server/domains/roxi/writing/list';
import { answer, type Turn } from '@/server/domains/roxi/writing/answer';
import { REMEMBERED } from '@/server/domains/roxi/writing/talk';
import { askedAbout, forgetAfter } from '@/server/domains/roxi/items';
import { memberClock, memberPlace } from '@/server/domains/roxi/world';
import { EMERGENCY } from '@/server/domains/roxi/guides/facts';
import { clientAddress, describeNetwork } from '@/server/security/network';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { json } from '../shared';

export const dynamic = 'force-dynamic';

const text = (value: unknown, longest = LONGEST_PASTED): string | null => (typeof value === 'string' && value.trim() ? value.slice(0, longest) : null);
/** A turn as the page keeps it; or a message alone, as pages that were open before the brain send it. */
function turnIn(value: unknown): Turn | null {
  if (typeof value === 'string') { const said = text(value); return said ? { text: said } : null; }
  const sent = (value ?? {}) as Record<string, unknown>;
  const said = text(sent.text);
  if (!said) return null;
  const more = (['as', 'said', 'told'] as const).flatMap((key) => { const words = text(sent[key], MIND_RULES.turnChars); return words ? [[key, words] as const] : []; });
  return { text: said, ...Object.fromEntries(more) };
}
/** Base64 in the shape of a photo that a page of ours made smaller: JPEG, without where it was taken. Matches "data:image/jpeg;base64,/9j/4AAQ…". Tester: https://regex101.com/?flavor=javascript&regex=%5Edata%3Aimage%5C%2Fjpeg%3Bbase64%2C%5C%2F9j%5C%2F%5BA-Za-z0-9%2B%5C%2F%5D%2B%3D%7B0%2C2%7D%24 */
const PHOTO = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;
/** Base64 writes three bytes with four letters. */
const LONGEST_PHOTO = Math.ceil((MIND_RULES.photoMaxBytes * 4) / 3) + 40;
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
  const body = await request.text();
  if (body.length > CONNECT_RULES.bodyMaxBytes + LONGEST_PHOTO) return json({ ok: false, error: 'too_large' }, 413);
  let sent: Record<string, unknown> | null = null;
  try { sent = JSON.parse(body) as Record<string, unknown> | null; } catch { /* Answered below. */ }
  const photo = typeof sent?.photo === 'string' && sent.photo.length <= LONGEST_PHOTO && PHOTO.test(sent.photo) ? sent.photo : undefined;
  if (body.length > CONNECT_RULES.bodyMaxBytes && !photo) return json({ ok: false, error: 'too_large' }, 413);
  const turns = (Array.isArray(sent?.messages) ? sent.messages : []).slice(-REMEMBERED).flatMap((message) => turnIn(message) ?? []);
  if (!turns.length) return json({ ok: false, error: 'nothing_written' }, 400);

  const now = new Date();
  const { locale } = await getTranslator();
  const member = session ? { userId: session.user.userId, sessionId: session.sessionId } : undefined;
  const lives = member ? (await memberPlace(db(), member.userId))?.code.split('.')[1] : undefined;
  const said = typeof sent?.country === 'string' && sent.country in EMERGENCY ? sent.country : undefined;
  // A member's clock is the one of where they live; anybody else's is the one of their phone.
  const timeZone = (member && lives ? (await memberClock(db(), member.userId, now)).timeZone : clock(sent?.timeZone)) ?? SITE_STATS_RULES.dayTimeZone;
  const today = new Date(`${now.toLocaleDateString('en-CA', { timeZone })}T00:00:00Z`);
  // What she asked when they opened the page: it is only about the first thing that they write.
  const went = member && turns.length === 1 && !photo ? (await askedAbout(db(), member.userId, now))?.title : undefined;
  const about = { locale, today, place: 'web' as const, ...(went === undefined ? {} : { went }), ...(said ?? lives ? { country: said ?? lives } : {}) };
  const whom = { locale, place: 'web' as const, now, timeZone, ...(member ? { member } : {}), ...(typeof sent?.id === 'string' ? { turn: sent.id } : {}), ...(sent?.list ? { list: readList(sent.list) } : {}) };
  const { reply, say, country, taught } = await answer(db(), turns, about, whom, { network: who, ...(photo ? { photo } : {}), ...(went ? { went } : {}) });
  // Told to the brain, it is told: the exact part takes care of its own (reply-dates.ts).
  if (went !== undefined && member && reply.thought) await forgetAfter(db(), member.userId);
  await countWritten(db(), say, taught);
  return json({ ok: true, ...reply, ...(country ? { country } : {}) });
}
