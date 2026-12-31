/**
 * Browser check of Roxi's fourth round: the brain (with a stand-in for the AI, made here), what things cost, what the shopping
 * list will cost, and arriving well with two people.
 *
 *   npx tsx --conditions=react-server tests/e2e/roxi-fourth-setup.ts > /tmp/roxi-fourth.json
 *   PRIMARY_ADMIN_EMAIL=<founder of that file> ROXI_MIND_URL=http://127.0.0.1:8099/ npx next start &
 *   WHO=/tmp/roxi-fourth.json SHOTS=/tmp/shots node tests/e2e/roxi-fourth.cjs
 *
 * Without WHO only what needs no account is checked, which is what can be done on the live site.
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const http = require('node:http');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
const who = process.env.WHO ? JSON.parse(fs.readFileSync(process.env.WHO, 'utf8')) : null;
fs.mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };
const LAST = '.wr-turn.is-last';

const asked = [];
/** What the AI would say, by what it is asked. */
const says = (messages) => {
  const last = messages.at(-1).content;
  const text = typeof last === 'string' ? last : last.find(({ type }) => type === 'text')?.text ?? '';
  if (Array.isArray(last)) return 'Es una factura de luz. Tienes que pagar C$ 1,436.15 antes del 30 de diciembre.\n- Dice que hay dos facturas pendientes.';
  if (/color/.test(text)) return 'Azul';
  if (/llueve/.test(text)) return 'Porque el agua sube con el calor, se junta en las nubes y cae cuando pesa mucho.';
  if (/pastel de cumple/.test(text)) return 'HACER: recuérdame el pastel de cumpleaños mañana a las 5 de la tarde';
  return 'Claro.\n- Una idea.\n- Otra idea.';
};
const standIn = http.createServer((request, response) => {
  let body = '';
  request.on('data', (part) => { body += part; }).on('end', () => { const { messages } = JSON.parse(body); asked.push(messages); response.setHeader('content-type', 'application/json'); response.end(JSON.stringify({ choices: [{ message: { content: says(messages) } }], usage: { prompt_tokens: 1100, completion_tokens: 60 } })); });
});

