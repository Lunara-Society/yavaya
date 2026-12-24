# Security model

Security here is a subsystem, not a checklist applied at the end. The structure
of the code is the control: where a rule can be enforced by a type, a constraint
or a trigger, it is — because those survive a future contributor who has not
read this document.

## Authentication

Passwords are scrypt-derived (N=32768, r=8, p=1, 64-byte key) with a per-user
random salt. Parameters are stored in the hash string and upgraded transparently
at next login when they are raised. Verification is constant-time; malformed
stored hashes return `false` rather than throwing, so a corrupted row cannot be
distinguished from a wrong password.

Login does not reveal which addresses are registered. An unknown address runs a
dummy verification so the timing matches, and both failure modes return the same
result.

Session tokens are 32 random bytes. The database stores only the SHA-256, so a
database leak cannot be replayed as a login. Three independent expiries apply —
idle timeout, absolute lifetime, and explicit revocation. The idle timeout is two
hours without activity (the owner's decision, October 2026), measured from the
session's last use, which every visit moves forward (written at most every five
minutes); the absolute lifetime is 30 days. A banned or suspended account's
sessions stop working immediately, without waiting for a revocation sweep.

**Staying signed in** (since 31 October 2026). A box at sign-in, never ticked
for the person, makes that one session's idle window 14 days
(`sessions.remember`). It changes nothing else — absolute lifetime,
revocation, suspension — and it is listed as such under "where you're signed
in". Its answer travels in a short-lived cookie the box writes
(`yav_remember`, 15 minutes), read once when the session opens; forged, it
can only lengthen a session the person is opening themselves. On a
remembered device, turning on two-step needs a sign-in from the last hour,
the one change a stranger holding the phone could use to lock the owner out.

The cookie is `httpOnly` (an XSS bug cannot read it), `sameSite=lax` (a
cross-site form post cannot carry it), and `secure` everywhere except local
HTTP. It lives until the absolute expiry: the browser cannot see activity, so a
cookie that expired by itself after four hours would sign out someone still using
the site. The server is what enforces the idle window.

**Coming back after signing in** (since 25 October 2026). A page or form that
needs a session sends a visitor without one to `/login?next=<the page>`, and
signing in, registering, confirming the address, the two-step code and Google
all finish there. `next` arrives in an address anyone can write, so it is
checked again wherever it is used (`server/auth/return-path.ts`): only a path
on this site passes — `//host`, `/\host` and anything with a scheme become the
home page — and never the sign-in pages themselves. A sign-in page that
forwarded to another host would be a phishing kit with Yavaya's name on it.

### Continuar con Google

OpenID Connect authorization-code flow with PKCE, a `state` value and a nonce,
all held in a sealed (HMAC), `httpOnly`, ten-minute cookie scoped to
`/auth/google`. The ID token comes straight from Google's token endpoint over
TLS in exchange for the client secret, so its signature is trusted to that
channel (OpenID Connect Core §3.1.3.7); its claims are still checked: issuer,
audience, expiry, nonce, and `email_verified`.

Google is trusted for one fact only: that the person controls the address.

