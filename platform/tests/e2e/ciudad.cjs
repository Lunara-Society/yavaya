/**
 * The city by night (docs/LOOK.md), as somebody uses it on a phone: a place and back, their zone, the one box, the walk, publishing
 * and coming back from signing in. It only reads, so it can be run on the live site, where the link of "Seeing it first" shows it.
 *
 *   BASE=http://localhost:3000 [SIGN_IN=email:password] [SHOTS=dir] node tests/e2e/ciudad.cjs
 */
const { chromium } = require('playwright');
const [BASE, SHOTS] = [process.env.BASE || 'http://localhost:3000', process.env.SHOTS];
let failed = 0;
const check = (what, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `  (${more})` : ''}`); if (!ok) failed += 1; };
const at = (page) => new URL(page.url()).pathname;

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const errors = [];
  /** A phone of its own each time, that has opened the link. */
  const visit = async (path = '/', more = {}) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', ...more });
    await context.addCookies([{ name: 'yav_mirar', value: 'ciudad', url: BASE }]);
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(BASE + path, { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    return page;
  };
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/ciudad-${name}.png` }); };
  const write = async (page, words, answer) => { await page.locator('#cy-q').tap(); await page.locator('#cy-q').fill(''); await page.locator('#cy-q').pressSequentially(words, { delay: 20 }); await page.locator(answer).first().waitFor({ timeout: 15_000 }); };

  {
    const page = await visit();
    await shot(page, '1-inicio');
    await page.locator('.cy-places li[data-house="work"] .cy-tag').tap();
    await page.waitForURL('**/work');
    check('a place of the city opens its page, with its building and its name', await page.locator('.cy-head strong').isVisible());
    await page.goBack(); await page.waitForTimeout(900);
    check('back is the same city, and nothing stays lit', at(page) === '/' && (await page.locator('.is-going').count()) === 0);
    await page.evaluate(() => scrollTo(0, 1100)); await page.waitForTimeout(300);
    await page.locator('.cy-all a').nth(7).tap(); await page.waitForTimeout(2000); await page.goBack(); await page.waitForTimeout(1200);
    check('back from the list is at the same height', Math.abs((await page.evaluate(() => scrollY)) - 1100) < 160);
    await page.context().close();
  }
  {
    const page = await visit();
    await page.locator('.pz-place .locbar-chip').tap();
    await page.locator('.locbar-panel .place-picker input[type="text"]').fill('Masaya');
    await page.locator('.locbar-panel [role="option"]').nth(1).tap();
    await page.waitForFunction(() => /Masaya/.test(document.querySelector('.pz-place .locbar-name')?.textContent ?? ''));
    check('the zone they choose is in the header', true);
    await page.context().close();
  }
  {
    const page = await visit();
    await write(page, 'plomero', '.cy-door');
    await shot(page, '2-plomero');
    await page.locator('.cy-door').first().tap(); await page.waitForURL('**/services?cat=home_repairs**');
    check('"plomero" leads to the repairs of Servicios', true);
    await page.goBack(); await page.waitForTimeout(900);
    await write(page, 'hazme un recibo de 500 córdobas', '.cy-sheet a[href*="#di="]');
    await page.locator('.cy-sheet a[href*="#di="]').first().tap(); await page.waitForURL('**/roxi/chat**'); await page.waitForTimeout(3000);
    check('what Roxi does with them goes on in her page, with what they wrote', /recibo de 500/.test(await page.locator('main').innerText()));
    await shot(page, '3-recibo');
    await page.goto(`${BASE}/`, { waitUntil: 'load' }); await page.waitForTimeout(700);
    await write(page, 'huele a gas', '.cy-calls a');
    check('danger has telephones to call, and nothing for sale beside them', (await page.locator('.cy-calls a[href^="tel:"]').count()) > 0 && (await page.locator('.cy-found, .cy-door').count()) === 0);
    await shot(page, '4-peligro');
    await page.context().close();
  }
  {
    const page = await visit();
    await page.locator('.is-explore').tap(); await page.waitForTimeout(1500);
    check('the walk fills the screen, and what is behind it waits', await page.evaluate(() => { const city = document.getElementById('ciudad'); return city.getAttribute('role') === 'dialog' && Math.round(city.getBoundingClientRect().height) >= innerHeight - 1; }));
    await page.mouse.move(200, 400); await page.mouse.down(); for (let i = 1; i <= 10; i += 1) await page.mouse.move(200 - i * 12, 400 + i * 2); await page.mouse.up(); await page.waitForTimeout(600);
    check('a drag opens nothing', at(page) === '/' && (await page.locator('.cy-card').count()) === 0);
    await page.locator('.cy-row button', { hasText: 'Comunidad' }).tap(); await page.waitForTimeout(1600);
    await shot(page, '5-comunidad');
    check('a place rises with what can be done in it', (await page.locator('.cy-card a').count()) >= 2);
    await page.goBack(); await page.waitForTimeout(900);
    check("the telephone's own back leaves the walk and stays in the page", at(page) === '/' && (await page.locator('#ciudad[role="dialog"]').count()) === 0);
    await page.context().close();
  }
  {
    const page = await visit();
    await page.locator('.pz-dock .is-main').tap(); await page.waitForURL('**/publicar');
    await page.locator('main a[href$="/services/new"]').first().tap(); await page.waitForURL('**/login**');
    check('without an account it asks them in, and knows where they were going', decodeURIComponent(page.url()).includes('/services/new'));
    if (process.env.SIGN_IN) {
      const [email, ...password] = process.env.SIGN_IN.split(':');
      await page.fill('input[name=email]', email); await page.fill('input[name=password]', password.join(':'));
      await page.locator('form:has(input[name=password]) button[type=submit]').first().tap(); await page.waitForURL('**/services/new**', { timeout: 60_000 });
      check('and takes them there', true);
    }
    await page.context().close();
  }
  {
    const page = await visit('/', { reducedMotion: 'reduce' });
    await page.waitForTimeout(1500);
    check('whoever asked for less movement has a still city', (await page.locator('.cy-life.is-on').count()) === 0);
    await page.context().close();
  }
  {
    const page = await visit('/en', { locale: 'en-US' });
    check('and it speaks English', /Explore/.test(await page.locator('h1').innerText()));
    await page.context().close();
  }
  check('no page broke', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all well');
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
