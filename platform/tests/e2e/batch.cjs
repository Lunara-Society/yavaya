/**
 * "¿Para cuántos me alcanza?" (docs/BATCH.md) on a phone: it opens with an example, answers at each letter, says what runs out first and
 * what is missing, and sends a link that opens the same sum. It only reads, so it can be run on the live site.
 *
 *   BASE=http://localhost:3000 [SHOTS=dir] node tests/e2e/batch.cjs
 */
const { chromium } = require('playwright');
const [BASE, SHOTS] = [process.env.BASE || 'http://localhost:3000', process.env.SHOTS];
let failed = 0;
const check = (what, ok, seen) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || seen === undefined ? '' : `: ${seen}`}`); if (!ok) failed += 1; };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, locale: 'es-NI', timezoneId: 'America/Managua' });
  const [errors, sent] = [[], []];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${BASE}/alcanza`, { waitUntil: 'load' });
  const said = () => page.locator('.bt-said').innerText();
  check('opens with an example, and says that it is one', (await said()).startsWith('Te alcanza para 32 nacatamales') && await page.getByText('Esto es un ejemplo').isVisible(), await said());
  check('says what runs out first', (await said()).includes('Lo primero que se acaba: cerdo.'), await said());
  check('says what is missing for more', (await said()).includes('Para 60 nacatamales te falta:') && (await said()).includes('7 libras de cerdo'), await said());
  check('is not wider than the phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (SHOTS) { await page.screenshot({ path: `${SHOTS}/batch-1.png` }); await page.locator('.bt-rows').screenshot({ path: `${SHOTS}/batch-rows.png` }); await page.locator('.bt-said').scrollIntoViewIfNeeded(); await page.locator('.bt-said').screenshot({ path: `${SHOTS}/batch-2.png` }); }
  // From here on nothing that is written may leave the telephone.
  page.on('request', (request) => { if (['fetch', 'xhr'].includes(request.resourceType())) sent.push(`${request.url()} ${request.postData() ?? ''}`); });

  await page.getByLabel('¿Qué haces?').fill('tortillas');
  await page.getByLabel('¿Cuántos salen de una vez?').fill('1');
  for (const name of ['hojas', 'cerdo']) await page.getByRole('button', { name: `Quitar ${name}` }).click();
  await page.getByLabel('Lleva', { exact: true }).fill('4');
  await page.getByLabel('Lleva: Medida').selectOption('oz');
  await page.getByLabel('Tienes', { exact: true }).fill('10');
  check('counts ounces out of pounds', (await said()).startsWith('Te alcanza para 40 tortillas'), await said());
  check('is no example any more', (await page.getByText('Esto es un ejemplo').count()) === 0);
  await page.getByLabel('¿Cuántos quieres hacer?').fill('30');
  check('says when there is enough', (await said()).includes('Para 30 tortillas ya tienes todo.'), await said());
  await page.getByLabel('Tienes', { exact: true }).fill('');
  check('says what is needed when they do not know what there is', (await said()).startsWith('Para 30 tortillas necesitas:') && (await said()).includes('7½ libras de masa'), await said());
  await page.getByLabel('Lleva: Medida').selectOption('cup');
  check('compares cups with cups alone', (await page.getByLabel('Tienes: Medida').inputValue()) === 'cup' && (await page.getByLabel('Tienes: Medida').locator('option').allInnerTexts()).every((one) => !one.includes('libra')));
  await page.getByLabel('Lleva', { exact: true }).fill('');
  check('says what is missing to know', (await said()).includes('Escribe cuántos salen'), await said());
  await page.getByLabel('Lleva', { exact: true }).fill('1/2');
  await page.getByLabel('Tienes', { exact: true }).fill('3');

  const link = decodeURIComponent(await page.locator('.bt-do a').first().getAttribute('href'));
  const own = link.slice(link.indexOf('/alcanza#'));
  const there = await browser.newPage({ viewport: { width: 412, height: 915 }, locale: 'es-NI' });
  await there.goto(`${BASE}${own}`, { waitUntil: 'load' });
  await there.waitForFunction(() => document.querySelector('.bt-said h2')?.textContent.includes('tortillas'));
  check('sends a link that opens the same sum', (await there.locator('.bt-said').innerText()) === (await said()), await there.locator('.bt-said').innerText());
  check('puts what is missing on their list with Roxi', (await page.getByRole('link', { name: 'Ponerlo en mi lista' }).getAttribute('href'))?.startsWith('/roxi/chat#di=Apunta'));
  check('sends nothing of it to us', !sent.some((one) => one.includes('tortillas') || one.includes('lleva')), sent.join(' | '));
  check('no error on the page', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})();