- A Google account already linked signs in to its account.
- Not linked, and an account uses the address: they are joined. If that account
  had confirmed its address, nothing else changes and its password keeps
  working. If it had not, whoever set its password never proved they own the
  address: the password is replaced with a random one nobody knows, the
  account's other sessions end, and the address is marked confirmed. The person
  Google vouches for keeps the account. (Otherwise someone could register with
  a stranger's address and share the account with its real owner.)
- No account: a new member still has to accept the terms on a page of our own
  before anything is created. The address Google confirmed travels to that page
  in a sealed cookie, never a form field, so it cannot be swapped. The
  registration is the same as a password one — risk checks, YAY ID, the 72-hour
  watch, invitations — with the address already confirmed.

**The sign-in prompt** ("Continuar como Ana", offered when a signed-out visitor
arrives) is Google's own script, the one third party the browser talks to:
the Content-Security-Policy allows `accounts.google.com/gsi` for its script
(via `strict-dynamic`), stylesheet, frame and requests, and nothing else of
Google's. Its ID token reaches us through the page, not from Google's token
endpoint, so its RS256 signature is verified against Google's published keys
before any claim is read; the nonce comes from a sealed cookie we set, and the
endpoint accepts posts only from our own origin. Returning members with one
Google account go straight in (auto-select), except right after signing out,
when the prompt waits to be tapped.

The browser remembers which Google account last signed in (Google's opaque id,
never displayed, in an `httpOnly` cookie), so after a sign-out "Continuar con
Google" goes straight back in. "Usar otra cuenta de Google" forgets it.

Registration signs the new account in immediately. The session grants nothing
by itself — the account is `pending_verification` — but it is what lets the
verification page know whose code is being entered. The alternative, asking for
the address again, would let anyone request a code for a stranger's account.

### Two-step sign-in

Members can turn on a second step: after the password or Google, the six
digits from an authenticator app (TOTP, RFC 6238, SHA-1, 30-second windows,
one window of drift either side). Nothing is sent, so it costs nothing and
cannot be intercepted in transit.

- The secret is sealed at rest with AES-256-GCM under `TWO_STEP_KEY`
  (`sealed-text.ts`, its own purpose string). A database copy alone cannot
  mint codes. Without the key the feature is not offered; members who already
  have it are still asked for a code — a missing key locks the door, it never
  takes the second lock off — and their backup codes still work.
- The key can be rotated without locking anyone out: the old value goes in
  `TWO_STEP_KEY_PREVIOUS`, secrets still open with it, and the release step
  reseals them under the new key (`security/reseal.ts`). Espacio Violeta's
  `SAFE_SPACE_KEY` works the same way. See CONFIGURATION.md § Rotating keys.
- A code is accepted once: the window of the last accepted code is stored and
  a code must be from a later one, checked and written in one statement.
- Ten backup codes (50 random bits each) are shown once; only SHA-256 hashes
  are kept. Using one is audited and the member is told how many remain.
- Six attempts per account per 15 minutes, counted inside the transaction and
  never rolled back by a wrong code.
- Between the first factor and the code there is no session, only a sealed
  five-minute cookie naming the account. Both the password path and Google
  (button and prompt) go through `beginSignIn`, so neither can skip it.
- Turning it off or making new backup codes requires a code first. The owner
  of the account is emailed when it is turned on or off.
- A member who lost both phone and backup codes is helped by an operator, who
  turns two-step off after checking who they are outside Yavaya; the action
  requires a reason and is audited (see the member tool in operations).

### Account sanctions

Operators act on accounts from `/admin/members`: suspend (`users.suspend`),
ban (`users.ban`), reinstate (`users.restore`), sign out everywhere, and turn
off two-step for a member who lost their phone (`users.verify_identity`).
Suspended and banned accounts lose every session at once — `validateSession`
refuses them on the next request — and cannot sign in. A staff member can be
sanctioned only by an admin; nobody can act on themselves. A note is required
and kept in the enforcement record; the audit event is written in the same
transaction.

Suspensions are timed (`SANCTION_RULES.suspensionDays`) or last until review;
the scheduler lifts expired ones under a row lock, so an admin's reinstatement
or a ban in the same moment is not overwritten. Members are emailed the
reason category, never the internal note. The appeal link is signed
(`seal('sanction-appeal', …)`: HMAC-SHA256 under `SESSION_SECRET`, 14 days)
and names one enforcement record and its member, so it cannot be pointed at
another account (rotating `SESSION_SECRET` voids open appeal links); one
appeal per record is a unique index, and submissions are rate-limited per
network. The appeal page sends no referrer, is never indexed, and does not
load Google's script. A correct password on a sanctioned account says so —
safe because only the password's holder can reach that answer.

### Forgotten and changed passwords

`/login/olvide` emails a single-use link valid for 30 minutes
(`VERIFICATION_RULES.passwordResetTtlMinutes`). The page says the same thing
whether or not the address has an account; requests are capped per network
and per address. Only the token's hash is stored, a new request voids the
old link, and the link is spent in the statement that checks it. Setting the
new password signs out every device and emails a notice. A reset does **not**
get past two-step sign-in: proving the mailbox is not proving the phone.

Signed-in members change their password from Settings with the current one;
other devices are signed out, this one stays. Guesses at the current
password are capped per account (`RATE_LIMITS.passwordChange`, 6 per 15
minutes), so a stolen session cannot be used to test passwords. Settings also lists where the
account is signed in, with "sign out on other devices".

## Email verification

Codes are six digits, stored only as a SHA-256, and expire. Each challenge
carries its own attempt counter, so guessing is bounded per code rather than
per account.

Issuing a new code **expires every pending one**. Without that, each resend
would add another simultaneously-valid code, and a member who pressed the
button five times would leave five live codes in the database.

A resend reads the address from the account row and never from the request. A
resend endpoint that accepted an address would be a way to mail a valid code to
an inbox of the caller's choosing.

Three independent limits apply, and none of them was invented at the call site:
the `resend_code` bucket bounds abuse per account, `resendCooldownSeconds`
stops rapid-fire requests, and `maxChallengesPerDay` caps the total. The last
two are measured from the challenge rows rather than a counter, so they survive
a counter purge.

Failure reasons *are* distinguished here — expired, no pending challenge, too
many attempts, wrong code — unlike at login. The caller already holds a session
for the account, so the distinction reveals nothing they could not learn by
waiting, and it saves them retyping a code that can never work.

## Authorization

Every privileged operation calls `requirePermission` on the server. There is no
client-side authority anywhere: a hidden button is a usability affordance, never
a boundary.

Authority is never derived from an email address in application code. The
primary administrator is granted the `admin` role by a server-side bootstrap
that only promotes an account which already registered normally. There is a test
proving that registering with the administrator's address confers nothing.

A suspended or banned account is refused regardless of its roles — an
administrator who is themselves suspended has no authority.

Roles follow least privilege: `moderator`, `district_reviewer` and `support`
exist so routine operations do not require the full-authority account.

## Input and data handling

Validation is server-side, with Zod schemas shared between the action layer and
the domain service. Whatever the browser checked is irrelevant.

All queries go through Drizzle's parameterised builder. Where raw SQL is used,
values are still bound parameters — there is no string concatenation of user
input anywhere in the codebase.

Personal signals are never stored raw. Email, phone, device fingerprint and
network prefix are HMAC-SHA256 under `SIGNAL_PEPPER`. They can be compared for
equality; they cannot be read back or brute-forced without the pepper.

IP addresses are reduced to a /24 or /48 prefix hash for matching, and a
full-address hash for rate limiting only. No raw address is persisted anywhere.

Which address counts as the client depends on the proxy topology, and both ways
of misconfiguring it fail silently: too few trusted hops lets a client spoof its
own address past rate limiting, too many collapses every visitor into one shared
bucket. `TRUSTED_PROXY_COUNT` and `CLIENT_IP_HEADER` make it explicit, and the
Cloudflare-in-front-of-a-platform-edge chain is covered by tests rather than
left to inspection. Neither setting protects an origin that remains reachable
without passing through the proxy.

### Photos from a link

The photo fields (Mercadito, lost and found animals, adoption listings, a
YavayaGo store and its menu) accept a pasted link as well as a file. The
server downloads it (`POST /api/media/link`), because the page may not: the
Content-Security-Policy allows no other origin. That makes it a request any
member can aim, so it is fenced as one (`security/outbound.ts`,
`domains/media/link.ts`):

- **Only public addresses.** Every address a name resolves to must be public
  unicast — no loopback, private ranges, carrier NAT, link-local (where cloud
  metadata lives), Railway's private IPv6 network, multicast, reserved or
  documentation ranges, and no IPv4 hidden inside IPv6 (mapped, NAT64, 6to4,
  Teredo). The check runs inside the connection's own DNS lookup, so a name
  that resolves differently on the second ask gains nothing; a literal IP is
  checked before connecting, after the URL parser has normalised forms like
  `0x7f.1` or `2130706433`.
- **Only http and https, on their own ports,** with no credentials in the link.
- **At most `MEDIA_RULES.linkMaxRedirects` redirects,** each checked like the
  first link, on a fresh connection, all within `linkTimeoutSeconds`.
- **At most `maxUploadBytes`,** refused on the declared size or cut off while
  streaming.
- **Images only:** the first bytes must be JPEG, PNG or WebP and the decoder
  must read it within the pixel limit. The bytes go back with `nosniff`, a
  sandboxing CSP and `no-store`, and the member's form then uploads them
  through the ordinary pipeline, which re-encodes everything.
- **Signed-in, active members only,** same-origin only, and
  `RATE_LIMITS.imageLink` per member. Which rule refused a link is not said.
  The link is neither stored nor logged.

Driver photos and documents do not take links: those must be the driver's own.

### Identity Studio

"Personalizar mi perfil" (`/account/profile`) lets a member change how their
public profile looks and who sees each part of it. Everything it accepts is
checked on the server (`domains/identity/studio.ts`):

- **A draft is its owner's alone.** Editing changes a draft only the owner
  reads. Publishing is a separate action, needs an active (email-verified)
  account, and is audited (`identity.profile_published`) in the same
  transaction. Each save names the version it started from, and a save based
  on an older one is refused instead of overwriting another window's work.
- **No CSS, no HTML, no colour values.** `parseIdentity` is a strict schema:
  unknown fields are refused, and every visual choice is an id from a fixed
  vocabulary (surfaces, accents, borders, typography…). Every colour that
  vocabulary can produce is tested for WCAG AA contrast against every surface
  it can sit on (`tests/unit/identity-studio.test.ts`). Designs are ids from
  the library, accepted only for the slot they were drawn for. A whole
  profile is capped at `PROFILE_STUDIO_RULES.maxConfigBytes`.
- **Words are cleaned:** control characters and direction-reversing marks
  (which can disguise text) are removed, spaces tidied, and lengths capped.
  React escapes everything rendered.
- **Links** are whole `https` addresses to a named host: no IP literal, no
  `localhost`, no credentials, no other scheme. They open with
  `rel="nofollow ugc noopener noreferrer"`.
- **Own photos** (profile photo, cover, background) go through the ordinary
  image pipeline: type decided by the first bytes, decoded under the pixel
  ceiling, re-encoded, no metadata kept. Uploads are same-origin, signed-in
  and rate-limited (`RATE_LIMITS.identityUpload`), with at most
  `PROFILE_STUDIO_RULES.maxOwnPhotos` per member. A member can only use their
  own active photos, uploaded for that slot. `/api/identity/media/<id>`
  serves a photo to its owner, and to anyone else only once a published
  profile uses it, under the owner's choice for it (everyone, or signed-in
  members): a photo used only in a draft reaches nobody else. Only a photo
  for everyone may be kept by shared caches, and only for five minutes, so a
  switch to members-only takes effect quickly. Unused photos are removed when
  the profile is published, after a grace period so another window's fresh
  upload survives.
