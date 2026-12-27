/**
 * The search that understands (docs/SEARCH.md), as somebody uses it on a phone: it says what it understood, each part can be
 * taken off, and the page is not wider than the phone. It only reads, so it can be run on the live site.
 *
 *   BASE=http://localhost:3000 [SHOTS=dir] node tests/e2e/search.cjs
 */
const { chromium } = require('playwright');
const [BASE, SHOTS] = [process.env.BASE || 'http://localhost:3000', process.env.SHOTS];
let failed = 0;
const check = (what, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, locale: 'es-NI' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const parts = () => page.locator('.sn-part').allInnerTexts().then((all) => all.map((text) => text.replace(/\s+/g, ' ').replace('✕', '').trim()));

  await page.goto(`${BASE}/mercadito?place=all`, { waitUntil: 'load' });
  await page.locator('#mc-q').fill('refri barata que no sea usada hasta 5000 córdobas');
  await Promise.all([page.waitForURL(/q=refri/), page.locator('.mc-search button[type=submit]').click()]);
  check('says what it understood', JSON.stringify(await parts()) === JSON.stringify(['Hasta C$5,000', 'Que no sea: usada', 'Lo más barato primero']));
  check('keeps the words in the box', (await page.locator('#mc-q').inputValue()) === 'refri barata que no sea usada hasta 5000 córdobas');
  check('is not wider than the phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check('its buttons are big enough for a thumb', (await page.locator('.sn-part').evaluateAll((all) => all.every((one) => one.getBoundingClientRect().height >= 44))));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/search-1.png` });

  await Promise.all([page.waitForURL((url) => !url.search.includes('5000')), page.locator('.sn-part').first().click()]);
  await page.waitForFunction(() => document.querySelectorAll('.sn-part').length === 2);
  check('takes one part off and keeps the rest', JSON.stringify(await parts()) === JSON.stringify(['Que no sea: usada', 'Lo más barato primero']));

  for (const query of ['%', '((((', '我要买', '-', 'constructor', 'a'.repeat(80)]) {
    const response = await page.goto(`${BASE}/mercadito?q=${encodeURIComponent(query)}&place=all`, { waitUntil: 'load' });
    check(`is not broken by "${query.slice(0, 12)}"`, response.status() === 200);
  }
  const board = await page.goto(`${BASE}/hogar?q=${encodeURIComponent('cuarto en renta hasta 200 dólares')}&place=all`, { waitUntil: 'load' });
  check('says on a board that prices are not compared', board.status() === 200 && (await page.locator('.sn').innerText()).includes('no lo puedo comparar'));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/search-2.png` });
  check('no error on the page', errors.length === 0);
  if (errors.length) console.log(errors.slice(0, 5).join('\n'));
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})();
