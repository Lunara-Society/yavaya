import { z } from 'zod';

/**
 * Server environment.
 *
 * Nothing in this module may be imported from a client component. Every value
 * here is treated as a secret unless it is explicitly re-exported through
 * `publicEnv`.
 *
 * Integrations that are not configured resolve to `null` rather than to a
 * placeholder. Calling code must branch on `null` and surface an honest
 * "not configured" state — never a fake success. See docs/CONFIGURATION.md.
 */
/**
 * The subset needed to open a database connection, and nothing else.
 *
 * This exists so the release scripts — migrate, seed, and the scheduled jobs —
 * can run without the web application's secrets. It is not a stylistic split:
 * cPanel cron runs in a bare shell that does *not* inherit the environment set
 * on the Node application, so demanding `SESSION_SECRET` here would force an
 * operator to paste the session secret and the signal pepper into a crontab
 * line in plaintext, readable by anything that can read the crontab. Narrowing
 * what the scripts require removes the reason to do that.
 */
const databaseSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().max(100).default(10),
  DATABASE_TRANSACTION_POOLER: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

/**
 * What an operational command needs: a database, and the bootstrap
 * administrator the seed grants the `admin` role to.
 */
const operationalSchema = databaseSchema.extend({
  PRIMARY_ADMIN_EMAIL: z.string().email().default('yavayago@gmail.com'),
});

const serverSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  /**
   * Connections per process. On a serverless platform each concurrent
   * invocation is its own process, so this multiplies — keep it at 1–3 there
   * and route through a connection pooler.
   */
  DATABASE_POOL_MAX: z.coerce.number().int().positive().max(100).default(10),
  /**
   * Forces transaction-pooler handling on or off. Normally detected from the
   * URL; set this only when a pooler is reached on a non-standard port.
   * Getting it wrong surfaces as "prepared statement does not exist" under
   * load, so it is explicit rather than guessed.
   */
  DATABASE_TRANSACTION_POOLER: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),

  /**
   * 32+ byte random string. Signs values the browser carries but must not
   * alter (the Google round trip, two-step setup, appeal links, digest
   * unsubscribe links). Sessions themselves do not depend on it.
   */
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  /**
   * During a rotation, the secret SESSION_SECRET replaced: what it signed
   * (an appeal link still inside its window, an unsubscribe link in an old
   * email) keeps working. Remove it once those have run out.
   */
  SESSION_SECRET_PREVIOUS: z.string().min(32).optional(),
  /** Used to keyed-hash IP addresses and device fingerprints before storage. */
  SIGNAL_PEPPER: z.string().min(32, 'SIGNAL_PEPPER must be at least 32 characters'),
  /**
   * Encrypts every message in Espacio Violeta at rest. Without it the space
   * stays closed: it never stores those conversations in plain text.
   * Rotate it with SAFE_SPACE_KEY_PREVIOUS (CONFIGURATION.md § Rotating
   * keys); replaced without that, existing messages become unreadable.
   */
  // Checked where it is used, not here: a bad value must close the space,
  // never stop the whole site from starting.
  SAFE_SPACE_KEY: z.string().optional(),
  // Seals authenticator secrets at rest. Like SAFE_SPACE_KEY: without it,
  // two-step sign-in is simply not offered.
  TWO_STEP_KEY: z.string().optional(),
  // Seals what members give Roxi to keep: connector secrets (an MCP token, an
  // API key, a Google refresh token) and their goals, reminders and saved
  // moments. Without it those features are unavailable, never stored in clear.
  ROXI_KEY: z.string().optional(),
  ROXI_KEY_PREVIOUS: z.string().optional(),
  /*
   * The WhatsApp team inbox (CONFIGURATION.md, "WhatsApp"). Receiving needs
   * the first three: the secret part of the webhook address, the token Meta's
   * handshake repeats, and the key names and messages are sealed with.
   * Answering from the inbox also needs a Cloud API token and the number's id;
   * without them the team answers from the WhatsApp Business app.
   */
  WHATSAPP_WEBHOOK_KEY: z.string().optional(),
  WHATSAPP_VERIFY_TOKEN: z.string().optional(),
  WHATSAPP_KEY: z.string().optional(),
  WHATSAPP_KEY_PREVIOUS: z.string().optional(),
  /** Optional: the Meta app secret; with it every delivery's signature is checked. */
  WHATSAPP_APP_SECRET: z.string().optional(),
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().regex(/^\d+$/).optional(),
  /**
   * Where replies are sent. Meta's Graph API by default; through Dualhook it is
   * Dualhook's Runtime API, which takes the same requests with a dh_live_ key
   * as WHATSAPP_ACCESS_TOKEN. Only these two hosts are accepted, so a typo can
   * never send the team's messages (and the key) somewhere else.
   */
  WHATSAPP_API_BASE: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().regex(/^https:\/\/(graph\.facebook\.com|api\.dualhook\.com)\/v\d+\.\d+$/).optional(),
  ),
  /**
   * "on": Roxi answers on WhatsApp until someone turns her off in the inbox
   * (the owner asked for this on 11 November 2026). Unset or "off": she waits
   * for the inbox button. The button, once used, always wins.
   */
  WHATSAPP_ROXI_DEFAULT: z.enum(['on', 'off']).optional(),
  /**
   * The owner's own WhatsApp numbers (digits only, comma-separated). A message
   * from one of them is the owner: Roxi takes their requests, and may send a
   * voice note on their behalf (server/domains/whatsapp/owner.ts). Kept here,
   * not in the code, because a phone number is personal.
   */
  WHATSAPP_OWNER_WA_IDS: z.preprocess((value) => (value === '' ? undefined : value), z.string().regex(/^\d{8,15}(,\d{8,15})*$/).optional()),
  /** The text-only ElevenLabs agent that answers on WhatsApp (separate from the site's Roxi). */
  WHATSAPP_ROXI_AGENT_ID: z.preprocess((value) => (value === '' ? undefined : value), z.string().regex(/^agent_[a-z0-9]+$/).optional()),
  // "enabled" once the Google Cloud project behind GOOGLE_CLIENT_ID has the
  // Gmail and Calendar APIs on, their scopes on the consent screen, and
  // /api/roxi/connectors/google/callback as a redirect address.
  ROXI_GOOGLE_CONNECTOR: z.preprocess((value) => (value === '' ? undefined : value), z.enum(['enabled']).optional()),
  // The keys being rotated away from. While set, what they sealed still opens,
  // and the release step reseals it under the current key (security/reseal.ts).
  // See CONFIGURATION.md § Rotating keys.
  SAFE_SPACE_KEY_PREVIOUS: z.string().optional(),
  TWO_STEP_KEY_PREVIOUS: z.string().optional(),

  APP_URL: z.string().url().default('http://localhost:3000'),
  APP_ENV: z.enum(['local', 'staging', 'production']).default('local'),

  /**
   * Proxies in front of the application. One for a single platform edge; two
   * for Cloudflare in front of that edge. Too low and a client can spoof its
   * own address past rate limiting; too high and every visitor collapses into
   * one shared bucket. See docs/CONFIGURATION.md.
   */
  TRUSTED_PROXY_COUNT: z.coerce.number().int().min(0).max(10).default(1),

  /**
   * `cf-connecting-ip` when Cloudflare proxies the traffic — it is written by
   * Cloudflare on every request, so it does not depend on the hop count being
   * right.
   */
  CLIENT_IP_HEADER: z.enum(['forwarded', 'cf-connecting-ip']).default('forwarded'),

  /** Bootstrap administrator. The role is granted server-side at migration/seed time. */
  PRIMARY_ADMIN_EMAIL: z.string().email().default('yavayago@gmail.com'),

  /**
   * Private preview gate. When set, every route except the health check
   * requires this key (via `?key=` once, then a cookie). Unset means the site
   * is open.
   *
   * It is a curtain, not a security boundary — it keeps the unfinished product
   * away from the public and from search engines while email delivery is
   * unconfigured and a stranger who registered would be stranded. Member data
   * is protected by the session and permission system underneath, exactly as
   * it will be in production.
   *
   * Read directly from `process.env` in middleware, which runs in the edge
   * runtime and cannot import this module.
   */
  // An empty value means "off", the same as unset: a hosting dashboard that
  // cannot delete a variable can still blank it without breaking every page.
  PREVIEW_ACCESS_KEY: z.preprocess((value) => (value === '' ? undefined : value), z.string().min(16).optional()),

  /**
   * "Continuar con Google". Both come from one OAuth client (type: web
   * application) in Google Cloud, with https://<APP_URL host>/auth/google/callback
   * as its redirect URI. Unset, the button is not shown anywhere.
   */
  GOOGLE_CLIENT_ID: z.preprocess((value) => (value === '' ? undefined : value), z.string().min(10).optional()),
  GOOGLE_CLIENT_SECRET: z.preprocess((value) => (value === '' ? undefined : value), z.string().min(10).optional()),

  /**
   * Opens /api/ops/guide-upload, the operator channel that puts the guide videos
   * into the media bucket. Set it for an upload, then blank it: unset or empty,
   * the route answers 404 as if it did not exist.
   */
  GUIDE_UPLOAD_TOKEN: z.preprocess((value) => (value === '' ? undefined : value), z.string().min(32).optional()),

  /**
   * Roxi, the assistant: the ElevenLabs agent members talk to. Not a secret —
   * the browser needs it to connect — but without it Roxi is not offered.
   */
  ROXI_AGENT_ID: z.preprocess((value) => (value === '' ? undefined : value), z.string().regex(/^agent_[a-z0-9]+$/).optional()),
  /**
   * Optional. With it the agent can require a signed link per conversation,
   * minted here for a signed-in member, instead of accepting any visitor of an
   * allowed origin. See CONFIGURATION.md, "Roxi".
   */
  ELEVENLABS_API_KEY: z.preprocess((value) => (value === '' ? undefined : value), z.string().min(20).optional()),

  /**
   * Yavaya Studio's paid engine (docs/FILM-STUDIO.md). The key is one string,
   * `KEY_ID:KEY_SECRET`, as open.higgsfield.ai shows it once. Optional: the
   * founder can give it on /admin/estudio instead, where it is kept sealed.
   * Checked where it is used: a bad value closes the studio, not the site.
   */
  HIGGSFIELD_API_KEY: z.string().optional(),

  /**
   * Optional. Another address for Roxi's brain (docs/roxi/BRAIN.md), that
   * speaks the common language of chat models: a machine of our own, or the
   * stand-in of a test. Without it, the provider's own address.
   */
  ROXI_MIND_URL: z.string().url().optional(),

  /**
   * Optional. Where server errors are reported (Sentry). Read directly by
   * src/server/observability/sentry.ts, which must work even when this schema
   * fails; listed here so it is documented with everything else. A value that
   * is not a DSN is ignored rather than fatal.
   */
  SENTRY_DSN: z.string().optional(),
  /** Optional. Overrides the environment name on reports (default: Railway's environment name). */
  SENTRY_ENVIRONMENT: z.string().optional(),

  // ---------------------------------------------------------------------------
  // Unconfigured integrations. Absent => the capability reports itself disabled.
  // ---------------------------------------------------------------------------
  EMAIL_PROVIDER: z.enum(['console', 'smtp', 'resend', 'unconfigured']).default('unconfigured'),
  SMTP_URL: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  RESEND_API_URL: z.string().url().default('https://api.resend.com'),

  /**
   * Phone verification. `twilio_verify` sends and checks the code through
   * Twilio Verify, which handles sender IDs and carrier rules per country;
   * `console` writes the code to the server log and sends nothing.
   */
  SMS_PROVIDER: z.enum(['twilio_verify', 'console', 'unconfigured']).default('unconfigured'),
  TWILIO_ACCOUNT_SID: z.string().min(1).optional(),
  TWILIO_AUTH_TOKEN: z.string().min(1).optional(),
  TWILIO_VERIFY_SERVICE_SID: z.string().min(1).optional(),
  /** Overridable only so the integration test can answer as Twilio does. */
  TWILIO_VERIFY_API_URL: z.string().url().default('https://verify.twilio.com'),


  /**
   * Stripe restricted key (rk_live_… / rk_test_…). Needs only: Checkout
   * Sessions write, PaymentIntents read, Refunds write. Test keys are test mode.
   */
  STRIPE_SECRET_KEY: z.string().regex(/^(rk|sk)_(live|test)_[A-Za-z0-9]+$/).optional(),

  /** Identity document verification (KYC) vendor. Unset => manual review only. */
  KYC_PROVIDER: z.enum(['manual', 'unconfigured']).default('unconfigured'),

  /**
   * Object storage for user media. Unset => uploads are rejected.
   *
   * `s3` is any S3-compatible store (a Railway bucket in production). There
   * is deliberately no local-disk option: container disks are wiped on every
   * deploy, so photos stored there would vanish while their listings stayed.
   */
  MEDIA_STORAGE_PROVIDER: z.enum(['s3', 'unconfigured']).default('unconfigured'),
  MEDIA_S3_ENDPOINT: z.string().url().optional(),
  MEDIA_S3_BUCKET: z.string().min(1).optional(),
  MEDIA_S3_REGION: z.string().min(1).default('auto'),
  MEDIA_S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  MEDIA_S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  /** Railway buckets use virtual-hosted URLs; a local MinIO needs path style. */
  MEDIA_S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .default(false),

  /** IP → coarse location. Unset => geolocation falls back to manual selection. */
  GEOIP_PROVIDER: z.enum(['none', 'unconfigured']).default('unconfigured'),

  /**
   * Mobile app remote configuration (GET /api/mobile/v1/config). A JSON object
   * of boolean feature flags the app knows; unknown keys are ignored by the app.
   * Unset => the app keeps its built-in defaults. Changing it is the rollback
   * lever for a native feature without shipping a new binary.
   */
  MOBILE_FLAGS: z.preprocess((value) => (value === '' ? undefined : value), z.string().max(4000).optional()),
  /** Oldest app build number still supported; older builds are asked to update. */
  MOBILE_MIN_BUILD: z.coerce.number().int().min(0).default(0),
  /** A short notice shown in the app (for example during an incident). */
  MOBILE_MESSAGE: z.preprocess((value) => (value === '' ? undefined : value), z.string().max(280).optional()),
});

