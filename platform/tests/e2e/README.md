# Browser tests

Checks that need a real browser and a running site, kept apart from
`npm test` (which needs only Postgres). They create accounts, so they run
against a **local** database only; the setup script refuses anything else.

Requirements: Playwright with Chromium (`require('playwright')` — not a
dependency of this repository), `psql` on the path, and the site running
locally (`npm run dev`, or `npm run build && npx next start` for speed).

Run the site on the address `APP_URL` names (`http://localhost:3000` in
`.env.example`). A production build writes that origin into the map's style,
on purpose (see `app/api/map`), so a site served on another port draws no map:
the browser refuses the cross-origin style.

## Live tracking — `live-tracking.cjs`

A driver's phone position travels from the driver page through the server to
the customer's live map; a point that comes too soon after the last one is
held and sent, not dropped; nobody else can see it; a lost connection is said
and recovered from; an old position is shown as old; a delivered order stops
tracking; and the map's demonstration sends nothing to the server and changes
no table. Twenty-one checks, about two minutes.

```bash
npx tsx --conditions=react-server tests/e2e/tracking-setup.ts > /tmp/order.json
node tests/e2e/live-tracking.cjs /tmp/order.json
```

`E2E_BASE_URL` points it at another address (default `http://localhost:3000`).
Each run needs a fresh order: run the setup again first. The setup also clears
the local sign-in counters, since each run signs in three accounts and the
sign-in limit would otherwise refuse the third run in a quarter of an hour.

## Talking to Roxi — `roxi-voice.cjs`

A conversation by voice on `/roxi/chat`: what was heard, the ad it writes, what is read out loud, silence, a browser that does
not allow the microphone, and with an account the notebook. The recognition and the voice are stand-ins.

```bash
ACCOUNT=… PASSWORD=… SHOTS=/tmp/shots node tests/e2e/roxi-voice.cjs
```

## Roxi's third round — `roxi-third.cjs`

Free hands on `/roxi/chat`, a suspicious message, the shopping list with the signal cut, sharing from another app, her door for
whoever has no account, and with an account a telephone that rings and a list that is on both telephones and on nobody else's. The
microphone, the voice and the address that the browser gives are stand-ins; the alert is drawn by a real Chromium.

```bash
ACCOUNT=… PASSWORD=… SHOTS=/tmp/shots node tests/e2e/roxi-third.cjs
```

## Roxi's panel — `roxi-panel.cjs`

The conversation panel against a stand-in for the agent: the browser's
WebSocket to ElevenLabs is answered by the script, in the agent's protocol,
so Roxi can be made to answer, stay silent, lose the connection, be stopped
by a guardrail, or prepare a listing — with no real conversation and no cost.
Thirty-one checks, about two minutes (two of them wait out the real 12 s and
30 s timeouts):

- voice with a working microphone: the greeting is said once (the caption),
  the suggestions stay, and the thread is not restarted;
- a blocked microphone: no conversation is opened, one note says how to allow
  it, writing goes on, and "Leer sus respuestas en voz alta" reads answers;
- a slow answer: the seconds show, "Dejar de esperar", and the 30 s limit,
  each with "Enviar otra vez";
- a cut connection said as a cut, a guardrail stop as a refusal;
- a page left while waiting: offered again when the panel comes back;
- a listing prepared in Nandaime: the form's place field reads Nandaime.

```bash
ROXI_AGENT_ID=agent_localtest npm run dev
npx tsx --conditions=react-server tests/e2e/roxi-setup.ts > /tmp/roxi.json
node tests/e2e/roxi-panel.cjs /tmp/roxi.json
```

The listing check needs the publish form, which appears only with media
storage configured: locally, `MEDIA_STORAGE_PROVIDER=s3` and any `MEDIA_S3_*`
values are enough for it to render (nothing is uploaded). `E2E_SHOTS=<dir>`
saves screenshots of the panel and the form.

## Roxi's listing flagship — `roxi-flagship.cjs`

The flagship (docs/roxi/FLAGSHIP.md) from a photo to a published listing,
against the same stand-in agent and a stand-in bucket (`media-stand-in.cjs`,
in memory), so photos are really stored and served. Twenty-four checks,
about a minute: the tool answers with the review card and nothing opens; the
card's title, place and photo; the photo refused signed out and on the
public route; the card waiting on a second device (a phone); a price changed
on the card reaching the form, which shows the draft's photo without
uploading it again; the card pointing to the open form; publishing under the
draft's id; the receipt (free, how many remain, how to edit or withdraw) and
the same facts told to Roxi; the draft gone afterwards; the funnel on Admin →
Visitas.

