/**
 * Browser check of "Compremos juntos" (docs/TOGETHER.md): what a visitor sees, how the sack fills while somebody writes and
 * chooses, and two neighbours who complete one between them.
 *
 *   npx tsx --conditions=react-server tests/e2e/roxi-fourth-setup.ts > /tmp/who.json   (a LOCAL database only)
 *   WHO=/tmp/who.json BASE=http://localhost:3000 SHOTS=/tmp/together node tests/e2e/together.cjs
 *
 * Without WHO it only looks, and changes nothing: that is how it is run against the live site.
 */
const { chromium } = require('playwright');
const { mkdirSync, readFileSync } = require('node:fs');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/together';
const who = process.env.WHO ? JSON.parse(readFileSync(process.env.WHO, 'utf8')) : null;
let wrong = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'BAD '} ${what}`); if (!ok) wrong += 1; };

(async () => {
  mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const errors = [];
  const open = async (more = {}) => { const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-NI', ...more })).newPage(); page.on('pageerror', (error) => errors.push(error.message)); return page; };
  const enter = async (page, email, next) => { await page.goto(`${BASE}/login?next=${encodeURIComponent(next)}`); await page.locator('input[name="email"], input[name="identifier"]').first().fill(email); await page.locator('input[name="password"]').first().fill(who.password); await page.locator('button[type="submit"]').last().click(); await page.waitForURL(`**${next}*`); };
  const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });

  const page = await open();
  await page.goto(`${BASE}/juntos`);
  check((await page.locator('h1').innerText()) === 'Compremos juntos' && await fits(page), 'the page explains itself, on a telephone');
  check(await page.locator('.jt-part a[href^="/register"]').isVisible() && (await page.locator('#nuevo').count()) === 0, 'whoever has no account is told what it takes');
  check(!/\+\d{8}/.test(await page.locator('.jt').innerText()) && (await page.locator('.jt a[href*="wa.me/"]').count()) === 0, 'and sees nobody\'s telephone');
  await shot(page, '1-visitor');
  const wide = await open({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  await wide.goto(`${BASE}/juntos`); await shot(wide, '2-computer');
  await page.goto(`${BASE}/roxi/chat`);
  await page.locator('.wr-box textarea').waitFor();
  await page.waitForTimeout(400);
  await page.locator('.wr-box textarea').fill('quiero comprar un quintal de frijoles rojos entre 10, cuesta 2600');
  await page.locator('.wr-box textarea').press('Enter');
  const link = page.locator('a[href^="/juntos#"]').last();
  await link.waitFor();
  check(/10 libras y pone 260/.test(await page.locator('.wr-log, .wr, main').first().innerText()), 'Roxi prepares it and says what each one gets and pays');
  check((await link.getAttribute('href')) === '/juntos#t=Un+quintal+de+frijoles+rojos&p=2600&n=10', 'and what she prepared stays on the telephone');

  if (who) {
    const [ana, rosa] = [await open(), await open()];
    await enter(ana, who.ana, '/juntos');
    await ana.goto(`${BASE}/juntos#t=Un+quintal+de+arroz&p=1800&n=4`); await ana.reload();
    await ana.locator('#nuevo').waitFor({ state: 'visible' });
    check((await ana.locator('input[name=title]').inputValue()) === 'Un quintal de arroz', 'what Roxi prepared is in the form');
    await ana.locator('#nuevo input[name=mine]').fill('2');
    check(/25 libras por C\$450/.test(await ana.locator('.jt-plan').innerText()) && /2 partes/.test(await ana.locator('.jt-plan').innerText()), 'the sack shows what each part is while she writes');
    await shot(ana, '3-form');
    const phone = async (at, number) => { const box = at.locator('input[name=phone]').first(); if (await box.count()) await box.fill(number); };
    await phone(ana.locator('#nuevo'), '+50588881111');
    await ana.locator('#nuevo button[type=submit]').click();
    await ana.waitForURL('**/juntos?done=put*');
    await ana.waitForTimeout(500);
    check(await ana.locator('#dicho').evaluate((one) => { const { top, bottom } = one.getBoundingClientRect(); return top >= 0 && bottom <= innerHeight; }), 'she is taken to what came of it');
    const hers = ana.locator('.jt-card', { hasText: 'Un quintal de arroz' }).first();
    const id = await hers.getAttribute('id');
    check(/Sale a C\$18 la libra\. En la tienda anda por C\$22\.14 la libra \(INIDE, .+\)\. Te ahorras unos C\$103 en cada parte\./.test(await hers.innerText()), 'it is put next to the official price');
    check(await hers.locator('a[href^="https://wa.me/?text="]').isVisible(), 'she can pass it on by WhatsApp');
    await enter(rosa, who.rosa, '/juntos');
    const card = rosa.locator(`[id="${id}"]`);
    await card.locator('input[type=range]').focus();
    await rosa.keyboard.press('ArrowRight');
    check(/2 partes: 50 libras por C\$900/.test(await card.locator('output').innerText()), 'choosing says what she takes home and what she pays');
    await shot(rosa, '4-choose');
    await phone(card, '+50588882222');
    await card.locator('.jt-send button').click();
    await rosa.waitForURL('**done=complete*');
    check(await rosa.locator(`[id="${id}"] .jt-agree`).isVisible(), 'with her it is complete, and they are told to agree');
    await shot(rosa, '5-complete');
    await ana.goto(`${BASE}/juntos`);
    check(/50588882222|wa\.me/.test(await hers.locator('.jt-people a').getAttribute('href')) && await fits(ana), 'whoever began it can write to each one');
    await shot(ana, '6-hers');
    await hers.locator('form', { has: ana.locator('input[value=done]') }).locator('button').click();
    await ana.waitForURL('**done=done');
    check(/Ya se compró/.test(await hers.innerText()), 'and says when it is bought');
    await ana.goto(`${BASE}/notifications`);
    check(/Completo: Un quintal/.test(await ana.locator('main').innerText()), 'it is among her notices');
  }
  check(errors.length === 0, `no errors on any page ${errors.join(' | ')}`);
  await browser.close();
  console.log(wrong ? `${wrong} wrong` : 'all good');
  process.exit(wrong ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
