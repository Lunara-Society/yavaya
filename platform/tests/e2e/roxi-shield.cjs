/* "El escudo de todos" (docs/roxi/SHIELD.md): the page, its plates, and from the box to her answer. BASE, SHOTS. It leaves one mark of an invented message, which nobody can read. */
const { chromium } = require('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
let failed = 0;
const check = (good, what) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${what}`); if (!good) failed += 1; };
(async () => {
  const browser = await chromium.launch(/localhost/.test(BASE) || !process.env.HTTPS_PROXY ? {} : { proxy: { server: process.env.HTTPS_PROXY } });
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', ignoreHTTPSErrors: true };
  const errors = [];
  const asked = [];
  const open = async (more = {}) => { const page = await (await browser.newContext({ ...phone, ...more })).newPage(); page.on('pageerror', (error) => errors.push(error.message)); page.on('request', (request) => asked.push(request.url())); return page; };

  const page = await open();
  await page.goto(`${BASE}/roxi/escudo`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page fits a phone');
  check((await page.locator('.es-plate').count()) === 10 && (await page.locator('.es-card').count()) === 10, 'ten plates, and a card for each');
  await page.waitForTimeout(1200);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/shield.png` });
  await page.locator('.es-plate[href="#loan"]').click();
  await page.waitForTimeout(700);
  check(await page.locator('#loan').evaluate((el) => { const { left, top } = el.getBoundingClientRect(); return left > -5 && left < 60 && top > 0 && top < innerHeight * 0.6; }), 'pressing a plate goes to its trap');

  await page.goto(`${BASE}/roxi/escudo`);
  await page.locator('#es-text').fill('Le entregamos su canasta de prueba del escudo hoy mismo, solo deposite el transporte en https://prueba-del-escudo.top/pago');
  await page.getByRole('button', { name: 'Que lo lea Roxi' }).click();
  await page.waitForURL('**/roxi/chat**');
  const said = page.locator('.wr-turn.is-last .wr-hers');
  await said.waitFor();
  await page.waitForTimeout(700);
  check(/Esto parece una estafa/.test(await said.innerText()), 'what is pasted there, she reads');
  check(/prueba-del-escudo\.top/.test(await said.innerText()), 'and says where the link leads');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/shield-said.png` });
  check(asked.every((url) => !/canasta|prueba-del-escudo/.test(decodeURIComponent(url).split('#')[0])), 'nothing of the message was in an address that a server sees');

  const plain = await open({ javaScriptEnabled: false });
  await plain.goto(`${BASE}/roxi/escudo`);
  await plain.locator('#es-text').fill('Un mensaje cualquiera de prueba');
  await plain.getByRole('button', { name: 'Que lo lea Roxi' }).click();
  await plain.waitForURL('**/roxi/chat**');
  check(true, 'the box works without JavaScript');

  const english = await open({ locale: 'en-US', viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });
  await english.goto(`${BASE}/roxi/escudo`);
  check(await english.getByRole('heading', { name: 'Ten traps, and what gives them away' }).isVisible(), 'in English on a computer');
  check(errors.length === 0, `no errors in the page ${JSON.stringify(errors)}`);
  await browser.close();
  console.log(failed ? `${failed} FAILED` : 'all good');
  process.exit(failed ? 1 : 0);
})();
