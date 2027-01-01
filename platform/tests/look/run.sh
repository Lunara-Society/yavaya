#!/bin/bash
# A site with an empty, seeded database of its own, look.cjs against it, then the standard of the look and the look there was before.
# Needs a build (npm run build) and Postgres. Arguments go to look.cjs, and then only that runs.
set -euo pipefail
cd "$(dirname "$0")/../.."
SERVER="${LOOK_POSTGRES:-postgres://yavaya:yavaya@127.0.0.1:5432}"
export DATABASE_URL="$SERVER/yavaya_look" APP_URL=http://localhost:3100 APP_ENV=local NODE_ENV=production
export SESSION_SECRET=look-only-secret-value-that-is-long-enough-000000 SIGNAL_PEPPER=look-only-pepper-value-that-is-long-enough-000000
# A site left open by an earlier run would be photographed in place of this one.
if curl -s -o /dev/null http://localhost:3100/; then echo "Port 3100 is taken: close what is there first." >&2; exit 1; fi
psql -q "$SERVER/postgres" -c 'drop database if exists yavaya_look with (force)' -c 'create database yavaya_look'
node dist/scripts/release.cjs > /dev/null
# Everybody sees the city. The street by daylight that was there before it is one switch away, so it is measured too: here that switch is turned, and the
# city is seen by its link (docs/LOOK.md, "Seeing it first").
psql -q "$DATABASE_URL" -c "insert into feature_flags (key, description, enabled) values ('look.ciudad', 'La ciudad', false) on conflict (key) do update set enabled = false"
# Started without npx, so that closing it closes the site itself and not only what called it.
node node_modules/next/dist/bin/next start -p 3100 > /tmp/look-server.log 2>&1 &
SITE=$!
trap 'kill $SITE ${FULL:-} ${BUCKET:-} 2>/dev/null || true; wait 2>/dev/null || true' EXIT
for _ in $(seq 60); do curl -sf -o /dev/null http://localhost:3100/help && break; sleep 1; done
kill -0 "$SITE" || { cat /tmp/look-server.log >&2; exit 1; }
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
node tests/look/look.cjs "$@"
# With something after it, somebody is approving or looks at one page. The rest is the whole check.
[ "$#" -eq 0 ] || exit 0

# The standard of the look, on the real pages (docs/LOOK.md): every open page on a telephone by day and in the city, in the city also as wide as a tablet on
# its side, and one of each kind by night and on a computer.
KINDS="/ /districts /publicar /mercadito /work /salud /sanctuary /a-cuanto-esta /roxi/chat /roxi/guias /help /login /planes"
export BASE=http://localhost:3100
node tests/look/standard.cjs > /tmp/standard-day.txt 2>&1 & DAY=$!
{ node tests/look/standard.cjs --night $KINDS && node tests/look/standard.cjs --wide $KINDS && node tests/look/standard.cjs --city --wide $KINDS; } > /tmp/standard-more.txt 2>&1 & MORE=$!
node tests/look/standard.cjs --city > /tmp/standard-city.txt 2>&1 & CITY=$!
node tests/look/standard.cjs --city --tablet > /tmp/standard-tablet.txt 2>&1 & TABLET=$!
WELL=0; for ONE in "$DAY" "$MORE" "$CITY" "$TABLET"; do wait "$ONE" || WELL=1; done
cat /tmp/standard-day.txt /tmp/standard-more.txt /tmp/standard-city.txt /tmp/standard-tablet.txt
[ "$WELL" -eq 0 ] || { echo "Something is under the standard: docs/LOOK.md says what each one is." >&2; exit 1; }

# The look that was there before is one switch away, so it has to open as it was. Before the examples go in: its pictures are of empty pages.
psql -q "$DATABASE_URL" -c "insert into feature_flags (key, description, enabled) values ('look.plaza', 'La plaza', false) on conflict (key) do update set enabled = false"
# A switch is noticed within a minute.
for _ in $(seq 45); do curl -s "$BASE/" | grep -q 'data-look="plaza"' || break; sleep 2; done
LOOK_APPROVED=before node tests/look/look.cjs inicio mercadito trabajo
# On again, for the site that opens next.
psql -q "$DATABASE_URL" -c "update feature_flags set enabled = true where key = 'look.plaza'"

# The same with something in the pages (examples.ts): an empty page hides what is wrong with a card. A second site, because this one keeps pictures.
node tests/e2e/media-stand-in.cjs 9333 > /dev/null 2>&1 & BUCKET=$!
export MEDIA_STORAGE_PROVIDER=s3 MEDIA_S3_ENDPOINT=http://127.0.0.1:9333 MEDIA_S3_BUCKET=look MEDIA_S3_ACCESS_KEY_ID=look MEDIA_S3_SECRET_ACCESS_KEY=look MEDIA_S3_FORCE_PATH_STYLE=true
npx tsx --conditions=react-server tests/look/examples.ts > /tmp/look-examples.json
APP_URL=http://localhost:3101 node node_modules/next/dist/bin/next start -p 3101 > /tmp/look-full.log 2>&1 & FULL=$!
for _ in $(seq 60); do curl -sf -o /dev/null http://localhost:3101/help && break; sleep 1; done
of() { node -p "const it = require('/tmp/look-examples.json').$1; Array.isArray(it) ? it.join(' ') : it"; }
BASE=http://localhost:3101 node tests/look/standard.cjs $(of pages)
SIGN_IN="$(of member)" BASE=http://localhost:3101 node tests/look/standard.cjs $(of pages) $(of signedIn)
SIGN_IN="$(of member)" BASE=http://localhost:3101 node tests/look/standard.cjs --night $(of pages) $(of signedIn)
SIGN_IN="$(of member)" BASE=http://localhost:3101 node tests/look/standard.cjs --city $(of pages) $(of signedIn)
SIGN_IN="$(of member)" BASE=http://localhost:3101 node tests/look/standard.cjs --city --tablet $(of pages) $(of signedIn)
