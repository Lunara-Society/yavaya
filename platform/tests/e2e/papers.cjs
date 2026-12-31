/**
 * Browser check of "Tus papeles en un PDF" (docs/roxi/PAPERS.md): a crooked letter with a shadow and the two sides of an invented
 * card go in as photos, and one PDF of two sheets comes out; and none of it is in any request.
 *
 *   SHOTS=/tmp/shots node tests/e2e/papers.cjs                              on this computer
 *   BASE=https://yavaya.lat SHOTS=/tmp/shots node tests/e2e/papers.cjs      changes nothing on the live site
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };
const photo = (name) => path.join(__dirname, `../fixtures/papers/${name}.jpg`);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', acceptDownloads: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  let heavy = 0;
  page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)));
  page.on('request', (request) => { heavy = Math.max(heavy, (request.postDataBuffer() ?? Buffer.alloc(0)).length); });
  // A browser on a computer shares no files: "Mandar" saves it, which is what is looked at here.
  await page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); });
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  const choose = page.locator('.pa-file input[multiple]');

  await page.goto(`${BASE}/fotos-a-pdf`, { waitUntil: 'networkidle' });
  check((await page.locator('h1').innerText()) === 'Tus papeles en un PDF' && await fits(), 'the page explains itself, and fits on a telephone');
  check((await page.locator('.pa-file input[capture]').getAttribute('capture')) === 'environment', '"Tomar foto" opens the camera of the back');
  await shot('papeles-1-abierta');

  await choose.setInputFiles(photo('hoja'));
  await page.locator('.pa-list li canvas').waitFor();
  await page.waitForTimeout(400);
  const [wide, tall] = await page.locator('.pa-list li canvas').evaluate(({ width, height }) => [width, height]);
  check(Math.abs(wide / tall - 8.5 / 11) < 0.05, `the sheet was found and has the shape of a letter (${wide}x${tall})`);
  const white = await page.locator('.pa-list li canvas').evaluate((canvas) => { const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height); let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i] > 240 && data[i + 1] > 240 && data[i + 2] > 240) n += 1; return n / (data.length / 4); });
  check(white > 0.8, `and its paper is white, without the shadow (${Math.round(white * 100)} %)`);

  await page.locator('.pa-sheet').click();
  await page.locator('.pa-photo').waitFor();
  const corner = page.locator('.pa-corner').first();
  const before = await corner.evaluate(({ style }) => [style.left, style.top]);
  await page.waitForTimeout(700);
  const box = await corner.boundingBox();
  await page.mouse.move(box.x + 28, box.y + 28); await page.mouse.down(); await page.mouse.move(box.x + 60, box.y + 70, { steps: 4 });
  check(await page.locator('.pa-glass').isVisible(), 'while a corner is dragged, a glass shows what the finger covers');
  await shot('papeles-2-esquinas');
  await page.mouse.up();
  const after = await corner.evaluate(({ style }) => [style.left, style.top]);
  check(before.join() !== after.join() && (await page.locator('.pa-glass').count()) === 0, 'and the corner stays where they left it');
  await corner.focus(); await page.keyboard.press('ArrowLeft');
  check((await corner.evaluate(({ style }) => style.left)) !== after[0], 'it moves with the keys too');
  await page.locator('.pa-fix input[type=radio]').nth(1).check({ force: true });
  await page.locator('.pa-fix button.is-main').click();
  await page.locator('.pa-list button.is-quiet').click();

  await choose.setInputFiles([photo('hoja'), photo('tarjeta-1'), photo('tarjeta-2')]);
  await page.locator('.pa-list li').nth(2).waitFor();
  await page.waitForTimeout(600);
  check(await page.getByText('Los dos lados de la cédula en una hoja').isVisible(), 'two cards are known, and offered on one sheet');
  await page.locator('.pa-name input').fill('Cédula y recibo de Ñico');
  check(await fits(), 'and nothing goes out of the screen');
  await shot('papeles-3-hojas');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Mandar el PDF' }).click()]);
  const to = `${SHOTS}/${file.suggestedFilename()}`;
  await file.saveAs(to);
  const pdf = fs.readFileSync(to);
  const text = pdf.toString('latin1');
  check(file.suggestedFilename() === 'cedula-y-recibo-de-nico.pdf' && text.startsWith('%PDF-1.4'), 'a PDF comes out, with the name that they gave it');
  check(/\/Count 2\b/.test(text) && text.match(/\/Subtype \/Image/g).length === 3, 'with the letter on one sheet and the two sides of the card on the other');
  check(pdf.length < 2_000_000, `light enough to be sent (${Math.round(pdf.length / 1024)} KB)`);
  check(await page.getByText('Guardado en tu teléfono').isVisible(), 'and it says where it is');
  check(heavy < 20_000, `no photo was in any request (the largest had ${heavy} bytes)`);
  check(errors.length === 0, `no errors on the page ${errors.join(' | ')}`);
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
