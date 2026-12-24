/**
 * Browser check of the papers that Roxi writes and of the steps she remembers,
 * signed out, against a LOCAL build:
 *
 *   npx next start &
 *   SHOTS=/tmp/shots node tests/e2e/roxi-letters.cjs
 */
const { chromium } = require('playwright');
const fs = require('node:fs');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const small = (page) => page.evaluate(() => [...document.querySelectorAll('main button, main a, main summary, main select, main input:not([type=checkbox]):not([type=hidden])')].filter((el) => el.offsetParent && el.getBoundingClientRect().height < 40).map((el) => `${el.tagName} ${(el.textContent || el.name).trim().slice(0, 30)}`));
const unnamed = (page) => page.evaluate(() => [...document.querySelectorAll('main input:not([type=hidden]), main select, main textarea')].filter((el) => !el.labels?.length && !el.getAttribute('aria-label')).map((el) => el.name));
/** What the paper says, for whoever hears it. */
const says = (page) => page.locator('.lt-paper').getAttribute('aria-label');
/** How much of the first sheet is inked: an empty one is white. */
const inked = (page) => page.locator('.lt-paper canvas').first().evaluate((canvas) => {
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  let dark = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] < 128) dark += 1;
  return dark / (data.length / 4);
});

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const errors = [];
  const sent = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text().slice(0, 200)); });
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));
  const shot = (name, fullPage = true) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });

  await page.goto(`${BASE}/roxi/cartas`);
  check((await page.locator('.lt-table a').count()) === 14, 'the fourteen papers are on the table');
  await page.waitForTimeout(1500);
  check(await fits(page), 'the table fits a phone');
  await shot('1-table');
  const pages = await page.locator('.lt-table a').evaluateAll((links) => links.map((link) => link.getAttribute('href')));

  for (const path of pages) {
    await page.goto(`${BASE}${path}`);
    await page.locator('.lt-paper canvas').first().waitFor();
    await page.waitForTimeout(350);
    const empty = await inked(page);
    // Everything it asks, filled with what each field takes.
    for (const field of await page.locator('.lt-ask input:not([type=checkbox]), .lt-ask textarea').all()) {
      const [type, mode, name] = await field.evaluate((el) => [el.type, el.inputMode, el.name]);
      await field.fill(type === 'date' ? '2027-01-31' : type === 'time' ? '15:00' : name === 'times' ? '3' : mode === 'decimal' ? '1500' : 'Texto de prueba');
    }
    await page.waitForTimeout(250);
    const paper = await says(page);
    check(!/_{6}|undefined|NaN/.test(paper) && paper.includes('Texto de prueba'), `${path}: complete when everything is filled`);
    check((await inked(page)) > empty, `${path}: it shows on the paper`);
    check((await fits(page)) && (await small(page)).length === 0 && (await unnamed(page)).length === 0, `${path}: fits, can be pressed, and every field has a name ${(await small(page)).concat(await unnamed(page)).join(', ')}`);
  }

  // Somebody on a slow line writes before the page has woken up.
  await page.route('**/_next/static/chunks/**', async (route) => { await new Promise((next) => setTimeout(next, 2500)); await route.continue(); });
  await page.goto(`${BASE}/roxi/cartas/carta-de-renuncia`, { waitUntil: 'commit' });
  await page.getByLabel('Tu nombre completo').fill('Ana Pérez');
  await page.getByLabel('La empresa').fill('Panadería La Espiga');
  const asleep = await page.locator('.lt-paper').getAttribute('aria-label').then((said) => !said.includes('Espiga'));
  await page.waitForFunction(() => document.querySelector('.lt-paper')?.getAttribute('aria-label')?.includes('Espiga'), null, { timeout: 15_000 }).catch(() => undefined);
  check(asleep && (await says(page)).includes('Ana Pérez') && (await says(page)).includes('Panadería La Espiga'), 'what is written before the page wakes up is not lost');
  await page.unroute('**/_next/static/chunks/**');

  // Somebody pays a debt in parts, signs with a finger and saves it.
  await page.goto(`${BASE}/roxi/cartas/acuerdo-de-pago`);
  await page.getByLabel('Quién debe').fill('Ana Pérez');
  await page.getByLabel('A quién se le debe').fill('Luis Rivas');
  await page.getByLabel('Cuánto es en total').fill('10,000');
  await page.getByLabel('En cuántos pagos').fill('3');
  await page.getByLabel('El primer pago').fill('2027-01-31');
  await page.getByLabel('Tu ciudad o pueblo').fill('Estelí');
  await page.waitForFunction(() => document.querySelector('.lt-paper')?.getAttribute('aria-label')?.includes('Estelí') && document.querySelector('select[name="currency"]')?.value).catch(() => undefined);
  check((await page.locator('select[name="currency"]').inputValue()) === 'NIO', 'a Nicaraguan phone starts in córdobas');
  const deal = await says(page);
  check(deal.includes('diez mil córdobas con 00/100') && deal.includes('28 de febrero de 2027 · C$3,333.33') && deal.includes('31 de marzo de 2027 · C$3,333.34'), 'the dates and the amounts are worked out');
  const before = await inked(page);
  await page.getByRole('button', { name: 'Firmar: Ana Pérez' }).click();
  const pad = await page.locator('.lt-pad canvas').boundingBox();
  await page.waitForTimeout(150);
  await page.mouse.move(pad.x + pad.width * 0.2, pad.y + pad.height * 0.6);
  await page.mouse.down();
  for (let i = 0; i <= 60; i += 1) await page.mouse.move(pad.x + pad.width * (0.2 + i * 0.01), pad.y + pad.height * (0.55 + 0.22 * Math.sin(i / 4) * (1 - i / 90)));
  await page.mouse.up();
  await shot('2-signing', false);
  await page.getByRole('button', { name: 'Listo' }).click();
  await page.waitForTimeout(250);
  check((await inked(page)) > before, 'the signature is on the paper');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Guardar en PDF' }).click()]);
  await file.saveAs(`${SHOTS}/acuerdo.pdf`);
  check(fs.readFileSync(`${SHOTS}/acuerdo.pdf`).subarray(0, 5).toString() === '%PDF-' && file.suggestedFilename() === 'Acuerdo de pago.pdf', 'it is saved as a PDF with its name');
  await page.locator('.lt-side').scrollIntoViewIfNeeded();
  await shot('3-deal');

  // Nothing is kept until they say so, and then only who they are.
  const kept = () => page.evaluate(() => localStorage.getItem('yv.cartas.yo'));
  check((await kept()) === null, 'nothing is kept without being asked');
  await page.getByLabel('Recordar en este teléfono').check();
  await page.goto(`${BASE}/roxi/cartas/recibo-de-dinero`);
  await page.waitForTimeout(400);
  check((await page.getByLabel('Quién recibe el dinero').inputValue()) === 'Ana Pérez' && !(await kept()).includes('10,000') && !(await kept()).includes('Luis'), 'their name and place come back, and nobody else’s');
  await page.getByLabel('Recordar en este teléfono').uncheck();
  check((await kept()) === null, 'and are forgotten when they say so');

  // What Roxi filled in arrives by the link and leaves the address.
  await page.goto(`${BASE}/roxi/cartas/cotizacion#${new URLSearchParams({ me: 'Taller Moreno', other: 'Doña Rosa', currency: 'NIO', items: JSON.stringify([{ what: 'Puerta de cedro', many: '2', each: '3500' }, { what: 'Instalación', many: '1', each: '900' }]) })}`);
  await page.waitForTimeout(500);
  check((await says(page)).includes('Total: C$7,900.00') && !page.url().includes('#'), 'a paper filled in by Roxi opens filled in, and its address says nothing');
  check(!sent.some((request) => /Taller|Moreno|Rivas|10%2C000|10,000/.test(request)), 'nothing that they wrote left the phone');

  // A guide remembers where they were.
  await page.goto(`${BASE}/roxi/guias/papers_passport`);
  await page.locator('.gp-steps label').first().click();
  await page.locator('.gp-steps label').nth(1).click();
  await shot('4-steps');
  await page.goto(`${BASE}/roxi/guias`);
  check((await page.locator('.gp-left .gg-link').getAttribute('href')) === '/roxi/guias/papers_passport#pasos' && /2 de \d/.test(await page.locator('.gp-left .gg-link').textContent()), 'the shelf shows what was left half done');
  await shot('5-shelf');
  await page.goto(`${BASE}/roxi/guias/papers_passport`);
  // They come back once the page has woken up, not with the page.
  await page.locator('.gp-steps input:checked').nth(1).waitFor({ state: 'attached' }).catch(() => undefined);
  check((await page.locator('.gp-steps input:checked').count()) === 2, 'the ticks are still there');
  await page.locator('.gp-remind summary').click();
  await page.getByLabel('¿Qué día?').fill('2027-01-12');
  const calendar = await page.getByRole('link', { name: 'Ponerlo en mi calendario' }).getAttribute('href');
  check(new URL(calendar).searchParams.get('dates') === '20270112/20270113', 'and the day goes to their calendar');
  check((await small(page)).length === 0, `nothing too small to press ${(await small(page)).join(', ')}`);
  await page.goto(`${BASE}/roxi/guias/resignation_letter`);
  check((await page.locator('.gd-letter').getAttribute('href')) === '/roxi/cartas/carta-de-renuncia', 'the guide leads to its paper');
  await shot('6-guide');

  // In English, wide and light.
  const wide = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1.5, locale: 'en-US' });
  await wide.addCookies([{ name: 'yav_theme', value: 'light', url: BASE }]);
  const desk = await wide.newPage();
  desk.on('pageerror', (error) => errors.push(String(error)));
  await desk.goto(`${BASE}/roxi/cartas/invitacion?lang=en`);
  await desk.waitForTimeout(500);
  await desk.getByLabel('What is celebrated').fill("Daniela's fifteenth birthday");
  await desk.getByLabel('Who invites').fill('The Rivas family');
  await desk.getByLabel('Which day').fill('2027-02-06');
  await desk.getByLabel('What time').fill('15:00');
  await desk.getByLabel('Where').fill("Grandma's house, by the park");
  await desk.waitForTimeout(400);
  await desk.screenshot({ path: `${SHOTS}/7-invitation.png` });

  check(errors.length === 0, `no errors in the page ${errors.slice(0, 3).join(' | ')}`);
  await browser.close();
  console.log(failed ? `${failed} FAILED` : 'ok');
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
