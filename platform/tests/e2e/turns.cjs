/**
 * Browser check of "Reserva tu turno" (docs/TURNS.md): somebody makes their agenda by telling how they work, a stranger
 * without an account books from another telephone, changes the hour and gives it back, and the shop sees it all.
 *
 *   npx tsx --conditions=react-server tests/e2e/roxi-fourth-setup.ts > /tmp/roxi-fourth.json
 *   npx next start &
 *   WHO=/tmp/roxi-fourth.json SHOTS=/tmp/shots node tests/e2e/turns.cjs
 *
 * Without WHO only what needs no account is checked, which is what can be done on the live site.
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

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const fresh = async (options = PHONE) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    // Google's button does not load on a machine without a way out, and says so.
    page.on('console', (message) => { if (message.type() === 'error' && !/accounts\.google|gsi|ERR_|Failed to load resource/.test(message.text())) errors.push(message.text().slice(0, 200)); });
    page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)));
    return page;
  };
  const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  const stranger = await fresh();
  await stranger.goto(`${BASE}/turno`, { waitUntil: 'networkidle' });
  check(/Reserva tu turno/.test(await stranger.locator('h1').innerText()), 'the door opens without an account');
  check((await wide(stranger)) <= 0, 'and fits on a telephone');
  await stranger.screenshot({ path: `${SHOTS}/turno-puerta.png`, fullPage: true });
  check((await (await stranger.goto(`${BASE}/turno/no-existe-esta-agenda`)).status()) === 404, 'an agenda that does not exist is not found');
  await stranger.goto(`${BASE}/turno/t/AAAA2222BB`, { waitUntil: 'networkidle' });
  check(/ya no existe/.test(await stranger.locator('h1').innerText()), 'a slip that does not exist says so');
  await stranger.goto(`${BASE}/turno/agenda`);
  check(/login|register|entrar/.test(stranger.url()), 'the agenda of a shop asks who they are');

  if (who) {
    const signIn = async (page, email) => {
      await page.goto(`${BASE}/login`);
      await page.fill('input[name="email"]', email); await page.fill('input[name="password"]', who.password);
      await Promise.all([page.waitForURL((url) => !url.pathname.startsWith('/login')), page.click('form:has(input[name="password"]) button[type="submit"]')]);
    };
    const shop = await fresh();
    await signIn(shop, who.ana);
    await shop.goto(`${BASE}/turno/agenda`, { waitUntil: 'networkidle' });
    await shop.fill('textarea[name="said"]', 'Mi barbería se llama Don Chepe. Atiendo todos los días de 7 a 9 de la noche y cierro de 12 a 1. Corte 150, barba 80, corte y barba 200 una hora');
    await shop.click('.tn-tell button[type="submit"]');
    await shop.waitForSelector('.tn-tell .tn-say');
    const services = await shop.locator('input[name="service"]').evaluateAll((all) => all.map((one) => one.value));
    check(services.join('|') === 'Corte|Barba|Corte y barba', `she filled in what they said (${services.join(', ')})`);
    check((await shop.inputValue('input[name="name"]')) === 'Don Chepe' && (await shop.inputValue('input[name="to1"]')) === '21:00', 'with the name and the hours');
    check((await wide(shop)) <= 0, 'the sheet fits on a telephone');
    await shop.fill('input[name="corner"]', 'De la gasolinera, media cuadra al sur');
    await shop.screenshot({ path: `${SHOTS}/turno-hoja.png`, fullPage: true });
    const phone = shop.locator('.tn-sheet input[name="phone"]');
    if (await phone.count()) await phone.fill('+505 8888 1111');
    await shop.click('.tn-sheet button.is-main');
    await shop.waitForURL(/hecho=/);
    const shown = await shop.locator('.tn-url').innerText();
    const url = BASE + shown.slice(shown.indexOf('/turno'));
    check(/don-chepe/.test(url), `it has a link (${url})`);
    await shop.screenshot({ path: `${SHOTS}/turno-dia-vacio.png`, fullPage: true });

    // Somebody with nothing: no account, another telephone.
    await stranger.goto(url, { waitUntil: 'networkidle' });
    check(await stranger.locator('.tn-services label').count() === 3, 'a stranger sees what they offer');
    await stranger.locator('.tn-days label').nth(1).click();
    await stranger.locator('.tn-dial').scrollIntoViewIfNeeded();
    const box = await stranger.locator('.tn-dial').boundingBox();
    // Three o'clock is to the right.
    await stranger.mouse.click(box.x + box.width * 0.93, box.y + box.height / 2);
    const chosen = await stranger.locator('.tn-chosen').innerText();
    check(/a las (2|3):\d\d pm/.test(chosen), `the hand of the clock chooses the hour (${chosen})`);
    await stranger.locator('.tn-hours').scrollIntoViewIfNeeded();
    await stranger.waitForTimeout(700);
    await stranger.screenshot({ path: `${SHOTS}/turno-elegir.png`, fullPage: true });
    check((await wide(stranger)) <= 0, 'choosing fits on a telephone');
    await stranger.fill('input[name="who"]', 'Luis Ñurinda'); await stranger.fill('input[name="phone"]', '8765 4321'); await stranger.fill('input[name="ask"]', 'con navaja');
    await stranger.click('.tn-end button.is-main');
    await stranger.waitForURL(/\/turno\/t\//);
    await stranger.waitForTimeout(1900);
    check(/Este turno es tuyo/.test(await stranger.locator('h1').innerText()), 'and the slip is theirs');
    check(!/nueva/.test(stranger.url()), 'reading it again is not taking another');
    check(/Reservaste sin cuenta/.test(await stranger.locator('.tn').innerText()), 'and it says plainly that nobody will remind them');
    await stranger.screenshot({ path: `${SHOTS}/turno-ficha.png`, fullPage: true });
    const slip = stranger.url();
    const file = await stranger.evaluate(async (at) => { const answer = await fetch(at); return { type: answer.headers.get('content-type'), text: await answer.text() }; }, `${slip}/calendario`);
    check(/text\/calendar/.test(file.type) && /TRIGGER:-PT1H/.test(file.text) && /SUMMARY:Corte · Don Chepe/.test(file.text), 'it goes into the calendar, with its alarm');
    await stranger.goto(`${BASE}/turno`, { waitUntil: 'networkidle' });
    check(/Don Chepe/.test(await stranger.locator('.tn-mine').innerText()), 'this telephone remembers it');
    check(/Don Chepe/.test(await stranger.locator('.tn-near').innerText()), 'and the shop is on the list of who takes turns');
    await stranger.goto(url, { waitUntil: 'networkidle' });
    check((await stranger.inputValue('input[name="who"]')) === 'Luis Ñurinda', 'and their name, so that they do not write it again');

    // The shop.
    await shop.goto(`${BASE}/turno/agenda`, { waitUntil: 'networkidle' });
    await shop.locator('.tn-strip a').nth(1).click();
    await shop.waitForSelector('.tn-ticket');
    const ticket = await shop.locator('.tn-ticket').innerText();
    check(/Luis Ñurinda/.test(ticket) && /con navaja/.test(ticket), 'the shop sees who it is');
    check((await shop.locator('.tn-ticket a[href*="wa.me/50587654321"]').count()) > 0, 'and writes to them with the code of the country, which they did not write');
    await shop.screenshot({ path: `${SHOTS}/turno-dia.png`, fullPage: true });
    check((await wide(shop)) <= 0, 'the day fits on a telephone');
    // A number refused by mistake comes back.
    await shop.locator('.tn-ticket details summary').first().click(); await shop.click('.tn-ticket button:has-text("No recibir")');
    await shop.waitForURL(/hecho=refused/);
    await shop.locator('.tn-tools summary:has-text("Volver a recibir")').click(); await shop.click('.tn-tools button:has-text("Volver a recibir")');
    await shop.waitForURL(/hecho=accepted/);
    check((await shop.locator('.tn-tools summary:has-text("Volver a recibir")').count()) === 0, 'a number refused by mistake comes back');
    await shop.goto(`${BASE}/notifications`, { waitUntil: 'networkidle' });
    const told = await shop.locator('main').innerText();
    check(/Nuevo turno/.test(told) && !/Ñurinda/.test(told), 'it was told, without the name');

    // Changing it, and giving it back.
    await stranger.goto(slip, { waitUntil: 'networkidle' });
    await stranger.click('a[href*="cambia="]');
    await stranger.waitForSelector('.tn-pick');
    check((await stranger.locator('input[name="who"]').count()) === 0, 'changing the hour asks for nothing again');
    await stranger.locator('.tn-days label').nth(2).click();
    await stranger.locator('.tn-list label').nth(1).click();
    await stranger.click('.tn-end button.is-main');
    await stranger.waitForURL(/\/turno\/t\//);
    check(/Cambié la hora/.test(await stranger.locator('h1').innerText()) && stranger.url().startsWith(slip), 'the hour changes and the slip is the same');
    await stranger.click('.tn-drop summary'); await stranger.click('.tn-drop button');
    await stranger.waitForSelector('.tn-stamp');
    check(/Devolviste/.test(await stranger.locator('h1').innerText()), 'and they give it back');
    await stranger.waitForTimeout(400);
    await stranger.screenshot({ path: `${SHOTS}/turno-devuelta.png` });

    // By hand, late, closed, and paused.
    await shop.goto(`${BASE}/turno/agenda`, { waitUntil: 'networkidle' });
    const press = async (text) => { await shop.locator(`.tn-tools summary:has-text("${text}")`).first().click(); };
    await press('Anotar a alguien');
    const tomorrow = await shop.evaluate(() => new Date(Date.now() + 86_400_000).toLocaleDateString('sv-SE'));
    await shop.fill('form:has(input[name="hour"]) input[name="who"]', 'Doña Mirna'); await shop.fill('form:has(input[name="hour"]) input[name="day"]', tomorrow); await shop.fill('input[name="hour"]', '10:00');
    await shop.click('form:has(input[name="hour"]) button.is-main');
    await shop.waitForURL(/hecho=added/);
    check(/Doña Mirna/.test(await shop.locator('.tn-rail').innerText()), 'the shop writes somebody down by hand');
    await press('Cerrar un rato');
    await shop.click('form:has(input[name="from"]) button.is-main');
    await shop.waitForURL(/hecho=closed/);
    check(/Cerrado/.test(await shop.locator('.tn-rail').innerText()), 'and closes for a while');
    await stranger.goto(url, { waitUntil: 'networkidle' });
    await stranger.locator('.tn-days label').nth(1).click();
    const hours = await stranger.locator('.tn-list').innerText();
    check(!/10:00 am/.test(hours) && !/2:00 pm|2:40 pm|3:20 pm/.test(hours), 'and nobody else can take those hours');
    await shop.screenshot({ path: `${SHOTS}/turno-dia-lleno.png`, fullPage: true });
    await shop.goto(`${BASE}/turno/agenda/cartel`, { waitUntil: 'networkidle' });
    await shop.screenshot({ path: `${SHOTS}/turno-cartel.png` });
    await shop.goto(`${BASE}/turno/agenda`, { waitUntil: 'networkidle' });
    await shop.locator('.tn-tools summary:has-text("Dejar de dar turnos")').click(); await shop.click('.tn-tools form:has(input[name="open"]) button');
    await shop.waitForURL(/hecho=paused/);
    await stranger.goto(url, { waitUntil: 'networkidle' });
    check((await stranger.locator('.tn-pick').count()) === 0 && /no está dando turnos/.test(await stranger.locator('.tn').innerText()), 'paused, nobody books, and it says so');
    await shop.click('form.tn-say button'); await shop.waitForURL(/hecho=reopened/);
    // Somebody plays jokes: only with an account.
    await shop.locator('.tn-tools summary:has-text("Pedir cuenta")').click(); await shop.click('.tn-tools form:has(input[name="on"]) button');
    await shop.waitForURL(/hecho=known/);
    await stranger.goto(url, { waitUntil: 'networkidle' });
    check((await stranger.locator('.tn-pick').count()) === 0 && (await stranger.locator('a[href*="/register?next=/turno/"]').count()) === 1, 'the shop can ask for an account, and then the door says so');
    await shop.locator('.tn-tools summary:has-text("Que reserve cualquiera")').click(); await shop.click('.tn-tools form:has(input[name="on"]) button');
    await shop.waitForURL(/hecho=anyone/);
    await shop.goto(`${BASE}/mi-negocio`, { waitUntil: 'networkidle' });
    check((await shop.locator('a[href="/turno/agenda"]').count()) > 0, 'and it is in "Mi negocio"');
    await shop.goto(`${BASE}/turno/agenda?hacer`, { waitUntil: 'networkidle' });
    check((await shop.inputValue('input[name="name"]')) === 'Don Chepe' && (await shop.locator('input[name="service"]').count()) === 3, 'the sheet opens with what they had');
    const light = await fresh({ ...PHONE, colorScheme: 'light' });
    await light.context().addCookies([{ name: 'yav_theme', value: 'light', url: BASE }]);
    await light.goto(url, { waitUntil: 'networkidle' });
    await light.locator('.tn-list label').nth(1).click(); await light.waitForTimeout(700);
    await light.screenshot({ path: `${SHOTS}/turno-claro.png`, fullPage: true });
    const desk = await fresh({ viewport: { width: 1280, height: 900 }, locale: 'es-NI', timezoneId: 'America/Managua' });
    await desk.goto(url, { waitUntil: 'networkidle' });
    await desk.screenshot({ path: `${SHOTS}/turno-computadora.png`, fullPage: true });
  }
  check(errors.length === 0, `no errors on the pages ${JSON.stringify(errors.slice(0, 3))}`);
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
