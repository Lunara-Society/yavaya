/* "Volví a mi país" (docs/roxi/RETURN.md): the steps are ticked, stay on the telephone and light the street; and Roxi says the same. BASE, SHOTS. */
const { chromium } = require('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
let failed = 0;
const check = (good, what) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${what}`); if (!good) failed += 1; };
(async () => {
  const browser = await chromium.launch(process.env.BASE && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', ignoreHTTPSErrors: Boolean(process.env.BASE) });
  const page = await context.newPage();
  const left = []; const errors = [];
  page.on('request', (request) => left.push(`${request.url()} ${request.postData() ?? ''}`)); page.on('pageerror', (error) => errors.push(error.message));
  const shot = (name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/return-${name}.png` }) : null);
  const lit = () => page.locator('.vp-street .vp-window[data-lit]').count();

  await page.goto(`${BASE}/roxi/volvi`, { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Honduras' }).click();
  await page.waitForURL('**pais=hn**');
  await page.waitForLoadState('networkidle');
  const boxes = page.getByRole('checkbox');
  const all = await boxes.count();
  check(all >= 5 && (await lit()) === 0, `Honduras has ${all} steps, and the street begins dark`);
  check(await page.getByText('El 15 de diciembre de 2026').isVisible(), 'and says that the bonus was not being given yet');
  // Every window that lights up is inside what a narrow telephone shows of the street.
  const seen = await page.evaluate(() => { const street = document.querySelector('.vp-street').getBoundingClientRect(); return [...document.querySelectorAll('.vp-street .vp-window')].every((one) => { const { left, right } = one.getBoundingClientRect(); return left >= street.left && right <= street.right; }); });
  check(seen, 'all the windows of the street are in sight');
  left.length = 0;
  await boxes.nth(0).check(); await boxes.nth(1).check();
  check((await lit()) >= 2 && /Llevas 2 de/.test(await page.locator('.vp-count').innerText()), 'each step lights a window');
  check(!left.some((one) => /hn_|centre|bonus/.test(one)), 'and nobody is told which ones');
  await page.locator('.vp-scene').scrollIntoViewIfNeeded(); await shot('1-street');
  await page.reload({ waitUntil: 'networkidle' });
  check((await boxes.nth(0).isChecked()) && (await boxes.nth(1).isChecked()) && (await lit()) >= 2, 'the next day they are still there');
  await page.goto(`${BASE}/roxi/volvi?pais=gt`, { waitUntil: 'networkidle' });
  check((await lit()) === 0 && (await page.locator('a[href="tel:24112412"]').count()) >= 1, 'another country has its own steps and telephones');
  for (let i = 0, n = await boxes.count(); i < n; i += 1) await boxes.nth(i).check();
  check((await lit()) === 7 && (await page.getByText('La calle entera tiene luz').isVisible()), 'and with all of them done the whole street has light');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const low = await page.evaluate(() => Math.min(...[...document.querySelectorAll('.vp :is(.vp-do a, .vp-countries a, .vp-tick, summary)')].map((one) => one.getBoundingClientRect().height)));
  check(wide <= 0 && low >= 48, `it fits, and the smallest thing to press is ${Math.round(low)} px high`);
  await page.goto(`${BASE}/roxi/volvi?pais=ni`, { waitUntil: 'networkidle' });
  check(await page.getByText('no encontré ningún programa').isVisible() && (await boxes.count()) === 0 && (await page.locator('#us_wages').isVisible()), 'where nothing was found it says so, and what they left in the United States is there anyway');
  check((await page.request.get(`${BASE}${await page.locator('.vp-none a').first().getAttribute('href')}`)).ok(), 'and the way to their papers opens');

  await page.goto(`${BASE}/roxi/chat`, { waitUntil: 'networkidle' });
  const ask = async (text) => { const before = await page.locator('.wr-hers').count(); await page.locator('textarea').first().fill(text); await page.keyboard.press('Enter'); await page.waitForFunction((n) => document.querySelectorAll('.wr-hers').length > n && !document.querySelector('.wr-waits'), before, { timeout: 15000 }); await page.waitForTimeout(400); return page.locator('.wr-hers').last().innerText(); };
  check(/A qué país/.test(await ask('me deportaron, ¿qué hago?')), 'Roxi asks for the country and nothing else');
  const first = await ask('El Salvador');
  check(/2133-7900/.test(first) && /No le cuentes a cualquiera/.test(first), 'then tells who receives them, and to take care');
  await shot('2-roxi');
  check(/1-866-487-9243/.test(await ask('no me pagaron mis últimas dos semanas')), 'and how to claim the wages they are owed');
  check(errors.length === 0, `no errors on the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await browser.close();
  console.log(failed ? `${failed} FAILED` : 'all good');
  process.exit(failed ? 1 : 0);
})();
