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
# Started without npx, so that closing it closes the site itself and not only what called it.
node node_modules/next/dist/bin/next start -p 3100 > /tmp/look-server.log 2>&1 &
SITE=$!
trap 'kill "$SITE" 2>/dev/null || true; wait "$SITE" 2>/dev/null || true' EXIT
for _ in $(seq 60); do curl -sf -o /dev/null http://localhost:3100/help && break; sleep 1; done
kill -0 "$SITE" || { cat /tmp/look-server.log >&2; exit 1; }
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
node tests/look/look.cjs "$@"
# With something after it, somebody is approving or looks at one page. The rest is the whole check.
[ "$#" -eq 0 ] || exit 0

# The standard of the look, on the real pages (docs/LOOK.md): every open page on a telephone by day, and one of each kind by night and on a computer.
KINDS="/ /districts /mercadito /work /salud /sanctuary /a-cuanto-esta /roxi/chat /roxi/guias /help /login /planes"
export BASE=http://localhost:3100
node tests/look/standard.cjs > /tmp/standard-day.txt 2>&1 & DAY=$!
{ node tests/look/standard.cjs --night $KINDS && node tests/look/standard.cjs --wide $KINDS; } > /tmp/standard-more.txt 2>&1 & MORE=$!
WELL=0; wait "$DAY" || WELL=1; wait "$MORE" || WELL=1
cat /tmp/standard-day.txt /tmp/standard-more.txt
[ "$WELL" -eq 0 ] || { echo "Something is under the standard: docs/LOOK.md says what each one is." >&2; exit 1; }

# The look that was there before is one switch away, so it has to open as it was.
psql -q "$DATABASE_URL" -c "insert into feature_flags (key, description, enabled) values ('look.plaza', 'La plaza', false) on conflict (key) do update set enabled = false"
# A switch is noticed within a minute.
for _ in $(seq 45); do curl -s "$BASE/" | grep -q 'data-look="plaza"' || break; sleep 2; done
LOOK_APPROVED=before node tests/look/look.cjs inicio mercadito trabajo