```bash
node tests/e2e/media-stand-in.cjs 9333 &
ROXI_AGENT_ID=agent_localtest MEDIA_STORAGE_PROVIDER=s3 MEDIA_S3_ENDPOINT=http://127.0.0.1:9333 MEDIA_S3_BUCKET=e2e \
  MEDIA_S3_ACCESS_KEY_ID=e2e MEDIA_S3_SECRET_ACCESS_KEY=e2e MEDIA_S3_FORCE_PATH_STYLE=true npx next start
npx tsx --conditions=react-server tests/e2e/roxi-flagship-setup.ts > /tmp/flagship.json
node tests/e2e/roxi-flagship.cjs /tmp/flagship.json
```

The flagship's switch is on by default (20 November 2026); this setup puts it
back at its default. `roxi-setup.ts` turns it off, so `roxi-panel.cjs`'s
listing check still covers Roxi as she was: the form opened directly.

## Roxi's plans, memory and connections — `roxi-plans.cjs`

Against a local server started with `ROXI_KEY` and `ROXI_AGENT_ID` set:

```bash
npx tsx --conditions=react-server tests/e2e/roxi-plans-setup.ts > /tmp/plans.json
PLANS_SETUP=/tmp/plans.json BASE=http://localhost:3100 node tests/e2e/roxi-plans.cjs
```

Checks the plans page signed out and signed in (no buy button while credits
cannot be counted), Free's limits on goals and repeating reminders, saving,
ticking and forgetting, and, as an administrator trying Max, connecting a real
public MCP server (mcp.deepwiki.com), refusing a private address, listing and
calling its tools, and removing it. Needs internet access for the MCP part.

## Roxi's guides and calculators — `roxi-guides.cjs`

Signed out, on a phone, in dark and light: the shelf and its search, the sums as somebody writes, that
their wage never leaves the browser, prices by country, and room for a thumb.

```bash
npx next start &
SHOTS=/tmp/shots node tests/e2e/roxi-guides.cjs
```

## What Roxi remembers — `roxi-memory.cjs`

Against a local server started with `ROXI_KEY`, with a new member each run
(the first check is that nobody has answered yet):

```bash
npx tsx --conditions=react-server tests/e2e/roxi-plans-setup.ts > /tmp/roxi-plans.json
SETUP=/tmp/roxi-plans.json BASE=http://localhost:3000 SHOTS=/tmp/shots node tests/e2e/roxi-memory.cjs
```

Checks the permission (both switches off, the second only with the first),
saving, correcting and making private, that a PIN or a card is refused, that
closed private things leave no word in the page nor behind Back, that they
shut by themselves after ten minutes, and forgetting everything.

## The First Light, the worlds and the switches — `first-light.cjs`

The home page as the First Light (phone and seven widths, indexed, sound off
until asked for, no layout shift, reduced motion), the doors settling onto
each district's world, every district's world at two widths, and — given an
administrator — each of Admin's "Diseño del sitio" switches turned off (the
previous design back) and on again. With a member and the site run as
`ROXI_AGENT_ID=agent_localtest`, Roxi's states on the page too.

```bash
npx tsx --conditions=react-server tests/e2e/roxi-plans-setup.ts > /tmp/plans.json
npx tsx --conditions=react-server tests/e2e/roxi-setup.ts > /tmp/roxi.json
LOOKS_ADMIN=/tmp/plans.json BASE=http://localhost:3100 node tests/e2e/first-light.cjs /tmp/roxi.json
```

The switch checks leave both switches on, as they found them. Against the
live site, run it without `LOOKS_ADMIN` and without a member: it then only
reads pages.

## Board districts — `boards.cjs`

A member publishes in Hogar; a visitor sees the post but no contact; a second
member finds it, gets the WhatsApp button and reports it; a moderator removes
it and it is gone.

```bash
npx tsx --conditions=react-server tests/e2e/boards-setup.ts > /tmp/boards.json
node tests/e2e/boards.cjs /tmp/boards.json http://127.0.0.1:3000
```

## Roxi's voice in Chrome — `roxi-voice/`