- **Who sees each section is decided on the server,** before its data is read:
  a members-only section is never fetched for a visitor. Presentation modes
  reorder and fold sections; they never change who sees them (tested).
- **Reports.** Any signed-in member can report a profile; reports collect
  into the shared moderation tickets (`domains/identity/profile-reports.ts`).
  A moderator either closes the ticket or resets the profile to Yavaya's
  design, which clears its words and takes down its photos, leaves the
  account, listings and reputation alone, requires a note (kept in the audit
  chain, never shown to the member), and notifies the member. Nobody decides
  a report about themselves, and the reported member never learns who
  reported them.

## Abuse resistance

Rate limits are server-side counters keyed by an opaque subject, so a client
cannot reset them and limits hold across instances. Buckets exist for login,
registration, code verification, resends, reporting, and publishing — with a
stricter publishing limit inside the 72-hour monitoring window.

The duplicate-account risk score is layered and explainable. Every contributing
factor is stored with its weight so a decision can be shown to a moderator and
contested by the user. Deliberately:

- no single signal reaches the blocking threshold (asserted by test);
- a match on a known shared network is downgraded to near-noise;
- reaching the blocking band restricts an action and opens a review case — it
  never bans.

The user is never told which signal tripped. `errors.riskBlocked` is marked
non-exposable, because telling an abuser what to change is telling them how to
succeed.

