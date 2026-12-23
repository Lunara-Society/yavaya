/* eslint-disable @typescript-eslint/no-require-imports -- loaded by node itself, before the server */
/**
 * Answers for Higgsfield in browser tests (film-studio.cjs), as their
 * documentation says, inside the server's own process: nothing leaves this
 * machine and nothing is paid. The "film" that comes back is FILM, a local
 * MP4. Local tests only:
 *
 *   FILM=/tmp/a.mp4 NODE_OPTIONS="--require ./tests/e2e/higgsfield-stand-in.cjs" npx next start
 */
const { readFileSync } = require('node:fs');
const real = globalThis.fetch;
const HOST = 'https://api.higgsfield.ai/';
const asked = new Map();

globalThis.fetch = async function standIn(input, init = {}) {
  const url = String(input?.url ?? input);
  if (url === 'https://stand-in.test/film.mp4') return new Response(readFileSync(process.env.FILM));
  if (url === 'https://stand-in.test/put') return new Response(null);
  if (!url.startsWith(HOST)) return real(input, init);
  if (new Headers(init.headers).get('authorization') !== 'Key stand-in-id:stand-in-secret') return Response.json({ detail: 'Invalid credentials' }, { status: 401 });
  const path = url.slice(HOST.length);
  if (path.startsWith('estimate/')) return Response.json({ usd: (JSON.parse(init.body).duration * 0.04).toFixed(4) });
  if (path.startsWith('models/usage')) return Response.json({ time_series: [] });
  if (path === 'files/generate-upload-url') return Response.json({ public_url: 'https://stand-in.test/in', upload_url: 'https://stand-in.test/put', upload_headers: {} });
  const [, id, act] = path.split('/');
  if (path.startsWith('requests/') && act === 'status') {
    const times = (asked.get(id) ?? 0) + 1;
    asked.set(id, times);
    return Response.json(times < 2 ? { status: 'in_progress', request_id: id } : { status: 'completed', request_id: id, video: { url: 'https://stand-in.test/film.mp4' } });
  }
  return Response.json({ status: 'queued', request_id: crypto.randomUUID() });
};