Why: on 11 November 2026 a member's Samsung phone never got heard in Chrome
(ElevenLabs received 0 seconds of microphone audio) while Firefox worked.
`src/ui/roxi/voice-health.ts` gives a stuck voice start 3 seconds, closes
what it opened, reports it, and starts again on Firefox's audio path
(the device's own rate, resampled in JavaScript).

This runs twenty starts healthy and twenty with the 16 kHz path broken, in
Chromium posing as Android Chrome, against a local stand-in for ElevenLabs.
It needs the `ws` package, which is not a dependency of this repository:

```bash
mkdir -p /tmp/voice && (cd /tmp/voice && npm init -y >/dev/null && npm i ws@8.18.0)
cd tests/e2e/roxi-voice
npx esbuild entry.js --bundle --format=iife --outfile=bundle.js \
  --alias:@elevenlabs/client=../../../node_modules/@elevenlabs/client/dist/platform/web/index.js
NODE_PATH=/tmp/voice/node_modules node server.mjs 3412 &
node run.cjs
```

It cannot reproduce a real phone's audio hardware: it proves the fallback
and the cleanup, not the phone. The real check is ElevenLabs' record of the
conversation (`asr_usage.total_audio_input_seconds` above 0).

## A board's camera button — `roxi-board.cjs`

Barrio's "Publicar con una foto" on a phone: the photo reaches Roxi with the
board named, the stand-in agent answers with `prepare_board_post`, the board's
form opens filled in with the photo attached, and the member publishes it.
Same stand-ins and setup as `roxi-flagship.cjs`:

```bash
npx tsx --conditions=react-server tests/e2e/roxi-flagship-setup.ts > /tmp/board.json
node tests/e2e/roxi-board.cjs /tmp/board.json
```

## Yavaya Studio

Another administrator finds nothing; the founder gives the key, uploads a picture, sees the
price, says yes, and the film is kept. Nothing leaves this machine
(`docs/FILM-STUDIO.md`):

```bash
npx tsx --conditions=react-server tests/e2e/film-studio-setup.ts > /tmp/film-studio.json
node tests/e2e/media-stand-in.cjs 9333 &
export FILM=/tmp/film.mp4   # any small MP4
MEDIA_STORAGE_PROVIDER=s3 MEDIA_S3_ENDPOINT=http://127.0.0.1:9333 MEDIA_S3_BUCKET=e2e \
  MEDIA_S3_ACCESS_KEY_ID=e2e MEDIA_S3_SECRET_ACCESS_KEY=e2e MEDIA_S3_FORCE_PATH_STYLE=true \
  ROXI_KEY=<32 or more characters> PRIMARY_ADMIN_EMAIL=<the founder's email> \
  NODE_OPTIONS="--require ./tests/e2e/higgsfield-stand-in.cjs" npx next start
node tests/e2e/film-studio.cjs /tmp/film-studio.json /tmp/roxi.png /tmp/shots
```

## A member's own AI

The official MCP client finds its way in by itself, the member signs in and says yes on a
phone, the assistant searches and prepares a listing, and it is disconnected; then a key is
made, used and deleted. Once as assistants speak today and once as they spoke before
(`docs/CONNECT.md`). The client is installed in a folder of its own, not in this repository:

```bash
mkdir /tmp/client && (cd /tmp/client && npm init -y && npm i @modelcontextprotocol/client@2.6.0)
npx tsx --conditions=react-server tests/e2e/connect-setup.ts > /tmp/connect.json
node tests/e2e/connect.mjs /tmp/connect.json /tmp/client /tmp/shots
```

## Yavaya Studio for members

While it is closed (`docs/STUDIO-PLANS.md`): for another administrator the page does not
exist; the founder turns a listing into a film, and nothing can be bought. The site runs as
for "Yavaya Studio" above, with `HIGGSFIELD_API_KEY=stand-in-id:stand-in-secret`:

```bash
npx tsx --conditions=react-server tests/e2e/film-ads-setup.ts > /tmp/film-ads.json
node tests/e2e/film-ads.cjs /tmp/film-ads.json /tmp/shots
```

## Our own 3D studio (`studio-3d.cjs`)

The door for a stranger and for a member without a pass, and the studio itself
for a member who has one: every set, a photo, words, and a picture made on the
page. `FILM=1` makes a whole video as well (a quarter of an hour without a
graphics card). `STRIPE_SECRET_KEY` can be anything that starts like a live
key: it only makes the door show its button, and nothing is asked of Stripe.

```bash
npx tsx --conditions=react-server tests/e2e/studio-3d-setup.ts > /tmp/studio-3d.json
node tests/e2e/studio-3d.cjs /tmp/studio-3d.json /tmp/shots
```

## Writing to Roxi (`roxi-writing.cjs`)

On a phone, signed out: she asks one thing at a time and works out what somebody is owed, corrects it, remembers the
country, gives the emergency number, fills in a paper and is still there on the way back, says when there is no connection and
clears everything with one press. Also that nothing written was ever in an address. With an account, a reminder and a memory.

```
npx next start &
SHOTS=/tmp/shots node tests/e2e/roxi-writing.cjs
ACCOUNT=someone@example.com PASSWORD=… SHOTS=/tmp/shots node tests/e2e/roxi-writing.cjs
```

## Roxi's papers and the steps she remembers (`roxi-letters.cjs`)

Signed out, on a phone: fills in the fourteen papers, signs one with a finger
and saves its PDF, checks that nothing written is sent and that only a name, a
place and a telephone are kept (and only if asked), then ticks the steps of a
guide and finds them again.

```bash
SHOTS=/tmp/shots node tests/e2e/roxi-letters.cjs
```
