/**
 * Capability states.
 *
 * Every capability in Yavaya declares exactly one of these, and the interface
 * renders it. This is the mechanism behind the standard: nothing may be
 * presented as working when it is not.
 *
 *   REAL      — implemented, wired to production infrastructure, working now.
 *   DEMO      — visible sample content. Explicitly marked, excluded from every
 *               statistic, never generates a notification, expires.
 *   MOCK      — a stand-in with no real behaviour behind it. Must never appear
 *               in a user-facing flow that implies it works.
 *   REQUIRES_CONFIGURATION — implemented, but inert until credentials, an
 *               external provider, or a regulatory decision is supplied.
 *
 * A capability may not be `REAL` because it "basically works". If any part of
 * the path to a user-visible result is simulated, it is not REAL.
 */
export const CAPABILITY_STATES = ['REAL', 'DEMO', 'MOCK', 'REQUIRES_CONFIGURATION'] as const;

export type CapabilityState = (typeof CAPABILITY_STATES)[number];

export type Capability = {
  key: string;
  /** i18n key for the capability's name. */
  nameKey: string;
  /** i18n key for one line describing what it does. */
  detailKey: string;
  state: CapabilityState;
  group: 'platform' | 'trust' | 'district' | 'integration';
  /**
   * For anything not REAL: what would have to happen. Written for an operator,
   * not a user. Kept in English deliberately — it points at documentation and
   * configuration keys, which are not translated.
   */
  blockedBy?: string;
  /**
   * i18n key for how a REAL claim is known, shown under it on /status and
   * /transparency. For a capability whose real-data path has been proved by
   * tests but has not yet carried real use, this says exactly that — "it
   * renders" or "the demo works" is never offered as evidence.
   */
  evidenceKey?: string;
};

/**
 * The platform capability register.
 *
 * This is the single source of truth for `/status`, and the place a reviewer
 * looks to answer "what actually works?". Changing a state here without the
 * implementation to match it is the one thing this file exists to prevent.
 */
