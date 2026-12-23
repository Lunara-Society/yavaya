/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script run outside the build */
/**
 * Yavaya Studio on a phone (docs/FILM-STUDIO.md): another administrator finds
 * nothing; the founder gives the key (a wrong one is refused), uploads a picture of Roxi, sees the price, says yes,
 * and the film comes back and is kept. Against higgsfield-stand-in.cjs and
 * media-stand-in.cjs: nothing is paid. See README.md.
 *
 *   node tests/e2e/film-studio.cjs /tmp/film-studio.json /tmp/roxi.png /tmp/shots
 */
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

const [people, picture, shots] = process.argv.slice(2);
const setup = JSON.parse(readFileSync(people, 'utf8'));
const BASE = process.env.BASE ?? 'http://127.0.0.1:3000';

async function signIn(browser, email) {
  const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'es-NI' });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', setup.password);
  await Promise.all([page.waitForURL((url) => !url.pathname.startsWith('/login')), page.click('form:has(input[name="password"]) button[type="submit"]')]);
  return page;
}

(async () => {
  const browser = await chromium.launch();
  const other = await signIn(browser, setup.other.email);
  assert.equal((await other.goto(`${BASE}/admin/estudio`)).status(), 404);
  assert.equal((await other.request.get(`${BASE}/api/estudio/connection`)).status(), 404);
  assert.equal((await other.request.get(`${BASE}/api/estudio/films`)).status(), 404);
  const page = await signIn(browser, setup.founder.email);
  const wrong = [];
  page.on('console', (message) => message.type() === 'error' && wrong.push(message.text()));
  assert.equal((await page.goto(`${BASE}/admin/estudio`)).status(), 200);
  assert.equal((await other.request.put(`${BASE}/api/estudio/key`, { data: { key: 'stand-in-id:stand-in-secret' }, headers: { origin: BASE } })).status(), 404);
  await page.getByLabel('Clave de Higgsfield').waitFor();
  await page.screenshot({ path: `${shots}/0-key.png`, fullPage: true });
  await page.getByLabel('Clave de Higgsfield').fill('stand-in-id:wrong');
  await page.getByRole('button', { name: 'Probar y guardar' }).click();
  await page.getByText('Higgsfield no acepta la clave.', { exact: false }).waitFor();
  assert.equal(await page.getByLabel('Clave de Higgsfield').inputValue(), '', 'the box is emptied');
  wrong.length = 0; // The refusal just now is written in the browser's console, as it should be.
  await page.getByLabel('Clave de Higgsfield').fill('stand-in-id:stand-in-secret');
  await page.getByRole('button', { name: 'Probar y guardar' }).click();
  await page.getByText('Clave guardada el').waitFor();
  await page.getByText('Hoy cuesta US$0.040 por segundo').waitFor();
  await page.reload();
  await page.getByText('Clave guardada el').waitFor();
  assert.ok(!(await (await page.request.get(`${BASE}/api/estudio/connection`)).text()).includes('stand-in-secret'), 'the key is never answered');
  await page.screenshot({ path: `${shots}/1-start.png`, fullPage: true });
  await page.setInputFiles('input[type="file"]', picture);
  const roxi = page.getByRole('button', { name: /\.png$/ }).first();
  await roxi.click();
  await page.getByText('@Image1', { exact: true }).waitFor();
  await page.fill('#fs-text', 'Roxi (@Image1) saluda en el parque de Masaya al amanecer.');
  await page.getByRole('button', { name: 'Ver el precio' }).click();
  await page.getByText('1 × US$0.40 = US$0.40').waitFor();
  await page.screenshot({ path: `${shots}/2-price.png`, fullPage: true });
  await page.getByRole('button', { name: 'Sí, hacer por US$0.40' }).click();
  await page.getByText('En la fila').waitFor();
  await page.getByText('Listo', { exact: true }).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${shots}/3-done.png`, fullPage: true });
  const address = await page.getByRole('link', { name: 'Descargar original' }).getAttribute('href');
  const saved = await page.request.get(`${BASE}${address}`);
  assert.ok((await saved.body()).equals(readFileSync(process.env.FILM)), 'the original, byte for byte');
  assert.equal((await other.request.get(`${BASE}${address}`)).status(), 404);
  assert.ok(!(await page.content()).includes('stand-in-secret'), 'the key is not in the page');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(wide <= 0, `the page is ${wide} points too wide`);
  assert.deepEqual(wrong, []);
  await browser.close();
  console.log('film studio: all good');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
