/**
 * "¿Cómo lo corto?" (docs/CUTS.md) on a phone: it opens with an example, answers at each letter, says what is wrong, turns metres
 * into feet, and sends a link that opens the same job. It only reads, so it can be run on the live site.
 *
 *   BASE=http://localhost:3000 [SHOTS=dir] node tests/e2e/cuts.cjs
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
  await page.goto(`${BASE}/cortes`, { waitUntil: 'load' });
  const buy = () => page.locator('.ct-plan h2').innerText();
  const plan = () => page.locator('.ct-plan').innerText();
  check('opens with an example', (await buy()) === 'Compra 3 varillas de 6 m', await buy());
  check('is not wider than the phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // From here on nothing that is written may leave the telephone.
  page.on('request', (request) => { if (['fetch', 'xhr'].includes(request.resourceType())) sent.push(`${request.url()} ${request.postData() ?? ''}`); });
  if (SHOTS) { await page.screenshot({ path: `${SHOTS}/cuts-1.png` }); await page.locator('.ct-plan').scrollIntoViewIfNeeded(); await page.locator('.ct-plan').screenshot({ path: `${SHOTS}/cuts-2.png` }); }

  const boxes = page.locator('.ct-rows input');
  await boxes.nth(0).fill('20'); await boxes.nth(1).fill('1.50');
  await page.getByRole('button', { name: 'Quitar esta medida' }).nth(1).click();
  check('answers at each letter', (await buy()) === 'Compra 7 varillas de 6 m', await buy());
  await page.locator('.ct-more summary').click();
  await page.getByLabel('¿Con qué cortas?').selectOption('shears');
  check('knows that shears take nothing', (await buy()) === 'Compra 5 varillas de 6 m' && (await plan()).includes('no sobra nada'), await plan());
  await page.getByLabel('Precio de cada una').fill('180');
  check('says what it costs, in the coin of the place', (await plan()).includes('Te cuesta C$900'), await plan());
  await page.getByLabel('Medida', { exact: true }).selectOption('ft');
  check('turns the lengths into feet', (await page.getByLabel('¿Cuánto mide la que compras?').inputValue()) === '19.69' && (await boxes.nth(1).inputValue()) === '4.92');
  check('and the way to cut stays the same', (await buy()) === 'Compra 5 varillas de 19.69 pies', await buy());
  await page.getByLabel('Medida', { exact: true }).selectOption('m');
  await boxes.nth(1).fill('7');
  check('says when a piece is too long', (await plan()).includes('Una pieza de 7 m no sale de una de 6 m.'), await plan());
  await boxes.nth(1).fill('');
  check('says what is missing', (await plan()).includes('al menos una pieza'), await plan());
  await boxes.nth(1).fill('1.20');
  await page.getByText('tubo', { exact: true }).click();
  check('calls things by their name', (await buy()).includes('tubos de 6 m'), await buy());

  const link = decodeURIComponent(await page.locator('.ct-do a').getAttribute('href'));
  const own = link.slice(link.indexOf('/cortes#'));
  const [there] = [await browser.newPage({ viewport: { width: 412, height: 915 }, locale: 'es-NI' })];
  await there.goto(`${BASE}${own}`, { waitUntil: 'load' });
  await there.waitForFunction(() => document.querySelector('.ct-plan h2')?.textContent.includes('tubos'));
  check('sends a link that opens the same job', (await there.locator('.ct-plan h2').innerText()) === (await buy()));
  check('sends nothing of it to us', !sent.some((one) => one.includes('1.20') || one.includes('corta')), sent.join(' | '));
  await page.emulateMedia({ media: 'print' });
  check('prints only the way to cut', (await page.locator('.ct-form').isHidden()) && (await page.locator('.ct-plan h2').isVisible()));
  check('no error on the page', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})();
