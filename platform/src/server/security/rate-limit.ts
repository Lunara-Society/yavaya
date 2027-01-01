import { sql } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { rateLimitCounters } from '@/server/db/schema';
import { BARRIO_SIGNAL_RULES, BUSINESS_PLANS, CONNECT_RULES, DEAL_RULES, MEDIA_RULES, MIND_RULES, MIRADOR_RULES, NEAR_RULES, PROFILE_STUDIO_RULES, ROXI_MEMORY_RULES, SAFE_SPACE_RULES, SANCTUARY_RULES, SCHOOL_RULES, SUNRISE_RULES, TODAY_RULES, TOGETHER_RULES, TURN_RULES } from '@/config/business-rules';

/**
 * Server-side rate limiting.
 *
 * Counters live in the database, keyed by an opaque subject, so a client
 * cannot reset them and so limits hold across instances. This is a fixed
 * window: simple, predictable, and adequate for abuse control. Anything
 * needing smoother behaviour (a payment provider's own quota, for example)
 * should not reuse this.
 */

export type RateLimitDecision = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export type RateLimitRule = {
  /** Bucket name, e.g. `login`, `register`, `verify_code`. */
  bucket: string;
  limit: number;
  windowSeconds: number;
};

/** Limits applied to unauthenticated and abuse-sensitive endpoints. */
export const RATE_LIMITS = {
  /** "Mi gente": journeys somebody begins, and links that one network opens. */
  nearStart: { bucket: 'near_start', limit: NEAR_RULES.startsPerDay, windowSeconds: 24 * 60 * 60 },
  /** "Hoy cerca de ti". */
  todayPublish: { bucket: 'today_publish', limit: TODAY_RULES.publishPerDay, windowSeconds: 24 * 60 * 60 },
  todayTold: { bucket: 'today_told', limit: TODAY_RULES.toldPerNeighbour, windowSeconds: 24 * 60 * 60 },
  /** "Compremos juntos". */
  togetherStart: { bucket: 'together_start', limit: TOGETHER_RULES.startsPerDay, windowSeconds: 24 * 60 * 60 },
  togetherJoin: { bucket: 'together_join', limit: TOGETHER_RULES.joinsPerDay, windowSeconds: 24 * 60 * 60 },
  /** "Reserva tu turno": turns taken from one network with one shop. */
  turnNetwork: { bucket: 'turn_network', limit: TURN_RULES.perNetworkHour, windowSeconds: 60 * 60 },
  /** "Planes para negocios": somebody who asks for one. */
  planNetwork: { bucket: 'plan_network', limit: BUSINESS_PLANS.perNetworkHour, windowSeconds: 60 * 60 },
  nearCode: { bucket: 'near_code', limit: NEAR_RULES.codeTriesPerHour, windowSeconds: 60 * 60 },
  login: { bucket: 'login', limit: 8, windowSeconds: 15 * 60 },
  register: { bucket: 'register', limit: 5, windowSeconds: 60 * 60 },
  verifyCode: { bucket: 'verify_code', limit: 10, windowSeconds: 15 * 60 },
  /** Codes a member asks for to verify by WhatsApp, and codes one WhatsApp number may try: a guess is one in a hundred million. */
  whatsappLinkStart: { bucket: 'whatsapp_link_start', limit: 10, windowSeconds: 60 * 60 },
  whatsappLinkAttempt: { bucket: 'whatsapp_link_attempt', limit: 5, windowSeconds: 60 * 60 },
  /** Reset links asked for, per network and per address: a mailbox is not a target. */
  passwordResetNetwork: { bucket: 'password_reset_network', limit: 5, windowSeconds: 60 * 60 },
  passwordResetAddress: { bucket: 'password_reset_address', limit: 3, windowSeconds: 60 * 60 },
  /** Authenticator codes, per account: six digits fall to guessing without a cap. */
  twoStep: { bucket: 'two_step', limit: 6, windowSeconds: 15 * 60 },
  /** Guesses at the current password from a signed-in session: a stolen session must not become a password oracle. */
  passwordChange: { bucket: 'password_change', limit: 6, windowSeconds: 15 * 60 },
  resendCode: { bucket: 'resend_code', limit: 5, windowSeconds: 60 * 60 },
  /** Asking for an SMS code, per member. Each one costs money to send. */
  phoneStart: { bucket: 'phone_start', limit: 5, windowSeconds: 60 * 60 },
  /**
   * SMS codes to one number, across all accounts — the guard against using
   * the form to flood a stranger's phone, or to pump premium-rate numbers.
   */
  phoneTarget: { bucket: 'phone_target', limit: 5, windowSeconds: 24 * 60 * 60 },
  /** Guesses at the PIN on what Roxi keeps in private (docs/roxi/MEMORY.md). */
  roxiMemoryPin: { bucket: 'roxi_memory_pin', limit: ROXI_MEMORY_RULES.pinTries, windowSeconds: ROXI_MEMORY_RULES.pinTryWindowMinutes * 60 },
  report: { bucket: 'report', limit: 20, windowSeconds: 60 * 60 },
  /** "No vas solo": guesses at the four-digit code of one visit. Ten thousand codes, five tries an hour. */
  companyCode: { bucket: 'company_code', limit: 5, windowSeconds: 60 * 60 },
  /** "Buenos días": invitations made, codes tried (by member, or by network when nobody is signed in), and hugs sent back. */
  sunriseInvite: { bucket: 'sunrise_invite', limit: SUNRISE_RULES.invitesPerDay, windowSeconds: 24 * 60 * 60 },
  sunriseCode: { bucket: 'sunrise_code', limit: SUNRISE_RULES.codeTriesPerHour, windowSeconds: 60 * 60 },
  sunriseHug: { bucket: 'sunrise_hug', limit: SUNRISE_RULES.hugsPerDay, windowSeconds: 24 * 60 * 60 },
  /** "¿Se te fue la luz?": a member's words about one service. */
  barrioSignal: { bucket: 'barrio_signal', limit: BARRIO_SIGNAL_RULES.perHour, windowSeconds: 60 * 60 },
  /** "Trato hecho": codes a seller opens, and codes a buyer tries. */
  dealCode: { bucket: 'deal_code', limit: DEAL_RULES.codesPerDay, windowSeconds: 24 * 60 * 60 },
  dealScan: { bucket: 'deal_scan', limit: 30, windowSeconds: 60 * 60 },
  /** Counts and failures from one phone's network: a phone sends a few a day. */
  appHealth: { bucket: 'app_health', limit: 60, windowSeconds: 60 * 60 },
  /** Mirador (docs/mirador/README.md): videos started per day, comments per hour, and taps (likes, saves, follows, views) per hour — enough for a long evening of watching, not for a script. */
  miradorUpload: { bucket: 'mirador_upload', limit: MIRADOR_RULES.uploadsPerDay, windowSeconds: 24 * 60 * 60 },
  sanctuaryCandle: { bucket: 'sanctuary_candle', limit: SANCTUARY_RULES.candlesPerDay, windowSeconds: 24 * 60 * 60 },
  sanctuaryCandleReport: { bucket: 'sanctuary_candle_report', limit: 10, windowSeconds: 60 * 60 },
  miradorComment: { bucket: 'mirador_comment', limit: MIRADOR_RULES.commentsPerHour, windowSeconds: 60 * 60 },
  miradorTap: { bucket: 'mirador_tap', limit: 900, windowSeconds: 60 * 60 },
  /** Identity Studio, per member: photos stored, drafts saved, profiles published. */
  identityUpload: { bucket: 'identity_upload', limit: PROFILE_STUDIO_RULES.uploadsPerHour, windowSeconds: 60 * 60 },
  identityDraft: { bucket: 'identity_draft', limit: PROFILE_STUDIO_RULES.draftSavesPerHour, windowSeconds: 60 * 60 },
  identityPublish: { bucket: 'identity_publish', limit: PROFILE_STUDIO_RULES.publishesPerHour, windowSeconds: 60 * 60 },
  /** Photos brought in from a link, per member: each is a download the server makes for them. */
  imageLink: { bucket: 'image_link', limit: MEDIA_RULES.linksPerHour, windowSeconds: 60 * 60 },
  /**
   * Conversations with Roxi a member may start in a day. Each one costs real
   * money (voice and the model, billed by ElevenLabs), so this is a cost
   * guard, not a judgement: a member selling a few things uses two or three.
   */
  roxiConversation: { bucket: 'roxi_conversation', limit: 20, windowSeconds: 24 * 60 * 60 },
  /** Searches and look-ups Roxi makes for a member: enough for a busy conversation, not for scraping. */
  roxiLookup: { bucket: 'roxi_lookup', limit: 120, windowSeconds: 60 * 60 },
  /** What similar things cost, asked without signing in: by Roxi's own service for everybody who talks to her, so by network and with room. */
  roxiPrice: { bucket: 'roxi_price', limit: 600, windowSeconds: 60 * 60 },
  /** Messages written to Roxi (docs/roxi/WRITING.md): by member, or by network for whoever has no account; a phone company puts many people behind one address. */
  roxiWrite: { bucket: 'roxi_write', limit: 600, windowSeconds: 60 * 60 },
  /** The one box of the home page, which asks at every pause of whoever is writing: a few for each question. By member or by network, like the one above. */
  askBox: { bucket: 'ask_box', limit: 1_500, windowSeconds: 60 * 60 },
  /** Questions that need Roxi's brain (docs/roxi/BRAIN.md): so that nobody uses up everybody's free day. */
  roxiMindMember: { bucket: 'roxi_mind_member', limit: MIND_RULES.perDay.member, windowSeconds: 24 * 60 * 60 },
  roxiMindNetwork: { bucket: 'roxi_mind_network', limit: MIND_RULES.perDay.network, windowSeconds: 24 * 60 * 60 },
  /** A telephone that asks to ring, or answers an alert (docs/ALERTS.md). */
  alerts: { bucket: 'alerts', limit: 120, windowSeconds: 60 * 60 },
  /** Listing drafts Roxi saves with photos (docs/roxi/FLAGSHIP.md): each one stores images, so fewer than look-ups. */
  roxiDraft: { bucket: 'roxi_draft', limit: 30, windowSeconds: 60 * 60 },
  /** Appeals from a sanction notice, per network: one appeal each, a few tries for typos. */
  appeal: { bucket: 'appeal', limit: 5, windowSeconds: 60 * 60 },
  /** Publishing during the 72-hour monitoring window. */
  publishMonitored: { bucket: 'publish_monitored', limit: 10, windowSeconds: 60 * 60 },
  publishStandard: { bucket: 'publish_standard', limit: 60, windowSeconds: 60 * 60 },
  /** Replies in Community: enough for a real conversation, not for flooding one. */
  communityReply: { bucket: 'community_reply', limit: 30, windowSeconds: 60 * 60 },
  /** Espacio Violeta, per member: a real conversation, not a flood. */
  safeSpaceMessage: { bucket: 'safe_space_message', limit: SAFE_SPACE_RULES.messagesPerHour, windowSeconds: 60 * 60 },
  /** Starting a checkout, per member: room for a changed mind, not for card testing. */
  paymentCheckout: { bucket: 'payment_checkout', limit: 10, windowSeconds: 60 * 60 },
  /** Saving a Yavaya Play character: a long session of trying things on, not a script. */
  playSave: { bucket: 'play_save', limit: 120, windowSeconds: 60 * 60 },
  /** Each run is replayed on the server: enough for a player who finishes often, not for a flood. */
  playRun: { bucket: 'play_run', limit: 90, windowSeconds: 60 * 60 },
  playShop: { bucket: 'play_shop', limit: 60, windowSeconds: 60 * 60 },
  /** Anonymous counts, per address-free key (a random id the page holds). */
  playSignal: { bucket: 'play_signal', limit: 600, windowSeconds: 60 * 60 },
  /** A member's own AI (docs/CONNECT.md): what it asks, keys made, and assistants that introduce themselves. */
  connectCall: { bucket: 'connect_call', limit: CONNECT_RULES.callsPerHour, windowSeconds: 60 * 60 },
  teachCall: { bucket: 'teach_call', limit: SCHOOL_RULES.callsPerHour, windowSeconds: 60 * 60 },
  schoolTry: { bucket: 'school_try', limit: SCHOOL_RULES.triesPerHour, windowSeconds: 60 * 60 },
  connectKey: { bucket: 'connect_key', limit: 20, windowSeconds: 60 * 60 },
  connectRegister: { bucket: 'connect_register', limit: CONNECT_RULES.registrationsPerHour, windowSeconds: 60 * 60 },
  /** Prices asked for an ad: each one lends the photos to the provider. */
  filmAd: { bucket: 'film_ad', limit: 20, windowSeconds: 60 * 60 },
  filmByAssistant: { bucket: 'film_by_assistant', limit: CONNECT_RULES.filmsPerDay, windowSeconds: 24 * 60 * 60 },
  safeSpaceThread: { bucket: 'safe_space_thread', limit: SAFE_SPACE_RULES.newThreadsPerDay, windowSeconds: 24 * 60 * 60 },
} as const satisfies Record<string, RateLimitRule>;

