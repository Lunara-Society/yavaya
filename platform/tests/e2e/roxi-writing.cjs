/**
 * Browser check of writing to Roxi (/roxi/chat), signed out, against a LOCAL build:
 *
 *   npx next start &
 *   SHOTS=/tmp/shots node tests/e2e/roxi-writing.cjs
 *
 * With ACCOUNT=email PASSWORD=… of a member whose place is in Nicaragua, also what she keeps for them.
 */
const { chromium } = require('playwright');
const fs = require('node:fs');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const small = (page) => page.evaluate(() => [...document.querySelectorAll('main .wr button, main .wr a, main .wr textarea')].filter((el) => el.offsetParent && !el.closest('.wr-small') && el.getBoundingClientRect().height < 40).map((el) => `${el.tagName} ${(el.textContent || el.placeholder).trim().slice(0, 30)}`));
const LAST = '.wr-turn.is-last';

(async () => {
  const browser = await chromium.launch(process.env.BASE && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', ignoreHTTPSErrors: Boolean(process.env.BASE) };
  const context = await browser.newContext(phone);
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const errors = [];
  const asked = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text().slice(0, 200)); });
  page.on('request', (request) => asked.push(request.url()));
  const shot = (name, fullPage = false) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
  const answered = async () => { await page.locator(`${LAST} .wr-hers`).waitFor(); await page.waitForTimeout(600); };
  const say = async (text) => { await page.locator('.wr-box textarea').fill(text); await page.keyboard.press('Enter'); await page.locator(`${LAST} .wr-mine`, { hasText: text }).waitFor(); await answered(); };
  const press = async (chip) => { await page.locator(`${LAST} .wr-chips button`, { hasText: chip }).click(); await page.locator(`${LAST} .wr-mine`, { hasText: chip }).waitFor(); await answered(); };
  const said = () => page.locator(`${LAST} .wr-hers`).innerText();

  await page.goto(`${BASE}/roxi/chat`);
  await page.locator('.wr-chips button').first().waitFor();
  await page.waitForTimeout(800);
  await shot('1-hello');
  check((await page.locator('.wr-chips button').count()) >= 4, 'she says hello and offers where to start');
  check(await fits(page), 'the page fits a phone');

  await page.locator('.wr-chips button', { hasText: 'Me despidieron' }).first().click();
  await answered();
  check((await page.locator(`${LAST} .wr-chips button`).count()) === 7, 'she asks for the country with seven buttons');
  await shot('2-country');
  await press('Nicaragua');
  if (/terminó/.test(await said())) await press('Me despidieron sin');
  await say('9 mil al mes');
  await say('hace 3 años');
  if (/último día/.test(await said())) await say('hoy');
  check(/En total: C\$27,\d{3}/.test(await said()), 'and works out what they are owed, one question at a time');
  check(/Salario al mes: C\$9,000/.test(await said()), 'saying what she used');
  await shot('3-sum');
  const top = await page.locator(`${LAST} .wr-mine`).evaluate((el) => el.getBoundingClientRect().top);
  check(top >= 0 && top < 260, `the question stays in sight above a long answer (${Math.round(top)} px)`);
  await say('me quedan 10 días de vacaciones');
  check(/Vacaciones sin tomar/.test(await said()), 'and does it again when told something more');

  await say('cuánto cuesta el pasaporte');
  check(/Nicaragua/.test(await said()) && (await page.locator(`${LAST} .wr-fact dd`).count()) >= 2, 'she remembers the country for another question');
  await shot('4-prices');
  await say('mi hijo no respira');
  check((await page.locator(`${LAST} .wr-phones a[href="tel:102"]`).count()) === 1, 'an emergency gets the number to press, and nothing before it');
  await shot('5-emergency');
  check((await small(page)).length === 0, `nothing is too small for a thumb ${JSON.stringify(await small(page))}`);

  await say('haceme un recibo por 1500 córdobas');
  await shot('6-paper');
  await page.locator(`${LAST} .wr-links a.rx-cta`).click();
  await page.waitForURL('**/roxi/cartas/**');
  check(await page.waitForFunction(() => document.querySelector('.lt-ask input[name=money]')?.value.replace(/\D/g, '').startsWith('1500')).then(() => true, () => false), 'the paper opens with the amount already in it');
  await page.goBack();
  await page.locator(LAST).waitFor();
  check((await page.locator('.wr-mine').count()) >= 8, 'coming back, the conversation is still there');

  await say('blablá trululú');
  check(/No te entendí/.test(await said()), 'what she does not understand, she says');
  await context.setOffline(true);
  await page.locator('.wr-box textarea').fill('quiero ahorrar 12000');
  await page.keyboard.press('Enter');
  await page.locator(`${LAST} [role=alert]`).waitFor();
  check(true, 'without connection she says so');
  errors.length = 0;
  await context.setOffline(false);
  await page.locator(`${LAST} [role=alert] button`).click();
  await page.locator(`${LAST} .wr-hers:not([role=alert])`).waitFor();
  check(/Para cuándo/.test(await said()), 'and the same message goes with one press');

  await page.locator('button.wr-clear').click();
  check((await page.locator('.wr-mine').count()) === 0 && !(await page.evaluate(() => sessionStorage.getItem('yavaya.roxi.chat')))?.includes('hijo'), 'and one press clears it all');

  // What a government gives: from the conversation to its page, and pressing for whom it is goes straight to the answer.
  await page.goto(`${BASE}/roxi/ayudas`);
  await page.getByRole('link', { name: 'Guatemala' }).click();
  await page.waitForURL('**pais=gt**');
  await page.getByRole('link', { name: 'Una persona mayor' }).click();
  await page.waitForURL('**para=old**');
  const slip = page.locator('#gt_old');
  check(/Q\s?500/.test(await slip.innerText()) && (await slip.locator('a[href="tel:24222500"]').count()) === 1, 'tells what the government gives to an older person, and whom to call');
  await page.waitForTimeout(500);
  check(await slip.evaluate((el) => { const { top } = el.getBoundingClientRect(); return top > 0 && top < innerHeight * 0.6; }), 'and the page goes straight to it');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/aid.png` });

  await page.goto(`${BASE}/roxi/guias?q=${encodeURIComponent('me duele una muela')}`);
  await page.locator('.gg-found a[href^="/roxi/chat#"]').click();
  await page.waitForURL('**/roxi/chat');
  await answered();
  check(/médico/.test(await said()), 'what the guides do not find goes on with her');
  check(asked.every((url) => !/respira|di=/.test(decodeURIComponent(url))), 'nothing they wrote to her was in an address');
  check((await page.locator('.roxi').count()) === 0, 'her button does not cover the page where she already is');

  const desk = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US', extraHTTPHeaders: { 'accept-language': 'en' }, ignoreHTTPSErrors: Boolean(process.env.BASE) });
  const wide = await desk.newPage();
  await wide.goto(`${BASE}/roxi/chat`);
  await wide.locator('.wr-box textarea').fill('how much is a Nicaraguan passport');
  await wide.keyboard.press('Enter');
  await wide.locator(`${LAST} .wr-hers`).waitFor();
  await wide.waitForTimeout(600);
  await wide.screenshot({ path: `${SHOTS}/7-desk.png` });
  check(/passport[\s\S]*US\$/i.test(await wide.locator(`${LAST} .wr-hers`).innerText()) || /US\$[\s\S]*passport/i.test(await wide.locator(`${LAST} .wr-hers`).innerText()), 'in English on a computer, with the country in the question');

  if (process.env.ACCOUNT) {
    await page.goto(`${BASE}/login`);
    await page.locator('main input[name=email]').fill(process.env.ACCOUNT);
    await page.locator('main input[name=password]').fill(process.env.PASSWORD);
    await page.locator('main form button[type=submit]').last().click();
    await page.waitForURL((url) => !url.pathname.startsWith('/login'));
    await page.goto(`${BASE}/roxi/chat`);
    await page.locator('button.wr-clear, .wr-chips button').first().waitFor();
    await say('recordame pagar la luz mañana a las 5');
    await shot('8-reminder');
    await press('Sí');
    check(/Te aviso el/.test(await said()), 'a member says yes and the reminder is kept');
    await say('acordate que mi hija se llama Sofía');
    if (await page.locator(`${LAST} .wr-chips button`).count()) await press('Sí');
    await say('cómo se llama mi hija?');
    check(/Sofía/.test(await said()), 'and she remembers what they told her');
    await shot('9-memory');
  }
  check(errors.length === 0, `no errors in the page ${JSON.stringify(errors)}`);
  await browser.close();
  console.log(failed ? `${failed} FAILED` : 'all good');
  process.exit(failed ? 1 : 0);
})();