(async () => {
  if (who) await new Promise((ready) => standIn.listen(8099, '127.0.0.1', ready));
  const browser = await chromium.launch();
  const errors = [];
  const open = async (more = {}) => { const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', ...more }); const page = await context.newPage(); page.setDefaultTimeout(20_000); page.on('pageerror', (error) => errors.push(String(error))); return page; };
  const shot = (name, from, fullPage = false) => from.screenshot({ path: `${SHOTS}/fourth-${name}.png`, fullPage });
  const wide = async (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const write = async (page, text) => { await page.locator('.wr-box textarea').fill(text); await page.keyboard.press('Enter'); await page.locator(`${LAST} .wr-mine`, { hasText: text.slice(0, 30) }).waitFor(); await page.locator(`${LAST} .wr-hers`).waitFor(); await page.waitForTimeout(300); return page.locator(`${LAST} .wr-hers`).innerText(); };
  const enter = async (page, email, next) => { await page.goto(`${BASE}/login?next=${next}`); await page.locator('main input[name=email]').fill(email); await page.locator('main input[name=password]').fill(who.password); await page.locator('main button[type=submit]').first().click(); await page.waitForURL(`**${next}`); };

  // What things cost, for anybody.
  const page = await open();
  await page.goto(`${BASE}/a-cuanto-esta?pais=ni`);
  await page.locator('.pz-tag').first().waitFor();
  await page.waitForTimeout(1800);
  await shot('1-prices', page);
  check((await page.locator('.pz-scale b').innerText()).startsWith('C$'), 'the scale shows what the basic basket costs');
  await page.locator('.pz-tag summary').first().click();
  check(await page.locator('.pz-more').first().isVisible() && await wide(page), 'a thing opens to its months, and nothing goes out of the screen');
  await page.goto(`${BASE}/roxi/chat`);
  await page.locator('.wr-box textarea').waitFor();
  await page.waitForTimeout(400);
  const price = await write(page, '¿A cuánto está el arroz en Nicaragua?');
  check(/El arroz está a C\$[\d.]+ la libra/.test(price) && /INIDE/.test(price), 'she says the price with who says it');
  await shot('2-price-said', page);
  await page.goto(`${BASE}/roxi/lista`);
  await page.locator('.li-add input').fill('2 libras de arroz, queso, pilas');
  await page.keyboard.press('Enter');
  await page.locator('.li-about select').selectOption('ni');
  check(/C\$\d+/.test(await page.locator('.li-spend b').innerText()) && (await page.locator('.li-cost.is-near').count()) === 2, 'the list says what is still to be spent, by the official prices');
  await page.waitForTimeout(300);
  await shot('3-list', page, true);
  await page.goto(`${BASE}/llego`);
  check(await page.locator('.lg-do a[href^="/register"]').isVisible() && await wide(page), 'arriving well explains itself to whoever has no account');
  await page.goto(`${BASE}/llego/NADA2345`);
  check((await page.locator('h1').innerText()).includes('ya no abre'), 'a link that does not exist says so');

  if (who) {
    // The brain: the founder gives it its key, and everybody has it.
    const founder = await open({ viewport: { width: 1280, height: 900 }, isMobile: false, deviceScaleFactor: 1 });
    await enter(founder, who.founder, '/admin/cerebro');
    await shot('4-brain-empty', founder, true);
    await founder.locator('input[name=account]').fill('023e105f4ecef8ad9ca31a8372d0c353');
    await founder.locator('input[name=key]').fill('cfut_abcdefghijklmnopqrstuvwxyz0123456789');
    await founder.locator('.mk-form button').click();
    await founder.locator('.mk-banner').waitFor();
    check(!(await founder.content()).includes('cfut_'), 'the key works, is kept, and is never shown again');
    await shot('5-brain-on', founder, true);
    await page.goto(`${BASE}/roxi/chat`);
    await page.locator('.wr-photo').waitFor();
    await page.waitForTimeout(400);
    const rain = await write(page, '¿por qué llueve tanto en octubre?');
    check(/se junta en las nubes/.test(rain) && /lo escribió un programa/i.test(rain), 'she thinks, and says that a program wrote it');
    await shot('6-thought', page);
    check(/pastel/i.test(await write(page, 'ay que no se me vaya el pastel de cumple mañana a las 5')), 'what she does exactly goes back to the exact part');
    await page.locator('.wr-photo input').setInputFiles({ name: 'recibo.png', mimeType: 'image/png', buffer: await page.screenshot() });
    await page.locator(`${LAST} .wr-hers`, { hasText: 'factura de luz' }).waitFor();
    check(asked.some((messages) => Array.isArray(messages.at(-1).content) && messages.at(-1).content.some(({ type, image_url }) => type === 'image_url' && image_url.url.startsWith('data:image/jpeg'))), 'a photo goes made small, and she reads it');
    await page.waitForTimeout(400);
    await shot('7-photo', page);

    // Arriving well, with two people.
    const [ana, rosa] = [await open(), await open()];
    await enter(ana, who.ana, '/llego');
    const link = decodeURIComponent(await ana.locator('.lg-people .lg-do a').getAttribute('href')).match(/https?:\/\/\S+\/llego\/\w+/)[0];
    await shot('8-arriving-new', ana, true);
    await enter(rosa, who.rosa, new URL(link).pathname);
    await rosa.locator('button.is-main').click();
    await rosa.waitForURL('**/llego?done=joined');
    await ana.goto(`${BASE}/roxi/chat`);
    await ana.locator('.wr-box textarea').waitFor();
    await ana.waitForTimeout(400);
    check(/Rosa Prueba/.test(await write(ana, 'voy para Estelí y llego en 2 horas, avísale a mi gente')), 'she says back where, when and who will be told');
    await shot('9-said-back', ana);
    await ana.locator(`${LAST} .wr-chips button`).first().click();
    await ana.locator(`${LAST} .wr-hers`, { hasText: 'buen viaje' }).waitFor();
    await page.goto(link);
    check((await page.locator('h1').innerText()).includes('Ana Prueba va para Estelí'), 'the link shows it to whoever has no account');
    await page.waitForTimeout(2500);
    await shot('10-link', page);
    await ana.goto(`${BASE}/llego`);
    await ana.locator('.lg-answers').waitFor();
    await ana.waitForTimeout(2500);
    await shot('11-going', ana, true);
    await ana.locator('.lg-answers button').first().click();
    await ana.locator('.lg-road.is-arrived').waitFor();
    await rosa.goto(`${BASE}/llego`);
    check((await rosa.locator('.lg-people li').innerText()).includes('Llegó a Estelí'), 'and her sister sees that she arrived');
    await shot('12-sister', rosa, true);

    // A paper that runs out.
    await ana.goto(`${BASE}/roxi/chat`);
    await ana.locator('.wr-box textarea').waitFor();
    await ana.waitForTimeout(400);
    check(/Tu licencia se vence el 1 de junio de 20/.test(await write(ana, `mi licencia se vence el 1 de junio de ${new Date().getUTCFullYear() + 1}`)), 'she says back what runs out and when');
    await shot('13-runs-out', ana);
    await ana.locator(`${LAST} .wr-chips button`).first().click();
    await ana.locator(`${LAST} .wr-hers`, { hasText: 'Te aviso 2 meses antes' }).waitFor();
    await ana.goto(`${BASE}/roxi/memory#paper`);
    check(/Tu licencia se vence/.test(await ana.locator('#paper').innerText()), 'and it is with her things');
    await ana.locator('#paper').scrollIntoViewIfNeeded();
    await ana.waitForTimeout(500);
    await shot('14-papers', ana);

    // Work for today: a neighbour asks to be told, and somebody puts it up from what Roxi prepared.
    await rosa.goto(`${BASE}/hoy`);
    await shot('15-today-empty', rosa, true);
    await rosa.locator('.hy-ears button').first().click();
    await rosa.waitForURL('**/hoy?done=ear*');
    await ana.goto(`${BASE}/roxi/chat`);
    await ana.locator('.wr-box textarea').waitFor();
    await ana.waitForTimeout(400);
    await write(ana, 'necesito a alguien para cargar una mudanza hoy, pago 400');
    await shot('16-today-said', ana);
    await ana.locator(`${LAST} a[href^="/hoy"]`).first().click();
    await ana.locator('#nuevo input[name="phone"]').waitFor();
    await ana.waitForTimeout(600);
    check(await ana.locator('#nuevo input[name="title"]').inputValue() === 'Cargar una mudanza' && await ana.locator('#nuevo input[name="amount"]').inputValue() === '400' && !ana.url().includes('mudanza'), 'her notice is already written, and is in no address');
    await shot('17-today-form', ana);
    await ana.locator('#nuevo input[name="corner"]').fill('Frente al parque');
    await ana.locator('#nuevo input[name="phone"]').fill('+505 8888 0000');
    await ana.locator('#nuevo button[type="submit"]').click();
    await ana.waitForURL('**/hoy?done=put*');
    check(/Cargar una mudanza/.test(await ana.locator('.hy-card').innerText()), 'it is put up');
    await rosa.goto(`${BASE}/hoy`);
    check((await rosa.locator('.hy-card .hy-do a').first().getAttribute('href')).startsWith('https://wa.me/50588880000'), 'her neighbour sees it and can write to her');
    await rosa.waitForTimeout(500);
    await rosa.locator('.hy-put > summary').click();
    await rosa.waitForTimeout(300);
    await shot('18-today', rosa, true);
    await rosa.goto(`${BASE}/notifications`);
    check(/Hay chamba hoy: Cargar una mudanza/.test(await rosa.locator('main').innerText()), 'and was told');
    await page.goto(`${BASE}/hoy`);
    check(!(await page.content()).includes('88880000'), 'nobody without an account sees a telephone');
    await ana.goto(`${BASE}/hoy`);
    await ana.locator('.hy-card form button').click();
    await ana.waitForURL('**/hoy?done=taken');
    check(await ana.locator('.hy-card').count() === 0, 'and she takes it down');
    check(await wide(ana) && await wide(rosa), 'nothing goes out of the screen');
  }
  check(errors.length === 0, `no errors in the pages${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
  await browser.close();
  standIn.close();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
