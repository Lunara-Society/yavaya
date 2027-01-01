import { NextResponse, type NextRequest } from 'next/server';
import { isClosed, STORE_CLOSED_PATH, STORE_COOKIE, STORE_HEADER, STORE_MAX_AGE, STORE_PARAM, storeVisit } from '@/config/app-store';
import { LOOK_COOKIE, LOOK_HEADER, LOOK_MAX_AGE, LOOK_PARAM, LOOK_VALUE, lookVisit } from '@/config/look-preview';
import { RIBBON_SEEN_COOKIE, RIBBON_SEEN_MAX_AGE } from '@/ui/site/ribbon';

/**
 * Edge middleware: preview access gate, then Content-Security-Policy.
 *
 * Runs in the edge runtime, so it uses Web APIs only — no `node:crypto`, no
 * database, no imports from the server tree.
 */

const PREVIEW_COOKIE = 'yav_preview';
const PREVIEW_PARAM = 'key';

/**
 * Paths that must stay reachable without the preview key.
 * The health endpoint is here because the platform's probe cannot hold a
 * cookie, and an unreachable probe means the deploy never goes healthy.
 */
const PREVIEW_EXEMPT = ['/api/health', '/robots.txt', '/sitemap.xml'];
/**
 * Payment providers' notifications: they cannot hold a cookie either, and carry their own signature.
 * Likewise WhatsApp's servers fetching Roxi's voice notes (each link carries its own key).
 */
const PREVIEW_EXEMPT_PATTERN = /^\/api\/(payments\/[a-z0-9]+\/notify|whatsapp\/webhook\/[^/]+|whatsapp\/voice\/[0-9a-f-]+)$/;

export function middleware(request: NextRequest): NextResponse {
  const www = wwwToApex(request);
  if (www) return www;

  const gate = previewGate(request);
  if (gate) return withSecurityHeaders(request, gate);

  const english = englishPrefix(request);
  if (english) return withSecurityHeaders(request, english);

  return withSecurityHeaders(request, null);
}

/**
 * One address per page. `www.yavaya.lat` answers too, but it is the same
 * site: a permanent redirect makes search engines count one page, not two.
 */
function wwwToApex(request: NextRequest): NextResponse | null {
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '';
  if (!host.toLowerCase().startsWith('www.')) return null;
  const target = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${host.slice(4)}`);
  return NextResponse.redirect(target, 308);
}

/**
 * Private preview gate.
 *
 * Active only when `PREVIEW_ACCESS_KEY` is set. It exists so the team can use
 * the real deployment before Yavaya is ready for the public — while email
 * delivery is unconfigured, a stranger who registers would be stranded with no
 * verification code.
 *
 * This is a curtain, not a security boundary. It keeps the unfinished product
 * away from the public and search engines; it is not what protects member
 * data. That is the session and permission system, which applies underneath it
 * exactly as it will in production.
 *
 * Returns a response when the request should be intercepted, or null to let it
 * proceed.
 */
function previewGate(request: NextRequest): NextResponse | null {
  const expected = process.env.PREVIEW_ACCESS_KEY;
  if (!expected) return null;

  const { pathname, searchParams } = request.nextUrl;
  if (PREVIEW_EXEMPT.includes(pathname) || PREVIEW_EXEMPT_PATTERN.test(pathname)) return null;

  // Arriving with the key in the URL: store it and strip it from the address
  // bar, so the key does not sit in history, logs or a shared screenshot.
  const supplied = searchParams.get(PREVIEW_PARAM);
  if (supplied && constantTimeEquals(supplied, expected)) {
    const secure = isSecureRequest(request);
    const destination = request.nextUrl.clone();
    destination.searchParams.delete(PREVIEW_PARAM);

    // Behind a proxy the internal request is plaintext and addressed to the
    // machine, not the domain. Redirecting to that verbatim would bounce the
    // visitor through http and possibly at an internal hostname, so the
    // scheme and host the client actually used are restored from the
    // forwarded headers.
    if (secure) destination.protocol = 'https:';

    const forwardedHost = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
    if (forwardedHost) {
      // Assigning `host` alone would keep the internal port, producing
      // `https://yavaya.example:3000/`. Hostname and port are set separately so
      // a forwarded host without a port clears it.
      const [hostname, port] = forwardedHost.split(':');
      if (hostname) destination.hostname = hostname;
      destination.port = port ?? '';
    }

    const response = NextResponse.redirect(destination);
    response.cookies.set(PREVIEW_COOKIE, expected, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  }

  const cookie = request.cookies.get(PREVIEW_COOKIE)?.value;
  if (cookie && constantTimeEquals(cookie, expected)) return null;

  // 404 rather than 401: a preview that announces itself invites attention.
  return new NextResponse(null, { status: 404 });
}