export type ServerEnv = z.infer<typeof serverSchema>;
export type DatabaseEnv = z.infer<typeof databaseSchema>;
export type OperationalEnv = z.infer<typeof operationalSchema>;

let cached: ServerEnv | null = null;
let cachedDatabase: DatabaseEnv | null = null;
let cachedOperational: OperationalEnv | null = null;

function describe(error: z.ZodError): string {
  return error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');
}

/**
 * Database connection settings only.
 *
 * The web application reaches the same values through `serverEnv()`, which
 * validates everything; this narrower door is what lets a cron job connect
 * without being handed secrets it will never use.
 */
export function databaseEnv(): DatabaseEnv {
  if (cachedDatabase) return cachedDatabase;
  const parsed = databaseSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid database environment:\n${describe(parsed.error)}\n\nSee .env.example.`);
  }
  cachedDatabase = parsed.data;
  return cachedDatabase;
}

/** Database settings plus the bootstrap administrator. Used by the seed. */
export function operationalEnv(): OperationalEnv {
  if (cachedOperational) return cachedOperational;
  const parsed = operationalSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      `Invalid operational environment:\n${describe(parsed.error)}\n\nSee .env.example.`,
    );
  }
  cachedOperational = parsed.data;
  return cachedOperational;
}

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid server environment:\n${describe(parsed.error)}\n\nSee .env.example.`);
  }
  cached = parsed.data;
  return cached;
}

/** Test helper: forces the next env accessor to re-read `process.env`. */
export function resetServerEnvCache(): void {
  cached = null;
  cachedDatabase = null;
  cachedOperational = null;
}

/**
 * The only environment-derived values that may cross to the browser.
 * Never add a secret here.
 */
export const publicEnv = {
  appName: 'Yavaya',
  defaultLocale: 'es' as const,
  supportedLocales: ['es', 'en'] as const,
};
