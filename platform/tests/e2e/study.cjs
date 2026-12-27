/**
 * "Repasa para tu examen" (docs/STUDY.md) on a phone: notes become cards, what is missed comes back, it is still there the next
 * day, and a classmate opens the link. What it writes stays in the test browser, so it can be run on the live site.
 *
 *   BASE=http://localhost:3000 [SHOTS=dir] node tests/e2e/study.cjs
 */
const { chromium } = require('playwright');
const [BASE, SHOTS] = [process.env.BASE || 'http://localhost:3000', process.env.SHOTS];
let failed = 0;
const check = (what, ok, seen) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || seen === undefined ? '' : `: ${seen}`}`); if (!ok) failed += 1; };

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, locale: 'es-NI', timezoneId: 'America/Managua' });
  const page = await context.newPage();
  const [errors, sent] = [[], []];
  page.on('pageerror', (error) => errors.push(error.message));
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/study-${name}.png` }); };
  const button = (name) => page.getByRole('button', { name, exact: true });
  await page.goto(`${BASE}/repaso`, { waitUntil: 'load' });
  page.on('request', (request) => { if (request.method() !== 'GET') sent.push(`${request.url()} ${request.postData() ?? ''}`); });
  await button('Hacer un repaso').click();
  await page.getByLabel('¿Qué vas a estudiar?').fill('Geografía');
  await page.getByLabel('Tus apuntes').fill('¿Capital de Honduras? Tegucigalpa\n¿Capital de Panamá? Ciudad de Panamá\nperro = dog\nfotosíntesis');
  check('makes cards of the notes, and tells what has no answer', (await page.locator('.st-read').innerText()).includes('3 tarjetas') && (await page.locator('.st-read').innerText()).includes('fotosíntesis'));
  check('is not wider than the phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot('write');
  await button('Empezar').click();
  const asked = () => page.locator('.st-card h1').innerText();
  check('asks the first one, without its answer', (await asked()) === '¿Capital de Honduras?' && !(await page.locator('.st-card').innerText()).includes('Tegucigalpa'));
  await button('Ver la respuesta').click();
  check('shows the answer', (await page.locator('.st-card').innerText()).includes('Tegucigalpa'));
  await shot('card');
  await button('No la sabía').click();
  for (const expected of ['¿Capital de Panamá?', 'perro']) { check(`goes on with "${expected}"`, (await asked()) === expected, await asked()); await button('Ver la respuesta').click(); await button('La sabía').click(); }
  check('brings back the one that was missed', (await asked()) === '¿Capital de Honduras?');
  await button('Ver la respuesta').click(); await button('La sabía').click();
  check('says that it is done, and when to come back', (await page.locator('.st').innerText()).includes('Listo por hoy') && (await page.locator('.st').innerText()).includes('Mañana te tocan 3.'), await page.locator('.st').innerText());
  await page.reload({ waitUntil: 'load' });
  await page.locator('.st-sets').waitFor();
  check('is still there after closing the page', (await page.locator('.st-sets').innerText()).includes('Geografía') && (await page.locator('.st-sets').innerText()).includes('Hoy no te toca ninguna'));
  await shot('home');

  // The link, without WhatsApp: what would be opened is read.
  await page.evaluate(() => { window.open = (address) => { window.opened = address; return null; }; });
  await button('Mandar a un compañero').click();
  await page.waitForFunction(() => window.opened);
  const text = new URL(await page.evaluate(() => window.opened)).searchParams.get('text');
  const own = text.slice(text.indexOf('/repaso#'));
  const mate = await (await browser.newContext({ viewport: { width: 412, height: 915 }, locale: 'es-NI' })).newPage();
  await mate.goto(`${BASE}${own}`, { waitUntil: 'load' });
  await mate.getByRole('button', { name: 'Guardar y empezar' }).click();
  check('a classmate opens it and begins', (await mate.locator('.st-card h1').innerText()) === '¿Capital de Honduras?');
  check('and it is not left in the address', !mate.url().includes('#'));

  await page.clock.install({ time: new Date(Date.now() + 26 * 3_600_000) });
  await page.reload({ waitUntil: 'load' });
  await page.locator('.st-sets').waitFor();
  check('the next day they are for today', (await page.locator('.st-sets').innerText()).includes('Hoy te tocan 3'), await page.locator('.st-sets').innerText());
  await button('Borrar').click(); await button('Sí, borrar').click();
  check('is erased only after asking', (await page.locator('.st-sets').count()) === 0 && (await page.evaluate(() => localStorage.getItem('yavaya-repaso-1'))) === '[]');
  check('sends nothing of it to us', !sent.some((one) => one.includes('Honduras') || one.includes('Geograf')), sent.join(' | ').slice(0, 300));
  check('no error on the page', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})();
