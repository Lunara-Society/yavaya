/**
 * Browser check of Roxi's guides and calculators, signed out, against a LOCAL build:
 *
 *   npx next start &
 *   SHOTS=/tmp/shots node tests/e2e/roxi-guides.cjs
 */
const { chromium } = require('playwright');
const fs = require('node:fs');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed += 1;
};
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
/** Every button, link and field a thumb has to hit, at least 40 px tall. */
const small = (page) =>
  page.evaluate(() => [...document.querySelectorAll('main button, main a, main summary, main select, main input')].filter((el) => el.offsetParent && el.getBoundingClientRect().height < 40).map((el) => `${el.tagName} ${(el.textContent || el.name).trim().slice(0, 30)}`));
/** Ends a check for whoever sees less: every field has its name. */
const unnamed = (page) => page.evaluate(() => [...document.querySelectorAll('main input, main select')].filter((el) => !el.labels?.length && !el.getAttribute('aria-label')).map((el) => el.name));

(async () => {
  const browser = await chromium.launch();
  for (const theme of ['dark', 'light']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, locale: 'es-NI', timezoneId: 'America/Managua' });
    await context.addCookies([{ name: 'yav_theme', value: theme, url: BASE }]);
    const page = await context.newPage();
    const errors = [];
    const sent = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));
    const shot = (name) => page.screenshot({ path: `${SHOTS}/${theme}-${name}.png` });

    await page.goto(`${BASE}/roxi/guias`);
    check((await page.locator('.gg-shelf .gg-link').count()) >= 60, `${theme}: the whole shelf is there`);
    await shot('1-guias');
    await page.fill('input[name="q"]', 'me despidieron, ¿cuánto me toca?');
    await page.press('input[name="q"]', 'Enter');
    await page.waitForURL(/q=/);
    check((await page.locator('.gg-found .gg-link').first().getAttribute('href')) === '/roxi/guias/leaving_job', `${theme}: "me despidieron" finds its guide first`);
    await page.goto(`${BASE}/roxi/guias?q=${encodeURIComponent('zzz qqq')}`);
    check((await page.locator('.gg-found .gg-link').count()) === 0, `${theme}: nothing is offered for nonsense`);

    await page.goto(`${BASE}/roxi/guias/leaving_job`);
    await page.selectOption('select[name="country"]', 'ni');
    await page.fill('input[name="monthly"]', '9,000');
    await page.fill('input[name="start"]', '2022-03-01');
    await page.fill('input[name="end"]', '2026-12-15');
    await page.fill('input[name="vacation"]', '8');
    check(/C\$\s?40,53\d/.test(await page.locator('.gc-headline').textContent()), `${theme}: the final pay is worked out as they write`);
    check((await page.locator('.gc-office a[href="tel:22222115"]').count()) === 1, `${theme}: with who helps, one tap away`);
    check(!sent.some((request) => request.includes('9,000') || request.includes('9%2C000') || request.includes('2022-03-01')), `${theme}: what they earn never left the phone`);
    await page.locator('.gc-answer').scrollIntoViewIfNeeded();
    await page.locator('.gc-headline').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 160));
    await page.waitForTimeout(600);
    await shot('2-liquidacion');
    await page.fill('input[name="end"]', '2020-01-01');
    check(await page.locator('.gc-wait').isVisible(), `${theme}: an end before the start gives no amount`);

    await page.goto(`${BASE}/roxi/guias/loan_cost`);
    for (const [name, value] of [['get', '5000'], ['pay', '300'], ['times', '24']]) await page.fill(`input[name="${name}"]`, value);
    await page.selectOption('select[name="every"]', 'week');
    check((await page.locator('.gc-headline').textContent()).includes('44'), `${theme}: a loan says what it costs for every 100`);
    await page.locator('.gc-headline').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 190));
    await page.waitForTimeout(600);
    await shot('3-prestamo');

    await page.goto(`${BASE}/roxi/guias/papers_passport`);
    check((await page.locator('.gf').count()) === 0, `${theme}: nobody's country is guessed`);
    await page.click('.gg-nav a:has-text("Nicaragua")');
    await page.waitForSelector('.gf-prices');
    check((await page.locator('.gf-prices').textContent()).includes('US$21.56') && (await page.locator('.gf-note').textContent()).includes('Revisado'), `${theme}: the passport has its price and the day it was read`);
    // The jump to the country is a slow scroll: wait for it, or the picture is taken on the way.
    await page.waitForTimeout(1_200);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(600);
    await shot('4-pasaporte');
    for (const id of ['emergency?pais=hn', 'storm', 'scam_check', 'border?pais=ni', 'vacation?pais=cr', 'cook']) {
      await page.goto(`${BASE}/roxi/guias/${id}`);
      check((await fits(page)) && (await page.locator('.gd-steps li').count()) >= 3, `${theme}: ${id} fits and has its steps`);
    }
    for (const path of ['/roxi/guias', '/roxi/guias/leaving_job', '/roxi/guias/papers_id?pais=ni']) {
      await page.goto(BASE + path);
      const [tight, nameless] = [await small(page), await unnamed(page)];
      check(tight.length === 0 && nameless.length === 0, `${theme}: ${path} has room for a thumb and a name on every field ${tight.join(', ')} ${nameless.join(', ')}`);
    }
    check((await page.goto(`${BASE}/roxi/guias/nada`)).status() === 404, `${theme}: a guide that does not exist is not found`);
    check(errors.length === 0, `${theme}: no errors in the page ${errors.join(' | ')}`);
    await context.close();
  }
  await browser.close();
  console.log(failed ? `${failed} failed` : 'All good');
  process.exit(failed ? 1 : 0);
})();