export const CAPABILITIES: readonly Capability[] = [
  // --- Platform -------------------------------------------------------------
  {
    key: 'identity',
    nameKey: 'capability.identity.name',
    detailKey: 'capability.identity.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'authentication',
    nameKey: 'capability.authentication.name',
    detailKey: 'capability.authentication.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'email_verification',
    nameKey: 'capability.email_verification.name',
    detailKey: 'capability.email_verification.detail',
    /*
     * Not REAL, and the distinction matters. Every part of the flow this side
     * of the inbox works: the page, code entry, expiry, attempt limits,
     * resend with its cooldown and daily cap, and activation of the account.
     * A member still cannot finish it, because the code never arrives. Judged
     * from the member's side rather than the code's, that is not "real".
     */
    state: 'REQUIRES_CONFIGURATION',
    group: 'platform',
    blockedBy:
      'Implemented and tested end to end against the database. Blocked on email delivery: set EMAIL_PROVIDER with its credentials (smtp: SMTP_URL; resend: RESEND_API_KEY) and EMAIL_FROM and this becomes REAL with no code change.',
  },
  {
    key: 'password_reset',
    nameKey: 'capability.password_reset.name',
    detailKey: 'capability.password_reset.detail',
    // Measured from email delivery, like email verification: the link has to arrive.
    state: 'REQUIRES_CONFIGURATION',
    group: 'platform',
    blockedBy: 'Implemented; needs email delivery (EMAIL_PROVIDER with credentials) for the link to arrive.',
  },
  {
    key: 'two_step',
    nameKey: 'capability.two_step.name',
    detailKey: 'capability.two_step.detail',
    // Measured: offered only when TWO_STEP_KEY is set to seal the secrets.
    state: 'REQUIRES_CONFIGURATION',
    group: 'platform',
    blockedBy: 'TWO_STEP_KEY is not set (32+ random characters). Without it two-step sign-in is not offered.',
  },
  {
    key: 'authorization',
    nameKey: 'capability.authorization.name',
    detailKey: 'capability.authorization.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'geography',
    nameKey: 'capability.geography.name',
    detailKey: 'capability.geography.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'language',
    nameKey: 'capability.language.name',
    detailKey: 'capability.language.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'appearance',
    nameKey: 'capability.appearance.name',
    detailKey: 'capability.appearance.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    // Designs from the library (files in public/identity, listed in
    // identity-assets.json), themes, sections and privacy need nothing
    // outside Yavaya, so they work wherever the site runs.
    key: 'identity_studio',
    nameKey: 'capability.identity_studio.name',
    detailKey: 'capability.identity_studio.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    // A member's own photos need somewhere to keep them. Measured from media
    // storage like the Mercadito; without it the Studio does not offer the
    // upload at all. This declaration is the not-yet-configured case.
    key: 'identity_photos',
    nameKey: 'capability.identity_photos.name',
    detailKey: 'capability.identity_photos.detail',
    state: 'REQUIRES_CONFIGURATION',
    group: 'platform',
    blockedBy: 'Needs media storage (MEDIA_STORAGE_PROVIDER with its credentials). Designs from the library work without it.',
  },
  {
    // Yavaya's own counts: pages seen, where visits came from, and speed on
    // real phones, per day. First-party, no cookies or identifiers; the
    // owner reads them in the panel (/admin/visitas).
    key: 'site_stats',
    nameKey: 'capability.site_stats.name',
    detailKey: 'capability.site_stats.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'notifications',
    nameKey: 'capability.notifications.name',
    detailKey: 'capability.notifications.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'notification_preferences',
    nameKey: 'capability.notification_preferences.name',
    detailKey: 'capability.notification_preferences.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'location_privacy',
    nameKey: 'capability.location_privacy.name',
    detailKey: 'capability.location_privacy.detail',
    state: 'REAL',
    group: 'platform',
  },

  // --- Trust ----------------------------------------------------------------
  {
    key: 'anti_duplication',
    nameKey: 'capability.anti_duplication.name',
    detailKey: 'capability.anti_duplication.detail',
    state: 'REAL',
    group: 'trust',
  },
  {
    key: 'new_user_monitoring',
    nameKey: 'capability.new_user_monitoring.name',
    detailKey: 'capability.new_user_monitoring.detail',
    state: 'REAL',
    group: 'trust',
  },
  {
    key: 'audit',
    nameKey: 'capability.audit.name',
    detailKey: 'capability.audit.detail',
    state: 'REAL',
    group: 'trust',
  },
  {
    key: 'tokens',
    nameKey: 'capability.tokens.name',
    detailKey: 'capability.tokens.detail',
    state: 'REAL',
    group: 'trust',
  },
  {
    key: 'referrals',
    nameKey: 'capability.referrals.name',
    detailKey: 'capability.referrals.detail',
    state: 'REAL',
    group: 'trust',
  },
  {
    key: 'reputation',
    nameKey: 'capability.reputation.name',
    detailKey: 'capability.reputation.detail',
    state: 'REAL',
    group: 'trust',
  },
  {
    key: 'trust_shield',
    nameKey: 'capability.trust_shield.name',
    detailKey: 'capability.trust_shield.detail',
    state: 'REAL',
    group: 'trust',
  },
  {
    key: 'rate_limiting',
    nameKey: 'capability.rate_limiting.name',
    detailKey: 'capability.rate_limiting.detail',
    state: 'REAL',
    group: 'trust',
  },
  {
    key: 'moderation',
    nameKey: 'capability.moderation.name',
    detailKey: 'capability.moderation.detail',
    // Reports and shared tickets in every district that takes them, removal of
    // content, and account sanctions (suspend, ban, reinstate) in /admin/members,
    // each with its reason in the enforcement record and the audit log.
    state: 'REAL',
    group: 'trust',
  },
  {
    key: 'live_activity',
    nameKey: 'capability.live_activity.name',
    detailKey: 'capability.live_activity.detail',
    state: 'REAL',
    group: 'trust',
    blockedBy:
      'Implemented and real, but emits nothing until districts produce events. It is never padded with invented activity.',
  },

  // --- Districts ------------------------------------------------------------
  {
    key: 'mercadito',
    nameKey: 'capability.mercadito.name',
    detailKey: 'capability.mercadito.detail',
    /*
     * Built: browsing, search, publishing with photos, the token charge, the
     * new-seller limit, editing, closing and WhatsApp contact. It can only
     * work where photos can be stored, so the live state is measured from
     * media storage (see `measured()` in platform/capability.ts); this
     * declaration is the not-yet-configured case.
     */
    state: 'REQUIRES_CONFIGURATION',
    group: 'district',
    blockedBy: 'Needs media storage: publishing requires at least one photo.',
  },
  {
    key: 'community',
    nameKey: 'capability.community.name',
    detailKey: 'capability.community.detail',
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'play_gems',
    nameKey: 'capability.play_gems.name',
    detailKey: 'capability.play_gems.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'member_card',
    nameKey: 'capability.member_card.name',
    detailKey: 'capability.member_card.detail',
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'mirador',
    nameKey: 'capability.mirador.name',
    detailKey: 'capability.mirador.detail',
    /*
     * Built (docs/mirador/README.md): upload in parts, checking and encoding
     * with ffmpeg, the feed and its six tabs, likes, comments, follows,
     * saves, shares, reports, blocks and links to listings, stores, services
     * and posts. It needs the media bucket, so the live state is measured
     * from media storage (`measured()`); this is the unconfigured case.
     * Whether members can open it is a separate switch (`mirador.open`).
     */
    state: 'REQUIRES_CONFIGURATION',
    group: 'platform',
    blockedBy: 'Media storage (MEDIA_STORAGE_PROVIDER=s3 and the MEDIA_S3_* keys) and ffmpeg in the image. Members see it once the owner turns on mirador.open.',
  },
  {
    key: 'connect',
    nameKey: 'capability.connect.name',
    detailKey: 'capability.connect.detail',
    /* Built (docs/CONNECT.md): keys, sign-in for assistants and the tools, all of it here. Nothing outside has to be set up. */
    state: 'REAL',
    group: 'platform',
  },
  {
    key: 'film_studio',
    nameKey: 'capability.film_studio.name',
    detailKey: 'capability.film_studio.detail',
    /*
     * Built (docs/FILM-STUDIO.md) against Higgsfield's documented API, and
     * tested against a stand-in for it. REAL only once a film ordered with
     * the owner's key has come back and been kept.
     */
    state: 'REQUIRES_CONFIGURATION',
    group: 'integration',
    blockedBy: 'A Higgsfield key with a prepaid balance (given on /admin/estudio, or HIGGSFIELD_API_KEY), media storage, and one real film made with them.',
  },
  {
    key: 'film_ads',
    nameKey: 'capability.film_ads.name',
    detailKey: 'capability.film_ads.detail',
    /* Built (docs/STUDIO-PLANS.md) and closed (FILM_SALES in config/film-plans.ts): only the founder sees it. */
    state: 'REQUIRES_CONFIGURATION',
    group: 'integration',
    blockedBy: "The owner's yes to the prices, one real film made with his key, Higgsfield's written consent to sell films made with its API, and Stripe live.",
  },
  {
    key: 'studio_3d',
    nameKey: 'capability.studio_3d.name',
    detailKey: 'capability.studio_3d.detail',
    /* Measured (capability.ts): the studio itself runs on the member's telephone; its pass needs the payment provider. */
    state: 'REQUIRES_CONFIGURATION',
    group: 'integration',
    blockedBy: 'No payment provider is configured (STRIPE_SECRET_KEY), so nobody can take the monthly pass.',
  },
  {
    key: 'mirador_offers',
    nameKey: 'capability.mirador_offers.name',
    detailKey: 'capability.mirador_offers.detail',
    /*
     * Built (docs/mirador/README.md, "Offers"): photos turned into a video,
     * an offer on a video (sell, give, pay what you like, for food kitchens),
     * "Lo quiero" requests the creator accepts or declines, food rules and
     * expiry. Payment is in person; nothing here takes money. Measured from
     * media storage, like Mirador itself.
     */
    state: 'REQUIRES_CONFIGURATION',
    group: 'platform',
    blockedBy: 'Media storage (MEDIA_STORAGE_PROVIDER=s3 and the MEDIA_S3_* keys), as for Mirador.',
  },
  {
    key: 'mirador_voice',
    nameKey: 'capability.mirador_voice.name',
    detailKey: 'capability.mirador_voice.detail',
    /*
     * Built (docs/mirador/README.md, "Voiceover"): a creator's script spoken
     * in Roxi's voice by ElevenLabs, mixed over the video, with captions;
     * paid in tokens, refunded once if it cannot be made. Measured: it needs
     * the ElevenLabs key and the media bucket; the button is absent without them.
     */
    state: 'REQUIRES_CONFIGURATION',
    group: 'platform',
    blockedBy: 'ELEVENLABS_API_KEY (text to speech) and media storage.',
  },
  {
    key: 'sanctuary_candle',
    nameKey: 'capability.sanctuary_candle.name',
    detailKey: 'capability.sanctuary_candle.detail',
    /* Built (docs/sanctuary/CANDLE.md): the film is a file in /public, the prayer is the daily light's, sharing is the phone's own. Nothing external. */
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'board_districts',
    nameKey: 'capability.board_districts.name',
    detailKey: 'capability.board_districts.detail',
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'company',
    nameKey: 'capability.company.name',
    detailKey: 'capability.company.detail',
    /* Built (docs/COMPANY.md). Its details are sealed with ROXI_KEY, so the live state is measured from it. */
    state: 'REQUIRES_CONFIGURATION',
    group: 'district',
    blockedBy: 'Needs ROXI_KEY: the person’s place, name and phone are only ever stored encrypted.',
    evidenceKey: 'capability.app_evidence.tests',
  },
  {
    key: 'sunrise',
    nameKey: 'capability.sunrise.name',
    detailKey: 'capability.sunrise.detail',
    /* Built (docs/SUNRISE.md). It leans on the quarter-hour schedule, and says it is not an emergency service. */
    state: 'REAL',
    group: 'district',
    evidenceKey: 'capability.app_evidence.tests',
  },
  {
    // Times by appointment (docs/TURNS.md).
    key: 'turns',
    nameKey: 'capability.turns.name',
    detailKey: 'capability.turns.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.turns.evidence',
  },
  {
    // What Yavaya does for a business every month, and what it costs (docs/PLANS-BUSINESS.md). Nobody pays online.
    key: 'business_plans',
    nameKey: 'capability.business_plans.name',
    detailKey: 'capability.business_plans.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.business_plans.evidence',
  },
  {
    // The buses of Managua (docs/BUS.md). Worked out on the telephone, from a map that volunteers make.
    key: 'bus',
    nameKey: 'capability.bus.name',
    detailKey: 'capability.bus.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.bus.evidence',
  },
  {
    // A whole sack between several neighbours (docs/TOGETHER.md).
    key: 'together',
    nameKey: 'capability.together.name',
    detailKey: 'capability.together.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.together.evidence',
  },
  {
    // Work and food for today (docs/TODAY.md).
    key: 'today',
    nameKey: 'capability.today.name',
    detailKey: 'capability.today.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.today.evidence',
  },
  {
    // What a government gives to whoever asks for it (docs/roxi/AID.md). Read by hand, with the day on it.
    key: 'aid',
    nameKey: 'capability.aid.name',
    detailKey: 'capability.aid.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.aid.evidence',
  },
  {
    // A video with somebody's name, made on the telephone of whoever sends it (docs/roxi/GREETING.md).
    key: 'greeting',
    nameKey: 'capability.greeting.name',
    detailKey: 'capability.greeting.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.greeting.evidence',
  },
  {
    // Their own notes, asked back to them on the days they need it (docs/STUDY.md).
    key: 'study',
    nameKey: 'capability.study.name',
    detailKey: 'capability.study.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.study.evidence',
  },
  {
    // How many come out of what there is, what runs out first and what to buy for more, worked out on their own telephone (docs/BATCH.md).
    key: 'batch',
    nameKey: 'capability.batch.name',
    detailKey: 'capability.batch.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.batch.evidence',
  },
  {
    // How many rods, pipes or boards to buy and where to cut them, worked out on their own telephone (docs/CUTS.md).
    key: 'cuts',
    nameKey: 'capability.cuts.name',
    detailKey: 'capability.cuts.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.cuts.evidence',
  },
  {
    // One search for the market, the boards and Roxi: names, spelling, prices and what it must not be (docs/SEARCH.md).
    key: 'search',
    nameKey: 'capability.search.name',
    detailKey: 'capability.search.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.search.evidence',
  },
  {
    // Photos of papers, straight and clean, in one PDF. Made on the telephone (docs/roxi/PAPERS.md).
    key: 'papers',
    nameKey: 'capability.papers.name',
    detailKey: 'capability.papers.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.papers.evidence',
  },
  {
    // What somebody sells or has to say, as a picture, drawn on their own telephone (docs/roxi/POSTER.md).
    key: 'poster',
    nameKey: 'capability.poster.name',
    detailKey: 'capability.poster.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.poster.evidence',
  },
  {
    // The first day, week and month of whoever was deported or came back (docs/roxi/RETURN.md). Read by hand, with the day on it.
    key: 'returning',
    nameKey: 'capability.returning.name',
    detailKey: 'capability.returning.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.returning.evidence',
  },
  {
    // The same suspicious message in several hands (docs/roxi/SHIELD.md). It speaks once enough people have brought it.
    key: 'shield',
    nameKey: 'capability.shield.name',
    detailKey: 'capability.shield.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.shield.evidence',
  },
  {
    key: 'roxi_mind',
    nameKey: 'capability.roxi_mind.name',
    detailKey: 'capability.roxi_mind.detail',
    /*
     * Proved with a stand-in, and by hand with the same model on our own
     * machine. REAL only once Cloudflare itself has answered somebody.
     */
    state: 'REQUIRES_CONFIGURATION',
    group: 'platform',
    blockedBy: 'A free Cloudflare Workers AI key, given by the founder on /admin/cerebro. See docs/roxi/BRAIN.md.',
  },
  {
    key: 'roxi_school',
    nameKey: 'capability.roxi_school.name',
    detailKey: 'capability.roxi_school.detail',
    /* The lessons and the door are real and tested. That the founder's own assistant can come in by it is not known until it does. */
    state: 'REAL',
    group: 'platform',
  },
  {
    // Arriving well, and "¿estás bien?" after an earthquake (docs/NEAR.md). Never an emergency service.
    key: 'near',
    nameKey: 'capability.near.name',
    detailKey: 'capability.near.detail',
    state: 'REAL',
    group: 'platform',
    evidenceKey: 'capability.near.evidence',
  },
  {
    key: 'live_cuts',
    nameKey: 'capability.live_cuts.name',
    detailKey: 'capability.live_cuts.detail',
    state: 'REAL',
    group: 'district',
    evidenceKey: 'capability.app_evidence.tests',
  },
  {
    key: 'real_deals',
    nameKey: 'capability.real_deals.name',
    detailKey: 'capability.real_deals.detail',
    state: 'REAL',
    group: 'district',
    evidenceKey: 'capability.app_evidence.tests',
  },
  {
    key: 'neighbour_listings',
    nameKey: 'capability.neighbour_listings.name',
    detailKey: 'capability.neighbour_listings.detail',
    state: 'REAL',
    group: 'district',
    evidenceKey: 'capability.app_evidence.tests',
  },
  {
    key: 'safety_reports',
    nameKey: 'capability.safety_reports.name',
    detailKey: 'capability.safety_reports.detail',
    state: 'REAL',
    group: 'trust',
    evidenceKey: 'capability.app_evidence.tests',
  },
  {
    key: 'services',
    nameKey: 'capability.services.name',
    detailKey: 'capability.services.detail',
    // Real in what it promises: requests, replies and reviews between
    // members. No payment passes through Yavaya, and a licence reads
    // "verified" only after a person checked it.
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'work',
    nameKey: 'capability.work.name',
    detailKey: 'capability.work.detail',
    // Real in what it promises: offers with stated pay, profiles and
    // applications the employer decides. Free while professional
    // subscriptions cannot be paid (`work_subscriptions` below).
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'work_subscriptions',
    nameKey: 'capability.work_subscriptions.name',
    detailKey: 'capability.work_subscriptions.detail',
    state: 'REQUIRES_CONFIGURATION',
    group: 'district',
    blockedBy: 'Card payments are live for tokens, but recurring subscriptions are not built yet and the owner has not set their start date. Until then applying is free and each employer posts up to 2 open offers free (beyond that, tokens).',
  },
  {
    key: 'safe_space',
    nameKey: 'capability.safe_space.name',
    detailKey: 'capability.safe_space.detail',
    /*
     * Measured: REAL only when SAFE_SPACE_KEY is set, because without it the
     * space refuses to store a single message. What it promises is encryption
     * at rest, not end to end, and a self-declared women-only room — the
     * pages say both plainly.
     */
    state: 'REQUIRES_CONFIGURATION',
    group: 'district',
    blockedBy: 'SAFE_SPACE_KEY is not set. Without it Espacio Violeta stays closed rather than store conversations readable.',
  },
  {
    key: 'animals',
    nameKey: 'capability.animals.name',
    detailKey: 'capability.animals.detail',
    // Real in what it promises: a certificate earned by passing the guide's
    // quiz, rescuers a person approved, and applications rescuers decide.
    // Home visits happen outside Yavaya; nothing here claims to verify a home.
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'sanctuary',
    nameKey: 'capability.sanctuary.name',
    detailKey: 'capability.sanctuary.detail',
    // Real in what it promises: churches a person reviewed, and words those
    // churches wrote. Yavaya publishes no devotional content of its own.
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'community_groups',
    nameKey: 'capability.community_groups.name',
    detailKey: 'capability.community_groups.detail',
    state: 'REQUIRES_CONFIGURATION',
    group: 'district',
    blockedBy:
      'Not built. Community groups need their own design (membership, group moderators) before they exist.',
  },
  {
    key: 'mercadito_moderation',
    nameKey: 'capability.mercadito_moderation.name',
    detailKey: 'capability.mercadito_moderation.detail',
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'listing_screening',
    nameKey: 'capability.listing_screening.name',
    detailKey: 'capability.listing_screening.detail',
    /*
     * Not built, and "requires configuration" undersells that: the checks
     * the Master Bible lists beyond exact duplicates need a provider or a
     * policy decision each. Stated here so /status does not imply them.
     */
    state: 'REQUIRES_CONFIGURATION',
    group: 'district',
    blockedBy:
      'Not built. Exact duplicate photos across sellers and repeated titles are flagged today. Reverse image search (photos stolen from other sites) needs a provider; scam-keyword lists and price-anomaly thresholds need an operations decision per category and market.',
  },
  // The remaining districts are Phase 1 or later and not built.
  {
    key: 'districts',
    nameKey: 'capability.districts.name',
    detailKey: 'capability.districts.detail',
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'yavayago',
    nameKey: 'capability.yavayago.name',
    detailKey: 'capability.yavayago.detail',
    state: 'REAL',
    group: 'district',
  },
  {
    // Driver position from the phone's browser, shown to that one customer,
    // on maps whose tiles are proxied through Yavaya (see /api/map).
    // REAL because the whole path is built and proved end to end in a real
    // browser (tests/e2e/live-tracking.cjs): phone → server → only that
    // customer's map. What has not happened yet is real use, and the
    // evidence note says so rather than letting "REAL" imply it.
    key: 'live_tracking',
    nameKey: 'capability.live_tracking.name',
    detailKey: 'capability.live_tracking.detail',
    state: 'REAL',
    group: 'district',
    evidenceKey: 'capability.live_tracking.evidence',
  },
  {
    // /yavayago/mapa: approved stores and counts for anyone, nothing about a
    // person; works with nothing happening. Its data are the real tables.
    key: 'live_map',
    nameKey: 'capability.live_map.name',
    detailKey: 'capability.live_map.detail',
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'live_map_demo',
    nameKey: 'capability.live_map_demo.name',
    detailKey: 'capability.live_map_demo.detail',
    state: 'DEMO',
    group: 'district',
    blockedBy:
      'A demonstration on purpose, and it stays one: a fixed, made-up delivery drawn in the browser (src/config/go-demo.ts), labelled "DEMOSTRACIÓN — DATOS SIMULADOS" for as long as it shows. It is never sent to or stored by the server and never counts as activity. Real tracking is the separate live_tracking row.',
  },
  {
    // Rides, parcels, errands and personal help with fares the customer
    // proposes and drivers accept or counter; cash to the driver.
    key: 'yavayago_trips',
    nameKey: 'capability.yavayago_trips.name',
    detailKey: 'capability.yavayago_trips.detail',
    state: 'REAL',
    group: 'district',
  },
  {
    key: 'yavayago_store_plan',
    nameKey: 'capability.yavayago_store_plan.name',
    detailKey: 'capability.yavayago_store_plan.detail',
    state: 'REQUIRES_CONFIGURATION',
    group: 'district',
    blockedBy: 'Stores see their founding year and their free orders this month, but charging the Plan Negocio is not built: it needs recurring collection (card or transfer) per country. Until then nothing is charged and nothing is blocked; stores are to be told before it starts.',
  },
  {
    key: 'yavayago_card_payments',
    nameKey: 'capability.yavayago_card_payments.name',
    detailKey: 'capability.yavayago_card_payments.detail',
    state: 'REQUIRES_CONFIGURATION',
    group: 'district',
    blockedBy: 'Orders and trips are paid in cash to the driver, including gift orders sent from abroad (the person receiving pays). Paying by card would make Yavaya collect money for stores and drivers and pay it out (a marketplace payout account and a regulatory decision per country). Not built; see CONFIGURATION.md.',
  },

  // --- Integrations ---------------------------------------------------------
  // These read their real state from the environment at request time; see
  // `integrationCapabilities()` in src/server/domains/platform/capability.ts.
] as const;

export function capabilitiesByGroup(group: Capability['group']): Capability[] {
  return CAPABILITIES.filter((capability) => capability.group === group);
}

/** i18n key for a state label, so the badge is never a hard-coded word. */
export function stateLabelKey(state: CapabilityState): string {
  return `capability.state.${state}`;
}
