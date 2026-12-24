#!/bin/bash
# A site with an empty, seeded database of its own, and look.cjs against it.
# Needs a build (npm run build) and Postgres. Arguments go to look.cjs.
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
NODE_PATH="${NODE_PATH:-$(npm root -g)}" node tests/look/look.cjs "$@"
