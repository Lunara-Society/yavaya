/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script run outside the build */
/**
 * A phone that comes from Google Play's app (docs/STORE-VISIT.md): walks the
 * pages the app opens and looks for any way to a shop for digital things or to a reward.
 * Any member's email and password, e.g. those of film-studio-setup.ts:
 *
 *   node tests/e2e/store-visit.cjs <email> <password> /tmp/shots
 */
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const [email, password, shots] = process.argv.slice(2);
const BASE = process.env.BASE ?? 'http://127.0.0.1:3000';
const PAGES = ['/', '/mercadito', '/mercadito/publish', '/account', '/salud', '/animals/lost/new', '/privacy', '/terms', '/help', '/hogar', '/yavayago', '/work', '/services', '/community', '/account/delete', '/settings', '/register?invita=100000001'];
const CLOSED = ['/tokens', '/pricing', '/account/tokens', '/roxi', '/roxi/guias', '/roxi/chat', '/roxi/lista', '/play', '/estudio/3d', '/account/invite'];

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ ...devices['Pixel 7'], locale: 'es-NI' })).newPage();
  await page.goto(`${BASE}/login?tienda=google`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await Promise.all([page.waitForURL((url) => !url.pathname.startsWith('/login')), page.click('form:has(input[name="password"]) button[type="submit"]')]);
  for (const path of PAGES) {
    const answer = await page.goto(`${BASE}${path}${path.includes('?') ? '&' : '?'}tienda=google`);
    assert.ok(answer.status() < 400, `${path} ${answer.status()}`);
    const ways = await page.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => /^\/(tokens|pricing|account\/tokens|account\/invite|roxi|play|estudio)([/?#]|$)/.test(a.getAttribute('href')) && a.getClientRects().length).map((a) => `${a.getAttribute('href')} ${a.textContent.trim()}`));
    assert.deepEqual(ways, [], `${path} leads to a closed page`);
    const words = await page.evaluate(() => document.body.innerText.match(/.{0,40}(compr\w+ (más )?tokens|US\$\s?\d+[^\n]{0,20}tokens|(gana\w*|gratis|regalo)[^\n]{0,20}tokens|tokens (gratis|de regalo)).{0,40}/gi) ?? []);
    if (words.length) console.log(`  words on ${path}:`, words);
  }
  for (const path of CLOSED) {
    await page.goto(`${BASE}${path}?tienda=google`);
    await page.getByRole('heading', { name: 'Esta página no está en la app' }).waitFor();
  }
  // What another app shares to a closed page goes to the one that says why.
  const shared = await page.request.post(`${BASE}/roxi/compartir`, { multipart: { text: 'hola' }, headers: { cookie: 'yv_tienda=1' }, maxRedirects: 0 });
  assert.equal(shared.status(), 303, 'sharing to a closed page');
  assert.match(shared.headers().location, /\/fuera-de-la-app$/);
  // Raising money does not exist yet, and the app declares no crowdfunding: the section about it is not there either.
  await page.goto(`${BASE}/community/about?tienda=google`);
  assert.equal(await page.locator('#causes').count(), 0, 'the causes are shown');
  await page.goto(`${BASE}/account/invite?tienda=google`);
  await page.screenshot({ path: `${shots}/closed.png` });
  await page.goto(`${BASE}/mercadito?tienda=google`);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${shots}/mercadito.png` });
  await browser.close();
  console.log('store visit: no way to a digital shop or a reward');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