## Auditability

Account creation, verification, token movements, moderation decisions,
enforcement, role changes, setting changes and payment state changes all write
an audit record inside the same transaction as the action. An action cannot
commit without its trail.

The log is append-only (trigger) and hash-chained (content). `verifyAuditChain`
recomputes from the beginning and reports the first inconsistency. A test
disables the trigger, alters a record, and confirms the chain still catches it.

Audit records must never contain a password, a token, a document, or a raw IP
or user agent. The columns are named `ipHash` and `userAgentHash` so there is
nowhere to put a raw value even by accident.

## Privacy

The Trust Shield type is the privacy boundary. It carries a YAY ID, a display
name, verification booleans, account age, score, transaction count and a status
key — and nothing else. Reports, addresses, documents, phone numbers, email
addresses, moderation notes and risk scores are structurally absent, and a test
asserts the exact field set.

Location precision is a separate explicit choice from GPS permission. Granting
GPS tells Yavaya where someone is; it does not permit Yavaya to tell everyone
else. Published coordinates are snapped to a grid sized by the chosen precision
— snapping rather than adding noise, so repeated reads cannot be averaged back
to the true position. `exact` is never the default.

The public enforcement registry may show a YAY ID, a status, a broad reason
category and a date. Never documents, reports, addresses or personal detail.

### Espacio Violeta

The protected space for women has a stricter model than the rest of Yavaya:

- **Separate identity.** Members appear only under a handle of the space
  ("Luna 27"; professionals draw from a different word list and carry a
  badge). The account link exists for bans only; no page renders it, the
  guardian queue included.
- **Sealed at rest.** Messages, report snapshots and reporter notes are
  AES-256-GCM with a key derived (HKDF) from `SAFE_SPACE_KEY` and bound to
  its purpose (`security/sealed-text.ts`). Without the key the space is
  closed; it never falls back to plain text. This is encryption at rest, not
  end to end — the application holds the key — and the pages say so.
- **Two readers.** A private conversation is readable only by its two
  members; anyone else gets "not found". A guardian (`safe_space.review`,
  role `safe_space_guardian`, granted by name — not every moderator) reads a
  message only when a participant reports it, from a sealed snapshot.
- **Silence.** Nothing in the space creates a notification or an email.
  Joining and writing are deliberately not audited: the audit log is
  staff-readable, and membership itself is sensitive. Guardian decisions are
  audited without handle, member id or content.
- **Forgetting.** Room messages expire after 30 days, private ones after 90,
  decided reports after 90 (`purge-safe-space` in the tick). Leaving deletes
  the member and, by cascade, every message and conversation they were in.
  Reports about a member are the exception: they hold the account, not only
  the handle, so leaving and rejoining under a new name does not discard
  them, and a guardian's ban reaches someone who has already left.
- **Licence first.** A professional whose licence is withdrawn is locked out
  at once, disappears from every listing, loses the badge on old room
  messages, and cannot be written to.
