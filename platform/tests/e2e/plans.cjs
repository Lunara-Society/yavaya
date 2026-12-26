/**
 * Browser check of "Planes para negocios" (docs/PLANS-BUSINESS.md): a business without an account reads the prices, agrees and registers
 * its card; whoever looks after the businesses publishes its page and notes what was delivered; and the business sees when it is
 * charged, its receipt, a card that did not go through, and cancels by itself.
 *
 *   npx tsx --conditions=react-server tests/e2e/roxi-fourth-setup.ts > /tmp/roxi-fourth.json
 *   (the server with tests/e2e/fake-stripe.cjs, as its first lines say)
 *   WHO=/tmp/roxi-fourth.json FAKE_STRIPE=/tmp/fake-stripe.json SHOTS=/tmp/shots node tests/e2e/plans.cjs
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
  check(/Hoy pagas C\$\s?0/.test(said) && /a tu tarjeta, hasta que canceles/.test(said), 'that a card is charged by itself later is said beside the price');
  check(!/Nada se cobra solo|sin tarjeta y|no das tarjeta/i.test(said), 'and nothing says the opposite');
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
    const FAKE = process.env.FAKE_STRIPE;
    const fake = (change) => { const all = JSON.parse(fs.readFileSync(FAKE, 'utf8')); change(all); fs.writeFileSync(FAKE, JSON.stringify(all)); return all; };
    const name = `Comedor Doña Mirna ${Date.now() % 10000}`;
    await shop.goto(`${BASE}/planes#empezar`, { waitUntil: 'networkidle' });
    const fields = { name, what: 'Almuerzos, y nacatamales los sábados', town: 'Masaya', person: 'Mirna Ruiz', phone: '123' };
    for (const [field, value] of Object.entries(fields)) await shop.fill(`.pl-form [name="${field}"]`, value);
    await shop.click('.pl-form button[type="submit"]');
    check((await shop.locator('.pl-form [name="agree"]').evaluate((box) => box.validity.valueMissing)) && shop.url().includes('/planes#'), 'without agreeing nothing is sent');
    check(/se cobrarán C\$\s?490 cada mes a mi tarjeta, hasta que yo cancele/.test(await shop.locator('.pl-form').innerText()), 'what they agree to is written there');
    await shop.check('.pl-form [name="agree"]');
    await shop.locator('.pl-start').screenshot({ path: `${SHOTS}/planes-acuerdo.png` });
    await shop.click('.pl-form button[type="submit"]');
    await shop.waitForSelector('.pl-form [role="alert"]');
    check(/8 números/.test(await shop.locator('.pl-form [role="alert"]').innerText()), 'a telephone that is wrong is said');
    check((await shop.inputValue('.pl-form [name="name"]')) === name, 'and what was typed stays');
    await shop.fill('.pl-form [name="phone"]', `8${String(Date.now()).slice(-7)}`);
    if (!(await shop.isChecked('.pl-form [name="agree"]'))) await shop.check('.pl-form [name="agree"]');
    await shop.click('.pl-form button[type="submit"]');
    await shop.waitForURL(/stripe=cs_live_/);
    const session = new URL(shop.url()).searchParams.get('stripe');
    check(true, 'and it goes on to the page of the card');
    const { back } = fake(() => {}).sessions[session];
    const mine = back.split('?')[0];
    await shop.goto(mine, { waitUntil: 'networkidle' });
    check(/Falta un paso/.test(await first(shop)) && (await shop.locator('.pl-who').innerText()) === name, 'who went away half way finds the step that is left');
    await shot(shop, 'plan-falta');
    const sub = `sub_${session.slice(8)}`;
    fake((all) => { Object.assign(all.sessions[session], { status: 'complete', subscription: sub }); all.subs[sub] = { status: 'trialing', cancel_at_period_end: false }; });
    await shop.goto(back, { waitUntil: 'networkidle' });
    check(/haciendo tu página/.test(await first(shop)) && /quedó registrada y hoy no se cobró nada/.test(await shop.locator('article').innerText()), 'the card is registered, and nothing was charged');
    await shot(shop, 'plan-registrado');

    const host = await fresh();
    await host.goto(`${BASE}/login`);
    await host.fill('input[name="email"]', who.founder); await host.fill('input[name="password"]', who.password);
    await Promise.all([host.waitForURL((url) => !url.pathname.startsWith('/login')), host.click('form:has(input[name="password"]) button[type="submit"]')]);
    await host.goto(`${BASE}/admin/planes`, { waitUntil: 'networkidle' });
    const card = () => host.locator('.pl-client', { has: host.locator('h3', { hasText: name }) });
    check((await card().count()) === 1 && /Mirna Ruiz/.test(await card().innerText()) && /Hacer su página/.test(await card().innerText()), 'the team sees who it is, and that its page has to be made');
    await shot(host, 'lista-registrado');
    const press = async (selector) => { await Promise.all([host.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => {}), card().locator(selector).first().click()]); await host.waitForTimeout(300); };
    await card().locator('[name="link"]').fill(`${BASE}/mercadito`);
    await press('form:has([name="link"]) button[type="submit"]');
    check(/Día 1 de 30/.test(await card().innerText()) && /Se cobra solo el/.test(await card().innerText()), 'published: the thirty days begin, and the day of the charge is there');
    check(fake(() => {}).subs[sub].trial_end > Date.now() / 1000 + 29 * 86_400, 'and the first charge was moved to the day after them');
    const message = decodeURIComponent(await card().locator('.pl-do a.is-main').getAttribute('href'));
    check(/gratis, hasta el/.test(message) && /se cobran C\$\s?490/.test(message) && message.includes(mine) && !/undefined|\{/.test(message), 'the message of that day has their dates, the charge and their page');
    for (const kind of ['image', 'image', 'video']) await press(`.pl-work form:has(input[value="${kind}"]) button:not(.is-quiet)`);
    check(/2 de 4/.test(await card().innerText()), 'what was delivered is counted');
    await shot(host, 'lista');

    await shop.goto(mine, { waitUntil: 'networkidle' });
    check(/Día 1 de 30/.test(await first(shop)) && /se cobra tu primer mes/.test(await shop.locator('header').last().innerText()), 'the business sees the day of its first charge');
    check((await wide(shop)) <= 0, 'its page fits');
    await shot(shop, 'plan-gratis');
    await shop.locator('.pl-leave > summary').first().click();
    await shop.locator('.pl-leave button').click();
    await shop.waitForSelector('.pl-said');
    check(/No se va a cobrar nada/.test(await shop.locator('.pl-said').innerText()) && fake(() => {}).subs[sub].cancel_at_period_end === true, 'it cancels by itself, and the charge is stopped where it is made');
    await shot(shop, 'plan-cancelado');
    await Promise.all([shop.waitForNavigation({ waitUntil: 'networkidle' }).catch(() => {}), shop.locator('.pl-ask button').first().click()]);
    await shop.waitForTimeout(400);
    check(fake(() => {}).subs[sub].cancel_at_period_end === false, 'and it can go back on it');

    // The month is charged, and the next one does not go through: what the clock does, done here by hand.
    const { execSync } = require('node:child_process');
    const at = (days) => Math.floor(Date.now() / 1000) + days * 86_400;
    const clock = () => execSync('npx tsx --conditions=react-server src/server/jobs/run.ts plans-upkeep', { stdio: 'pipe', env: { ...process.env, NODE_OPTIONS: `--require ${process.cwd()}/tests/e2e/fake-stripe.cjs`, STRIPE_SECRET_KEY: 'sk_live_standin' } }).toString();
    const due = () => execSync(`psql "${process.env.DATABASE_URL}" -c "update business_clients set charge_on = current_date - 1 where card_subscription = '${sub}'"`);
    const bill = (status) => fake((all) => { all.subs[sub].status = status === 'paid' ? 'active' : 'past_due'; all.bills[sub] = { status, amount_paid: status === 'paid' ? 49_000 : 0, hosted_invoice_url: 'https://invoice.stripe.com/i/standin', lines: { data: [{ period: { start: at(status === 'paid' ? 0 : 31), end: at(status === 'paid' ? 31 : 61) } }] } }; });
    if (process.env.DATABASE_URL) {
      due(); bill('paid'); console.log(`     ${clock().trim().split('\n').at(-1)}`);
      await shop.goto(mine, { waitUntil: 'networkidle' });
      check(/al día/.test(await first(shop)) && /Recibo \d+[\s\S]*Con tarjeta/.test(await shop.locator('.pl-receipts').innerText()), 'a month that was charged has its receipt');
      await shot(shop, 'plan-pagado');
      due(); bill('open'); console.log(`     ${clock().trim().split('\n').at(-1)}`);
      await shop.goto(mine, { waitUntil: 'networkidle' });
      check(/no pasó/.test(await first(shop)) && (await shop.locator('a[href="https://invoice.stripe.com/i/standin"]').count()) === 1, 'one that did not go through says so, and can be paid with another card');
      await shot(shop, 'plan-no-paso');
      await host.goto(`${BASE}/admin/planes`, { waitUntil: 'networkidle' });
      check(/Su tarjeta no pasó/.test(await card().innerText()), 'and the team knows it');
      await shot(host, 'lista-no-paso');
    }
    const desk = await fresh(DESK, [['yav_theme', 'light']]);
    await desk.goto(mine, { waitUntil: 'networkidle' });
    await shot(desk, 'plan-compu');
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