/**
 * `/en/...` addresses.
 *
 * The website used to serve English under /en/. Pages now have one address
 * each and the language is a preference, so an /en/ link chooses English and
 * lands on the page it named. Links shared from the old site keep working.
 */
function englishPrefix(request: NextRequest): NextResponse | null {
  const { pathname } = request.nextUrl;
  if (pathname !== '/en' && !pathname.startsWith('/en/')) return null;

  const destination = request.nextUrl.clone();
  destination.pathname = pathname.slice(3).replace(/\/$/, '') || '/';
  applyForwardedOrigin(request, destination);

  const response = NextResponse.redirect(destination);
  response.cookies.set('yav_locale', 'en', {
    sameSite: 'lax',
    secure: isSecureRequest(request),
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}

/**
 * Behind the platform's proxy the request URL carries the internal host, so a
 * redirect built from it would send the browser to an address it cannot
 * reach. Rebuild the origin from the forwarded headers.
 */
function applyForwardedOrigin(request: NextRequest, destination: URL): void {
  if (isSecureRequest(request)) destination.protocol = 'https:';
  const forwardedHost = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (forwardedHost) {
    const [hostname, port] = forwardedHost.split(':');
    if (hostname) destination.hostname = hostname;
    destination.port = port ?? '';
  }
}

/**
 * Content-Security-Policy with a per-request nonce.
 *
 * The nonce is passed to the renderer through a request header; Next.js stamps
 * it onto the scripts it emits. The result is a policy with no `unsafe-inline`
 * for scripts, so an injected `<script>` will not execute even if one ever
 * reaches the page.
 *
 * `style-src` still allows inline styles. React writes inline `style`
 * attributes for the district accent tokens and there is no nonce mechanism
 * for those. Style injection is a far smaller hazard than script injection,
 * and the alternative would be abandoning per-district theming.
 *
 * `unsafe-eval` is permitted in development only, because the dev bundler
 * needs it. Never in production.
 */
function withSecurityHeaders(request: NextRequest, existing: NextResponse | null): NextResponse {
  const nonce = crypto.randomUUID().replaceAll('-', '');
  const isDevelopment = process.env.NODE_ENV === 'development';

  // Yavaya Play's character files (Genesis, docs/GENESIS.md) are compressed and decoded by a
  // WebAssembly module: compiling WebAssembly is allowed there and nowhere else. It does not
  // allow `eval` of scripts. The greetings (docs/roxi/GREETING.md) need it too, in a browser that cannot write AAC sound:
  // WhatsApp takes no other, and the encoder that is brought instead is a WebAssembly module.
  const play = request.nextUrl.pathname.startsWith('/play');
  const wasm = play || request.nextUrl.pathname === '/felicita' ? " 'wasm-unsafe-eval'" : '';
  // Their textures are unpacked through blob: URLs the page itself makes (GLTFLoader), on /play only.
  const blobs = play ? ' blob:' : '';
  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${wasm}${isDevelopment ? " 'unsafe-eval'" : ''}`,
    // Google's sign-in prompt (accounts.google.com/gsi): its script, its
    // stylesheet, the frame it draws in and the calls it makes. Nothing else
    // from Google, and nothing from anyone else.
    `style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style`,
    `frame-src https://accounts.google.com/gsi/`,
    `img-src 'self' blob: data:`,
    `font-src 'self'`,
    // The 3D studio plays back the video that it has just made on the member's own telephone. On every page and not
    // only on its own: whoever gets there from the menu keeps the policy of the page where they came in. A blob: can
    // only be made by a script that is already running here.
    `media-src 'self' blob:`,
    // Nothing third-party is contacted from the browser except Google's
    // sign-in prompt and Roxi's conversation with ElevenLabs (one API host:
    // the WebSocket and photo uploads). Widening this is a deliberate
    // decision, not a convenience.
    `connect-src 'self'${blobs} https://accounts.google.com/gsi/ https://api.elevenlabs.io wss://api.elevenlabs.io`,
    // The map library draws in a worker it creates from a blob. Tiles still
    // come only from this origin (see /api/map).
    `worker-src 'self' blob:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    // A purchase form posts here and is redirected to the payment provider's
    // hosted checkout; browsers apply form-action to that redirect too.
    `form-action 'self' https://checkout.stripe.com`,
    `frame-ancestors 'none'`,
    `upgrade-insecure-requests`,
  ].join('; ');

  if (existing) {
    existing.headers.set('content-security-policy', csp);
    return existing;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  // The path, for the canonical tag the root layout renders.
  requestHeaders.set('x-pathname', request.nextUrl.pathname);
  // Where a sign-in page was asked to go back to, so its frame's own "Entrar" and "Crear cuenta" keep it (server/auth/sign-in-path.ts).
  requestHeaders.set('x-next', request.nextUrl.searchParams.get('next') ?? '');
  // `?lang=en` (or `es`): this page in that language, whatever the visitor's preference. It gives English an
  // address a search engine can index and a link can carry (server/preferences.ts, resolveLocale). Only these
  // two values pass; anything a client sends as the header itself is dropped.
  const lang = request.nextUrl.searchParams.get('lang');
  if (lang === 'en' || lang === 'es') requestHeaders.set('x-lang', lang);
  else requestHeaders.delete('x-lang');
  requestHeaders.set('content-security-policy', csp);

  // Somebody from Google Play's app finds no shop for digital things here (config/app-store.ts).
  const typed = request.headers.get('sec-fetch-dest') === 'document' && request.headers.get('sec-fetch-site') === 'none';
  const visit = storeVisit({ param: request.nextUrl.searchParams.get(STORE_PARAM), cookie: request.cookies.get(STORE_COOKIE)?.value, typed });
  const inStore = visit === 'arrives' || visit === 'stays';
  if (inStore) requestHeaders.set(STORE_HEADER, '1');
  else requestHeaders.delete(STORE_HEADER);

  // A design that is still off for everybody, for whoever opened its link (config/look-preview.ts).
  const look = lookVisit({ param: request.nextUrl.searchParams.get(LOOK_PARAM), cookie: request.cookies.get(LOOK_COOKIE)?.value });
  if (look === 'arrives' || look === 'stays') requestHeaders.set(LOOK_HEADER, look);
  else requestHeaders.delete(LOOK_HEADER);

  const init = { request: { headers: requestHeaders } };
  const closed = inStore && isClosed(request.nextUrl.pathname);
  // A page cannot be sent something (it answered 500): whoever sends it goes to the page that says why.
  const reads = request.method === 'GET' || request.method === 'HEAD';
  const why = request.nextUrl.clone();
  why.pathname = STORE_CLOSED_PATH;
  why.search = '';
  applyForwardedOrigin(request, why);
  const response = !closed ? NextResponse.next(init) : reads ? NextResponse.rewrite(new URL(STORE_CLOSED_PATH, request.url), init) : NextResponse.redirect(why, 303);
  if (visit === 'arrives') response.cookies.set(STORE_COOKIE, '1', { maxAge: STORE_MAX_AGE, path: '/', sameSite: 'lax', httpOnly: true, secure: isSecureRequest(request) });
  if (visit === 'leaves') response.cookies.delete(STORE_COOKIE);
  if (look === 'arrives') {
    response.cookies.set(LOOK_COOKIE, LOOK_VALUE, { maxAge: LOOK_MAX_AGE, path: '/', sameSite: 'lax', httpOnly: true, secure: isSecureRequest(request) });
    // It is a city by night: whoever had chosen light colours came to see this.
    response.cookies.delete('yav_theme');
  }
  if (look === 'leaves') response.cookies.delete(LOOK_COOKIE);
  response.headers.set('content-security-policy', csp);
  // Ask the browser for its effective connection type, so a page can spare a 2G visitor heavy extras (site-shell.tsx).
  response.headers.set('accept-ch', 'ECT');

  // The first page a browser loads shows "Abriendo por etapas"; this remembers it was seen (ui/site/ribbon.ts).
  if (request.method === 'GET' && request.headers.get('sec-fetch-dest') === 'document' && !request.cookies.has(RIBBON_SEEN_COOKIE)) {
    response.cookies.set(RIBBON_SEEN_COOKIE, '1', { maxAge: RIBBON_SEEN_MAX_AGE, path: '/', sameSite: 'lax', httpOnly: true, secure: isSecureRequest(request) });
  }

  // While the preview gate is up, keep the unfinished product out of indexes.
  if (process.env.PREVIEW_ACCESS_KEY) {
    response.headers.set('x-robots-tag', 'noindex, nofollow');
  }

  return response;
}

/**
 * Whether the client's own connection is HTTPS.
 *
 * Fly, and every other platform that terminates TLS at the edge, forwards
 * plaintext to the application — so `nextUrl.protocol` is `http` even for a
 * visitor on HTTPS. Trusting it would leave the preview cookie without the
 * `secure` flag in production.
 */
function isSecureRequest(request: NextRequest): boolean {
  const forwarded = request.headers.get('x-forwarded-proto');
  if (forwarded) return forwarded.split(',')[0]?.trim() === 'https';
  return request.nextUrl.protocol === 'https:';
}

/**
 * Compares two strings without leaking their difference through timing.
 *
 * `node:crypto.timingSafeEqual` is unavailable in the edge runtime, so this
 * compares every character regardless of where the first mismatch occurs.
 * Length is compared separately and does leak — acceptable here, since the key
 * length is not the secret.
 */
function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return difference === 0;
}

export const config = {
  matcher: [
    /*
     * Everything except static assets and the image optimiser, which are served
     * without a document context and need no policy.
     */
    {
      source: '/((?!_next/static|_next/image|favicon.ico|maplibre/).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