- **Exit.** A quick-exit control on every page replaces the history entry;
  Esc twice does the same. Titles read "Yavaya" only; pages are `noindex`
  and send no referrer.

## Transport and headers

Applied globally in `next.config.ts`: HSTS with preload,
`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy: strict-origin-when-cross-origin`,
`Cross-Origin-Opener-Policy: same-origin`, and a `Permissions-Policy` that
denies camera and payment and allows the microphone and geolocation to this
origin only (the microphone for talking to Roxi; the browser still asks the
member first).

A Content-Security-Policy is set per request in `src/middleware.ts` with a
fresh nonce, so `script-src` carries no `unsafe-inline` and an injected script
will not execute. `style-src` still allows inline styles: React writes inline
`style` attributes for the district accent tokens and there is no nonce
mechanism for those. Style injection is a far smaller hazard than script
injection, and the alternative would be abandoning per-district theming.

`connect-src` names exactly two outside hosts: Google's sign-in prompt and
`api.elevenlabs.io` (HTTPS and WebSocket) for Roxi. Nothing else in the page
can call out.

CSRF is handled by Next.js Server Actions, which validate origin on POST, plus
`sameSite=lax` cookies.

## Managed-Postgres data APIs

Platforms that host Postgres often publish the `public` schema through a REST
layer reachable with a browser-side key. Supabase does this by default: on a
fresh project every table is readable with the anon key unless privileges are
revoked or RLS denies it. For Yavaya that default would expose password hashes,
session token hashes, verification codes, risk assessments and the audit log.

`drizzle/0002_data_api_lockdown.sql` closes it in two independent layers —
privileges revoked from the API roles including for future tables, and RLS
enabled with no policies, which denies every non-owner role. Yavaya connects as
the owner and enforces access in the application, so it is unaffected; a
non-owner role would need policies written first.

This is the single most important thing to preserve when moving to another
managed platform.

## Operator channel for the guide videos

`/api/ops/guide-upload` writes the guide films into the media bucket. It is
the only route that writes there without a member session, so it is shut by
default: unless `GUIDE_UPLOAD_TOKEN` is set it answers 404, and with it set it
requires that token as a bearer credential, compared in constant time. It can
write only the file names listed in `src/config/guide.ts` (never a member's
photo), takes parts of at most 16 MB, and records each finished file in the
audit log. The token is meant to exist for the length of an upload and be
blanked afterwards. `/video/[file]` reads the same short list and nothing
else.

## A member's own AI

`docs/CONNECT.md`. What keeps it safe:

- **It only looks and prepares.** No tool writes. A listing is prepared as a
  link that saves nothing. There is no permission to publish, pay or message,
  so none can be given by mistake or taken by a trick.
- **A key or a pass is not a session.** They open `/mcp` and `/api/v1` and
  nothing else, and those two never read a cookie.
- **Answers to a sign-in go to three places only** (`config/connect.ts`):
  Claude's address, ChatGPT's, and the member's own computer. Anybody can
  introduce themselves as "Claude", so the consent page names who gets the
  answer and not who says to be asking.
- **Kept as hashes.** Codes are good once and for two minutes, passes for an
  hour. A code or a renewal used twice ends the whole connection.
- **What members wrote is information.** The connector says so to the model,
  and nobody's telephone or email is ever in an answer.
- **Ends at once** when the member disconnects it, deletes the key or the
  account, or is suspended. A changed password does not end it: it is ended on
  its own page.

## Roxi

Roxi (`docs/roxi/README.md`) is an AI agent hosted by ElevenLabs that talks to
signed-in members. The design keeps it from becoming a way around anything
above:

- **No authority of its own.** Roxi's tools run in the member's browser and
  call Yavaya's routes with the member's own session; ElevenLabs holds no
  Yavaya credential, and the agent can see only what the member could open.
  `/api/roxi/search` and `/api/roxi/me` are read-only, scoped to the session
  user, `no-store`, and limited per member (120 an hour).
- **Never acts.** Roxi cannot publish, pay, message or change anything. A
  draft opens in the ordinary form, held in memory in the tab, and goes
  through the same server validation, permissions and audit as one typed by
  hand; a listing published from it records `assistedBy: 'roxi'`.
- **Prompt injection.** Listings, notifications and search results reach the
  model as data. The prompt tells Roxi to treat them as content, the agent's
  prompt-injection guardrail is on, and — the real control — no tool can do
  anything the member could not already do. Tests check that Roxi refuses
  to reveal its instructions or grant tokens, and obeys no instruction hidden
  in a listing the member pastes. Both are stopped by the guardrail before
  the model runs; with the guardrail off (on a temporary copy, since deleted)
  the model refused both on its own.
- **Her knowledge is not writable from a conversation.** The knowledge base
  is generated from the site's own code and pinned to a commit; nothing a
  member says reaches it. Conversation analysis records unanswered questions
  without personal details, for a person to read.