/**
 * Consumes one unit from a bucket.
 *
 * The upsert is a single statement so concurrent requests cannot both read a
 * stale count. An expired window is reset in the same statement.
 */
export async function consumeRateLimit(
  executor: Executor,
  rule: RateLimitRule,
  subject: string,
): Promise<RateLimitDecision> {
  const key = `${rule.bucket}:${subject}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + rule.windowSeconds * 1000);

  // The new window is derived inside SQL rather than passed as a timestamp
  // parameter: `now()` is the database's clock, which keeps windows consistent
  // across application instances whose clocks may differ.
  const windowInterval = sql`(${rule.windowSeconds} * interval '1 second')`;

  const rows = await executor
    .insert(rateLimitCounters)
    .values({ key, windowStart: now, count: '1', expiresAt })
    .onConflictDoUpdate({
      target: rateLimitCounters.key,
      set: {
        count: sql`case when ${rateLimitCounters.expiresAt} <= now() then '1'
                       else (${rateLimitCounters.count}::bigint + 1)::text end`,
        windowStart: sql`case when ${rateLimitCounters.expiresAt} <= now() then now()
                              else ${rateLimitCounters.windowStart} end`,
        expiresAt: sql`case when ${rateLimitCounters.expiresAt} <= now() then now() + ${windowInterval}
                            else ${rateLimitCounters.expiresAt} end`,
      },
    })
    .returning({ count: rateLimitCounters.count, expiresAt: rateLimitCounters.expiresAt });

  const row = rows[0];
  if (!row) return { allowed: true, remaining: rule.limit - 1, retryAfterSeconds: 0 };

  const count = Number(row.count);
  const remaining = Math.max(0, rule.limit - count);
  const retryAfterSeconds = Math.max(0, Math.ceil((row.expiresAt.getTime() - now.getTime()) / 1000));

  return { allowed: count <= rule.limit, remaining, retryAfterSeconds };
}

/** Reads a bucket without consuming from it. */
export async function peekRateLimit(
  executor: Executor,
  rule: RateLimitRule,
  subject: string,
): Promise<RateLimitDecision> {
  const key = `${rule.bucket}:${subject}`;
  const [row] = await executor
    .select({ count: rateLimitCounters.count, expiresAt: rateLimitCounters.expiresAt })
    .from(rateLimitCounters)
    .where(sql`${rateLimitCounters.key} = ${key} and ${rateLimitCounters.expiresAt} > now()`)
    .limit(1);

  if (!row) return { allowed: true, remaining: rule.limit, retryAfterSeconds: 0 };
  const count = Number(row.count);
  return {
    allowed: count < rule.limit,
    remaining: Math.max(0, rule.limit - count),
    retryAfterSeconds: Math.max(0, Math.ceil((row.expiresAt.getTime() - Date.now()) / 1000)),
  };
}

/** Housekeeping for expired counters. */
export async function purgeExpiredRateLimits(executor: Executor): Promise<void> {
  await executor.delete(rateLimitCounters).where(sql`${rateLimitCounters.expiresAt} <= now()`);
}
