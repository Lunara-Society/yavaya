/**
 * A telephone with little signal: no page is thrown away and drawn twice, and what somebody writes to Roxi
 * before the page is awake stays in the box (scripts/react-replay-loader.cjs, src/ui/roxi/chat.tsx).
 *
 *   BASE=http://localhost:3000 NODE_PATH=$(npm root -g) node tests/e2e/slow.cjs        (TIMES=10 visits a page)
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const TIMES = Number(process.env.TIMES || 10);
const PAGES = ['/', '/login', '/mercadito', '/roxi/chat', '/roxi/guias', '/roxi/ayudas?pais=gt', '/roxi/volvi?pais=hn'];
let failed = 0;
const check = (ok, what) => { if (!ok) failed += 1; console.log(ok ? 'ok  ' : 'FAIL', what); };

(async () => {
  const browser = await chromium.launch();
  const phone = { viewport: { width: 390, height: 844 }, locale: 'es-NI', timezoneId: 'America/Managua' };

  const visit = async (path, kbits) => {
    const context = await browser.newContext(phone);
    const page = await context.newPage();
    let twice = 0;
    // Only 418, 'the server rendered HTML didn't match': Google's sign-in says things of its own in the console.
    page.on('pageerror', (error) => { if (error.message.includes('#418')) twice += 1; });
    await page.goto(BASE + path);
    await page.waitForTimeout(1000);
    const session = await context.newCDPSession(page);
    await session.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (kbits * 1024) / 8, uploadThroughput: (200 * 1024) / 8 });
    for (let i = 0; i < TIMES; i += 1) { await page.goto(BASE + path, { timeout: 60_000 }); await page.waitForTimeout(400); }
    await context.close();
    return twice;
  };
  for (const kbits of [400, 1500]) {
    const found = await Promise.all(PAGES.map((path) => visit(path, kbits)));
    check(found.every((n) => n === 0), `at ${kbits} kbit/s no page is drawn twice [${found.join(', ')}] of ${TIMES} each`);
  }

  const context = await browser.newContext(phone);
  const page = await context.newPage();
  await page.route('**/_next/static/chunks/**', async (route) => { await new Promise((go) => { setTimeout(go, 2500); }); await route.continue(); });
  await page.goto(`${BASE}/roxi/chat`, { waitUntil: 'commit' });
  const box = page.locator('.wr-box textarea');
  await box.fill('cuánto es el aguinaldo');
  await page.waitForFunction(() => !document.querySelector('.wr-box button[type=submit]').disabled, null, { timeout: 30_000 }).catch(() => {});
  check((await box.inputValue()) === 'cuánto es el aguinaldo', 'what they write to Roxi before the page is awake stays in the box');
  await page.locator('.wr-box button[type=submit]').click({ timeout: 5000 }).catch(() => {});
  check(await page.locator('.wr-mine', { hasText: 'aguinaldo' }).first().waitFor({ timeout: 15_000 }).then(() => true, () => false), 'and it can be sent');
  await browser.close();
  console.log(failed ? `${failed} FAILED` : 'all good');
  process.exit(failed ? 1 : 0);
})();