- **The welcome voice notes.** For two named people. The server decides who
  hears one from the account (role, plus first name or primary address) on
  every request; `/api/roxi/welcome/audio` answers 404 to anyone else and is
  `private, no-store`; the recordings are outside `public/`; their words are
  kept out of Roxi's knowledge. `POST /api/roxi/welcome` is same-origin and
  changes nothing for anyone but the recipient.
- **Counts without identity.** `/api/roxi/presence` takes one of a fixed list
  of event names from a signed-in member, within the look-up allowance, and
  adds one to a daily total. It stores no user, session or page.
- **What stays in the browser.** Roxi's settings (`localStorage`) and, unless
  the member turns it off, the conversation for that tab (`sessionStorage`,
  gone when the tab closes). The settings sheet says so and erases both.
  Roxi asks for neither the camera nor the microphone on her own: the camera
  opens only from the member's tap on its button, the microphone only when
  they start a voice conversation.
- **Who can open a conversation.** `/api/roxi/start` requires a session,
  same-origin POST, and the member's daily allowance (20). The agent accepts
  only `yavaya.lat` and `www.yavaya.lat` with the origin header required.
  Without `ELEVENLABS_API_KEY` the agent id is public, so someone could still
  script a conversation from a forged origin, at Yavaya's cost, up to the
  agent's own ceilings (25 at once, 1 500 a day). Setting the key and turning
  on the agent's authentication closes that: every conversation then needs a
  link minted for a signed-in member.
- **What leaves Yavaya.** At start: first name, YAY ID, place, whether the
  email is verified, language, the current page and the platform status. Then
  whatever the member says, the photos they send, and the results of their
  own look-ups. Voice is not recorded; transcripts are kept 30 days at
  ElevenLabs. The privacy page (`/privacy#roxi`) names ElevenLabs and the
  model providers.
- **Where it is absent.** Not in Espacio Violeta or on the sign-in, register,
  verification, reset and appeal pages; opening Espacio Violeta ends the
  conversation, and nothing from it is ever sent.

### YavayaGo's public live map

`/yavayago/mapa` and `/api/go/live-map` are public and carry no personal
data: approved stores (public on their own pages) and counts. No position of
a driver, a customer or a drop-off is in them; the driver count is withheld
below a floor of 3. Exact tracking stays behind `/api/go/orders/[id]/tracking`
and `/api/go/trips/[id]/tracking`, which check on the server that the caller
is the order's customer (404 for anyone else, 401 signed out), and behind the
expiring share link of a trip. Hiding a marker in the browser is never the
protection. `tests/e2e/live-tracking.cjs` checks all of this in a real
browser, and that the map's demonstration sends nothing but page views.

### Roxi's connectors and memory

Members can connect Gmail/Calendar, MCP servers and APIs
(`src/server/domains/roxi/connectors/`, `docs/roxi/PLANS.md`).

- **Server-side request forgery.** A member-typed address must be https and
  resolve only to public addresses. The check runs in the socket's DNS look-up
  (`safe-http.ts`), so DNS rebinding cannot swap the address after the check.
  Redirects are not followed. Answers are time- and size-limited.
- **Actions outside Yavaya** run only with a confirmation token bound by HMAC
  to the member, connection, tool and exact arguments (five minutes). The
  server gives it to the browser, and the panel uses it only after the
  member's tap. A prompt-injected Roxi can ask but cannot approve.
- **Untrusted content.** Results from connected tools are marked as data;
  Roxi's instructions forbid following instructions found in them.
- **At rest.** Connector secrets, Google refresh tokens and members' goals,
  reminders and moments are sealed with `ROXI_KEY`. This is encryption at
  rest, not end to end. Reminder notifications never carry the reminder's
  text.
- **What she may remember** (`docs/roxi/MEMORY.md`). Two permissions, both off
  until the member turns them on; the server refuses an unasked save without
  the right one. Each answer is audited with the version of the text, never
  with what was remembered. Secrets, document numbers and violence at home are
  refused by the server whoever asks (`never-keep.ts`).
- **Private things** are left out of every list by default, and leave the
  server only for the sign-in that entered the PIN, for ten minutes. The PIN
  is a scrypt hash, five tries in fifteen minutes. It protects against
  somebody holding the member's unlocked phone, not against the database:
  that is what the sealing is for. Closing loads a new document, so nothing
  stays in the page or behind the Back button.
- **Forget everything** also asks ElevenLabs to delete the conversations it
  still holds (`roxi-upkeep`), and keeps asking until it confirms.
- **Credits** are counted from ElevenLabs' own cost report for conversations
  Yavaya itself opened (signed links). A conversation id reported by a browser
  is counted only if ElevenLabs says it was opened with that member's YAY ID.

## Visit statistics

`POST /api/metrics` takes page views and speed measurements from Yavaya's own
pages (`src/ui/components/site-metrics.tsx`) and adds them to daily counts
(`page_views_daily`, `web_vitals_daily`). It is open to anyone, so:

- **Nothing identifying exists to leak.** No cookie or storage is used. The
  browser sends a route with its ids already replaced by their names
  (`/mercadito/[id]`), a kind of screen, the referring site's host name only
  (never the address, which can carry a search or a token) and its own speed
  readings. The server keeps per-day sums. No IP address, network hash,
  account, user agent or session is stored, and no row describes one visit.
- **Every field is closed.** Paths must match a strict pattern (letters,
  digits, dashes, brackets; at most eight segments), screens and measures
  come from fixed lists the database also enforces, values have plausible
  maxima, and sources are reduced to a known site name or a bare host.
- **Flooding is bounded.** 120 events per network per minute, counted
  against a keyed hash held in memory for a minute and never written; at most
  300 new routes per day per process, the rest folded into `(other)`;
  requests from other sites (`Sec-Fetch-Site`) and scripted browsers are
  ignored. The answer is always an empty 204, so a caller learns nothing.
- **Some places are never counted.** Espacio Violeta, the panels and the API
  are refused by both the page and the server. Browsers sending Do Not Track
  or Global Privacy Control send nothing.
- **Reading is owner-only.** `/admin/visitas` and `siteStats` require
  `roles.manage`. Counts are deleted after `SITE_STATS_RULES.keepDays`.

Someone determined can still inflate counts by hand within the limits. That
distorts a statistic and nothing else: no decision, payment or reputation
reads these tables.

## Error reports

