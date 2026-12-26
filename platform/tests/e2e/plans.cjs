/**
 * Browser check of "Planes para negocios" (docs/PLANS-BUSINESS.md): a business without an account reads the prices and asks; whoever
 * looks after the businesses writes it down as signed, publishes it, notes what was delivered and receives a month; and the business
 * sees all of it on its own page, and says that it goes on.
 *
 *   npx tsx --conditions=react-server tests/e2e/roxi-fourth-setup.ts > /tmp/roxi-fourth.json
 *   npx next start &
 *   WHO=/tmp/roxi-fourth.json SHOTS=/tmp/shots node tests/e2e/plans.cjs
 *
 * The founder of WHO may see the list. Without WHO nothing is sent, which is what can be done on the live site.
 */
const { chromium } = require('playwright');
const fs = require('node:fs');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
const who = process.env.WHO ? JSON.parse(fs.readFileSync(process.env.WHO, 'utf8')) : null;
fs.mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };
const PHONE = { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua' };
const DESK = { viewport: { width: 1366, height: 900 }, locale: 'es-NI', timezoneId: 'America/Managua' };

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const fresh = async (options = PHONE, cookies = []) => {
    const context = await browser.newContext(options);
    if (cookies.length) await context.addCookies(cookies.map(([name, value]) => ({ name, value, url: BASE })));
    const page = await context.newPage();
    page.on('console', (message) => { if (message.type() === 'error' && !/accounts\.google|gsi|FedCM|accounts list is empty|identity provider|ERR_|Failed to load resource/i.test(message.text())) errors.push(message.text().slice(0, 200)); });
    page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)));
    return page;
  };
  const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  const first = (page) => page.locator('h1').first().innerText();

  const shop = await fresh();
  await shop.goto(`${BASE}/planes`, { waitUntil: 'networkidle' });
  const said = await shop.locator('article').innerText();
  check(/30 días gratis/.test(said) && /C\$\s?490/.test(said), 'the promotion and its price are the first thing');
  check(/Quedan \d+ de 50 lugares/.test(said), 'how many places are left is the real number');
  check(/C\$\s?790/.test(said) && !/1,490/.test(said), 'the normal price is there, and no plan that is not approved');
  check((await wide(shop)) <= 0, 'it fits on a telephone');
  await shot(shop, 'planes');
  const leaf = shop.locator('.pl-leaf.is-now');
  const [before, tear] = [await leaf.innerText(), shop.locator('.pl-alma > button')];
  await tear.click();
  await shop.waitForTimeout(250);
  await shop.locator('.pl-alma').screenshot({ path: `${SHOTS}/planes-arranca.png` });
  await shop.waitForTimeout(800);
  check((await leaf.innerText()) !== before && /Día 3/.test(await leaf.innerText()), 'a leaf of the almanac is torn off');
  const box = await leaf.boundingBox();
  await shop.mouse.move(box.x + 100, box.y + 80); await shop.mouse.down(); await shop.mouse.move(box.x + 100, box.y + 160, { steps: 5 }); await shop.mouse.up();
  check(/Día 10/.test(await leaf.innerText()), 'pulling it down tears it too');
  for (let i = 0; i < 3; i += 1) await tear.click();
  check(/Día 30/.test(await leaf.innerText()) && /primer día/.test(await tear.innerText()), 'and it ends on the last free day');

  for (const [name, options, cookies] of [['planes-claro', PHONE, [['yav_theme', 'light']]], ['planes-compu', DESK, []], ['planes-compu-claro', DESK, [['yav_theme', 'light']]], ['planes-en', PHONE, [['yav_locale', 'en']]]]) {
    const page = await fresh(options, cookies);
    await page.goto(`${BASE}/planes`, { waitUntil: 'networkidle' });
    check((await wide(page)) <= 0, `${name} fits`);
    await shot(page, name);
  }
  const terms = await fresh();
  await terms.goto(`${BASE}/planes/condiciones`, { waitUntil: 'networkidle' });
  check((await terms.locator('.is-terms ol > li').count()) === 12, 'the conditions have their twelve parts');
  await shot(terms, 'planes-condiciones');
  await terms.emulateMedia({ media: 'print' });
  await terms.pdf({ path: `${SHOTS}/planes-condiciones.pdf`, format: 'Letter', preferCSSPageSize: true }).catch(() => {});
  await terms.emulateMedia({ media: 'screen' });
  await terms.goto(`${BASE}/planes/mi/AAAA2222BB`, { waitUntil: 'networkidle' });
  check(/ya no existe/.test(await first(terms)), 'an address that does not exist says so');
  const closed = await terms.goto(`${BASE}/admin/planes`);
  check(/login|register/.test(terms.url()) || closed.status() === 404, 'the list of the team asks who they are');
  const store = await fresh();
  await store.goto(`${BASE}/planes?tienda=google`, { waitUntil: 'networkidle' }).catch(() => {});

  if (who) {
    const name = `Comedor Doña Mirna ${Date.now() % 10000}`;
    await shop.goto(`${BASE}/planes#empezar`, { waitUntil: 'networkidle' });
    const fields = { name, what: 'Almuerzos, y nacatamales los sábados', town: 'Masaya', person: 'Mirna Ruiz', phone: '123' };
    for (const [field, value] of Object.entries(fields)) await shop.fill(`.pl-form [name="${field}"]`, value);
    await shop.click('.pl-form button[type="submit"]');
    await shop.waitForSelector('.pl-form [role="alert"]');
    check(/8 números/.test(await shop.locator('.pl-form [role="alert"]').innerText()), 'a telephone that is wrong is said');
    check((await shop.inputValue('.pl-form [name="name"]')) === name, 'and what was typed stays');
    await shop.fill('.pl-form [name="phone"]', `8${String(Date.now()).slice(-7)}`);
    await shop.click('.pl-form button[type="submit"]');
    await shop.waitForURL(/\/planes\/mi\//);
    const mine = shop.url().split('?')[0];
    check(/Ya tenemos tus datos/.test(await first(shop)) && (await shop.locator('.pl-who').innerText()) === name, 'the business gets its own page');
    await shot(shop, 'plan-pedido');

    const host = await fresh();
    await host.goto(`${BASE}/login`);
    await host.fill('input[name="email"]', who.founder); await host.fill('input[name="password"]', who.password);
    await Promise.all([host.waitForURL((url) => !url.pathname.startsWith('/login')), host.click('form:has(input[name="password"]) button[type="submit"]')]);
    await host.goto(`${BASE}/admin/planes`, { waitUntil: 'networkidle' });
    const card = () => host.locator('.pl-client', { has: host.locator('h3', { hasText: name }) });
    check((await card().count()) === 1 && /Mirna Ruiz/.test(await card().innerText()), 'the team sees who asked, with the name');
    await shot(host, 'lista-pide');
    const press = async (selector) => { await Promise.all([host.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => {}), card().locator(selector).first().click()]); await host.waitForTimeout(300); };
    await press('form:has(select[name="plan"]) button[type="submit"]');
    check(/precio quedó fijo/.test(await card().locator('.pl-say').innerText()), 'signed: the price is fixed');
    await card().locator('[name="link"]').fill(`${BASE}/mercadito`);
    await press('form:has([name="link"]) button[type="submit"]');
    check(/Día 1 de 30/.test(await card().innerText()), 'published: the thirty days begin');
    const message = decodeURIComponent(await card().locator('.pl-do a.is-main').getAttribute('href'));
    check(/gratis, hasta el/.test(message) && message.includes(mine) && !/undefined|\{/.test(message), 'the message of that day has their dates and their page');
    for (const kind of ['image', 'image', 'video']) await press(`.pl-work form:has(input[value="${kind}"]) button:not(.is-quiet)`);
    check(/2 de 4/.test(await card().innerText()), 'what was delivered is counted');
    await shot(host, 'lista');

    await shop.goto(mine, { waitUntil: 'networkidle' });
    check(/Día 1 de 30/.test(await first(shop)) && /2 de 4/.test(await shop.locator('article').innerText()), 'and the business sees the same');
    check((await wide(shop)) <= 0, 'its page fits');
    await shot(shop, 'plan-gratis');
    check((await shop.locator('.pl-ask .is-main').isVisible()) === false, 'nobody is pressed for an answer on the first day');
    await shop.locator('.pl-leave > summary').first().click();
    await shop.click('.pl-ask .is-main');
    await shop.waitForSelector('.pl-said');
    check(/Dijiste que sí/.test(await shop.locator('.pl-said').innerText()), 'it says that it goes on');

    await host.goto(`${BASE}/admin/planes`, { waitUntil: 'networkidle' });
    check(/Dijo que sí/.test(await card().innerText()), 'the team sees the yes');
    await card().locator('details > summary').last().scrollIntoViewIfNeeded();
    await card().locator(':scope > details > summary').last().click();
    await shot(host, 'lista-mas');
    await press('form:has(select[name="method"]) button[type="submit"]');
    check(/Recibo \d+ hecho/.test(await card().locator('.pl-say').innerText()), 'a month is received, with the number of its receipt');
    await shop.goto(mine, { waitUntil: 'networkidle' });
    check(/al día/.test(await first(shop)) && /Recibo \d+/.test(await shop.locator('.pl-receipts').innerText()), 'and the business has its receipt');
    await shot(shop, 'plan-pagado');
    const desk = await fresh(DESK, [['yav_theme', 'light']]);
    await desk.goto(mine, { waitUntil: 'networkidle' });
    await shot(desk, 'plan-compu');
    await shop.click('.pl-leave summary'); await shop.click('.pl-leave button');
    await shop.waitForSelector('.pl-said');
    check(/Pediste cancelar/.test(await shop.locator('.pl-said').innerText()), 'it can cancel by itself');
    await host.goto(`${BASE}/admin/planes`, { waitUntil: 'networkidle' });
    check(/Quiere cancelar/.test(await card().innerText()), 'and the team is told to give back what is missing');
    await host.goto(`${BASE}/mi-negocio`, { waitUntil: 'networkidle' });
    check((await host.locator('main a[href="/planes"]').count()) === 1, 'Mi negocio leads to the plans');
    await host.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
    check((await host.locator('a[href^="/admin/planes"]').count()) >= 1, 'and the panel to the list');
  }
  check(errors.length === 0, `no errors on the pages${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})();
