/**
 * Browser check of "Roxi te hace la imagen" (docs/roxi/POSTER.md): somebody writes what they sell, puts a photo and leaves with a
 * picture of the size of a status and with a PDF; what they wrote and their photo are in no request; and from the conversation
 * the page opens with it written.
 *
 *   SHOTS=/tmp/shots node tests/e2e/poster.cjs                       on this computer
 *   BASE=https://yavaya.lat SHOTS=/tmp/shots node tests/e2e/poster.cjs   changes nothing on the live site
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };
const PHOTO = path.join(__dirname, '../../public/art/mercadito-800.webp');
const SECRET = 'Queso de la abuela Chepita';

/** Width and height, as the file itself says. */
function sizeOf(jpeg) {
  for (let i = 2; i < jpeg.length;) {
    const [mark, long] = [jpeg[i + 1], jpeg.readUInt16BE(i + 2)];
    if (mark >= 0xc0 && mark <= 0xc2) return [jpeg.readUInt16BE(i + 7), jpeg.readUInt16BE(i + 5)];
    i += 2 + long;
  }
  return [0, 0];
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  const sent = [];
  page.on('console', (message) => { if (message.type() === 'error' && !/accounts\.google|gsi|FedCM|accounts list is empty|identity provider|ERR_|Failed to load resource/i.test(message.text())) errors.push(message.text().slice(0, 200)); });
  page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)));
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));
  // A browser on a computer shares no files: "Mandar" saves it, which is what is looked at here.
  await page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); });
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  const seen = () => page.locator('.po-seen canvas').getAttribute('aria-label');
  const take = async (name) => { const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]); const to = `${SHOTS}/${file.suggestedFilename()}`; await file.saveAs(to); return { to, name: file.suggestedFilename() }; };

  await page.goto(`${BASE}/imagen`, { waitUntil: 'networkidle' });
  await page.locator('.po-seen canvas').waitFor();
  check(/Nacatamales.*C\$.?80/.test(await seen()), 'it opens with an example, in their coin');
  check((await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, 'and it fits on a telephone');
  await shot('imagen-1-abierta');
  await page.getByRole('button', { name: 'Mandar' }).click();
  check(await page.getByText('Falta lo principal').isVisible(), 'without a title it is not made');

  await page.getByLabel('En letras grandes').fill(SECRET);
  await page.getByLabel('Precio', { exact: true }).fill('90');
  await page.getByLabel('Cómo o dónde te encuentran').fill('Escríbeme al 8888 0000');
  check(/Queso de la abuela Chepita\. C\$.?90\. Escríbeme al 8888 0000$/.test(await seen()), 'only what they wrote is on it, and "90" has its coin');
  await page.locator('.po-file input').setInputFiles(PHOTO);
  await page.getByLabel('Mover la foto').waitFor();
  await page.getByLabel('Darle más luz').check();
  await page.waitForTimeout(400);
  await shot('imagen-2-con-foto');
  const status = await take('Guardar la imagen');
  const jpeg = fs.readFileSync(status.to);
  check(status.name === 'queso-de-la-abuela-chepita.jpg' && sizeOf(jpeg).join() === '1080,1920', 'the file has its name and the size of a status');
  check(jpeg.length < 1_500_000, `and weighs little: ${Math.round(jpeg.length / 1024)} KB`);

  await page.getByText('Lista de precios', { exact: true }).click();
  await page.getByLabel('Tu lista').fill('Queso seco 90\nCrema: C$45\nCuajada\nAbierto de 8 a 5 p. m.');
  check(/Queso seco C\$.?90\. Crema C\$45\. Cuajada\. Abierto de 8 a 5 p\. m\./.test(await seen()), 'a list knows its prices from its words');
  for (const design of ['Portal', 'Con marco', 'Letras grandes', 'De lado a lado']) await page.getByText(design, { exact: true }).click();
  await page.locator('.po-colors label').nth(5).click();
  await page.getByText('Hoja para imprimir').click();
  await page.waitForTimeout(400);
  await shot('imagen-3-hoja');
  const paper = await take('Guardar en PDF');
  check(paper.name.endsWith('.pdf') && fs.readFileSync(paper.to).subarray(0, 5).toString() === '%PDF-', 'a sheet to print is a PDF');
  check(!sent.some((one) => /Chepita|8888|Cuajada/i.test(decodeURIComponent(one))), 'nothing that they wrote is in any request');

  await page.goto(`${BASE}/roxi/chat`, { waitUntil: 'networkidle' });
  await page.locator('.wr-box textarea').fill('hazme un cartel para vender pan de yema a 25 córdobas');
  await page.locator('.wr-box textarea').press('Enter');
  const door = page.getByRole('link', { name: 'Hacer mi imagen' });
  await door.waitFor({ timeout: 30_000 });
  await shot('imagen-4-conversacion');
  await door.click();
  await page.locator('.po-seen canvas').waitFor({ timeout: 30_000 });
  check(/^Así queda: Pan de yema\. C\$.?25/.test(await seen()), 'from the conversation it opens with it written');
  check(!page.url().includes('#'), 'and it is not left in the address');

  // A text that she wrote with them becomes a picture whole.
  await page.goto(`${BASE}/roxi/pidele`, { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Mensaje para un cliente que no volvió a contestar' }).click();
  // Each answer goes when its question is there: the live site takes longer than this computer.
  const last = page.locator('.wr-turn.is-last .wr-hers');
  for (const [question, answer] of [['1 de 3', 'Marta'], ['2 de 3', 'la cama matrimonial']]) {
    await last.filter({ hasText: `Pregunta ${question}` }).waitFor({ timeout: 30_000 });
    await page.locator('.wr-box textarea').fill(answer);
    await page.locator('.wr-box textarea').press('Enter');
  }
  await last.filter({ hasText: 'Pregunta 3 de 3' }).waitFor({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Saltar esta' }).click();
  await page.locator('.wr-made textarea').waitFor({ timeout: 30_000 });
  const made = await page.locator('.wr-made textarea').last().inputValue();
  await page.getByRole('link', { name: 'Hacerlo imagen' }).last().click();
  await page.locator('.po-seen canvas').waitFor({ timeout: 30_000 });
  const title = await page.getByLabel('En letras grandes').inputValue();
  check(title.length > 3 && made.replaceAll('\n', ' ').includes(title), `a text of hers becomes a picture: "${title}"`);
  await shot('imagen-5-texto');

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${BASE}/imagen`, { waitUntil: 'networkidle' });
  await page.locator('.po-seen canvas').waitFor();
  await page.waitForTimeout(400);
  await shot('imagen-6-computadora');
  check(errors.length === 0, `no errors in the page ${errors.join(' | ')}`);
  console.log(failed ? `${failed} FAILED` : 'all good');
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