Errors are reported to Sentry from the server only; see CONFIGURATION.md,
"Error reports". The rules for what a report may contain live in
`src/server/observability/scrub.ts` and apply to every report, including the
browser reports `/api/client-errors` forwards. That endpoint is public: it
accepts only same-origin posts, at most 10 per network per minute (counted in
memory, by the network's keyed hash), cuts and scrubs every field, stores
nothing and always answers an empty 204. Its worst case is noise in Sentry,
never data written to Yavaya. The DSN is a send-only key; it is not exposed to
browsers anyway.

## WhatsApp team inbox

`/api/whatsapp/webhook/<key>` is public by necessity, so the key in the path is
compared in constant time and a wrong one answers the same 404 as a missing
route; the Meta signature is also checked when `WHATSAPP_APP_SECRET` is set
(through Dualhook it may not be ours to hold). Bodies are capped at 512 KB and
read strictly: anything malformed is skipped, unknown message types are kept
only as "unsupported". Media are fetched only by the server, through the
connection's own media routes (`downloadMedia`): a member's listing photos and
the voice notes Roxi answers, each refused unless of the expected type and
under its size cap, and only for a media id of plain characters, so a delivery
cannot steer the request elsewhere. A voice note's audio is never stored; its
transcript is sealed like a text. Names and texts are sealed
with `WHATSAPP_KEY` (rotatable; `reseal.ts` covers both tables). Every read and
write of the inbox goes through `requirePermission(…, 'whatsapp.inbox')` in
the service, not only the page. Replies are audited without their content. The
middleware exempts only this path from the preview gate, as it does for the
payment notifications.

Roxi's WhatsApp answers run on the server only, after the delivery has been
acknowledged. The ElevenLabs agent requires signed conversations (only the
server, holding `ELEVENLABS_API_KEY`, can start one). Everything a person
writes, or says in a voice note, reaches her as the user's message, never as instructions, and her own
instructions keep her to Yavaya topics, forbid asking for secrets, and send
anything sensitive to the team. Replies go only to Meta's Graph API or
Dualhook's Runtime API: `WHATSAPP_API_BASE` accepts no other host. An hourly
cap per conversation stops a loop with another automated number.

## Mirador's videos

Members' video files are untrusted input to ffmpeg, a large parser
(`src/server/domains/mirador/process.ts`):

- **Container allow-list before decoding.** ffprobe must name a phone
  container (mov/mp4/3gp/matroska/webm); an HLS or concat playlist, which
  could name network addresses or local files, is refused before ffmpeg
  plays it. `-protocol_whitelist file,pipe` on every ffprobe and ffmpeg run
  backs that up.
- **Bounded runs.** Each run is killed after five minutes; one video at a
  time per server, two threads; the scheduler gives up after three tries.
- **Metadata stripped.** `-map_metadata -1` drops GPS position, device and
  date from what viewers receive; the original is deleted after encoding.
- **Uploads in parts.** Each part's size is checked against what the upload
  declared before it reaches the bucket; no request holds more than one part
  (8 MB). Same-origin required on every write (route handlers have no
  built-in cross-site check), including view counts.
- **Who sees what.** A video not published, removed, or hidden by reports is
  served only to its creator and to moderators (`moderation.queue.read`);
  everything answers 404 while `mirador.open` is off, except to someone who
  may change switches. Links may point only at the creator's own live
  listing, store, provider profile or post, checked on save and on display.
- **Counting honestly.** Views are deduplicated per viewer per day (a daily
  hash for visitors who are not signed in), creators' own actions never
  count, and taps are rate-limited.

- **Photos.** Read by sharp with a pixel cap (50 megapixels), turned
  upright and re-encoded, which drops EXIF — GPS position and phone included
  — before anything is stored; ffmpeg reads only those re-encoded files.
- **Offers.** The pickup spot and time are returned only to a member whose
  request was accepted (`outgoingRequests`); the public feed carries the
  area, never the spot (checked by `tests/e2e/mirador-offers.cjs`). A creator
  sees requesters by name, never their phone; the creator's WhatsApp is shown
  only if they already share it on listings, and only to signed-in members.
  Quantities move under a row lock, so two acceptances cannot promise the
  same nacatamal twice. "Para comedores" is checked on the server against an
  approved Santuario church, not against anything the client sends.
- **Voiceover.** Charged in the transaction that records the job, refunded
  once by a separate idempotency key; a scheduler started without the web
  secrets leaves charged jobs alone rather than burning their tries. The
  script is cleaned of control characters and sent to ElevenLabs as text
  only; what comes back is decoded by ffmpeg like any other upload.

Gap: parts go through the application server rather than straight to the
bucket (signed direct uploads need bucket CORS rules); files are served
through the application rather than a CDN. Food offered between neighbours
is not inspected by anyone: the rules the cook confirms and the notice
viewers see are the protection, and moderation acts on reports.

## Checked helpers and calls for help

Who may ask for food "para comedores", things "para animales", or post a call
for help is decided on the server from three registries a person approved:
Santuario's churches (`sanctuary.review`), Animales' rescuers
(`adoptions.review`) and food banks, soup kitchens and shelters
(`causes.review`, `aid_organisations`). An application alone grants nothing;
changing an organisation's name, description or place sends it back to
review; a suspended one cannot reapply by editing. The organisation's
registration number and WhatsApp are shown to the reviewer only. Calls for
help collect goods and time, never money; where to bring things is shown only
to a neighbour whose offer was accepted.

## Candles

A candle's page (`/sanctuary/vela/<id>`) is public to whoever holds its link
— the person it is for may have no account — and shows a member's words. So
the words are short, links are refused on the server (`candles.ts`), lighting
is members-only and rate-limited (20 a day), the sender is always on record
even when unnamed on the page (audit `sanctuary.candle_lit`), the pages are
`noindex`, and anyone with the link can report what is written: the words are
hidden in the same transaction that opens a high-priority ticket. The preview
image is cached for minutes, not days, so a hidden name leaves it too.

## Known gaps

- **Session tokens are not rotated yet.** The session layer computes when a
  token is due for re-issue, but nothing re-issues it: that needs a point that
  can write the cookie on an ordinary page view (middleware, which runs on the
  edge without the database, or a route handler). A stolen cookie is limited by
  the idle window (four hours, or 14 days for a session the member chose to
  keep) and the 30-day absolute lifetime instead; signing out, "sign out the
  other devices" and suspension end it at once.

Stated plainly rather than left for someone to discover.

- **Espacio Violeta cannot verify that a member is a woman.** Entry is a
  pledge; removal follows a report. Professionals are verified (licence
  reviewed in Servicios). A determined man with a fresh account can enter
  until reported.

- **No device fingerprint is collected.** `requestContext` sets it to `null`
  rather than deriving one from the user agent, which would produce mass false
  matches across identical phone models. Real fingerprinting is client-side
  work.
- **File upload validation is unimplemented** because storage is unconfigured.
  The requirements are in `CONFIGURATION.md`; uploads are rejected until then.
- **Phone verification is deferred** (owner's decision, 20 October 2026): SMS
  costs money per message. Email, Google and two-step sign-in cover sign-in
  security meanwhile; the phone flow is built and waits for `SMS_PROVIDER`.
- **No breached-password screening.** Length is enforced (10 minimum); a
  k-anonymity check against a breach corpus is a configuration point.
- **No automated audit-chain verification schedule.** The function exists; the
  runner does not.
- **No secrets manager integration.** Secrets come from the environment.
- **Schema `USAGE` on `public` is still inherited from the `PUBLIC` role** on
  Supabase. It grants nothing on its own — there are no table privileges and
  RLS denies every non-owner role — but it is why a privilege audit shows
  `has_schema_privilege('anon','public','USAGE')` as true.
- **Roxi's agent id is public until `ELEVENLABS_API_KEY` is set** (see
  "Roxi"): conversations can be opened outside Yavaya, at Yavaya's cost, up
  to the agent's daily ceiling. Transcripts are not redacted automatically
  (that needs an enterprise plan).
- **`style-src` permits inline styles**, as explained above. Tightening it
  would require moving every district accent to a stylesheet-generated class.
