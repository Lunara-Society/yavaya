/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script run outside the build */
/**
 * A video ad on a phone (docs/STUDIO-PLANS.md), while the studio is closed:
 * another administrator is taken to our own studio; the founder takes the
 * rules, chooses a listing, a scene and a length, sees the price, says yes,
 * and gets the film; and nothing can be bought. Against higgsfield-stand-in.cjs
 * and media-stand-in.cjs: nothing is paid. See README.md.
 *
 *   node tests/e2e/film-ads.cjs /tmp/film-ads.json /tmp/shots
 */
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

const [people, shots] = process.argv.slice(2);
const setup = JSON.parse(readFileSync(people, 'utf8'));
const BASE = process.env.BASE ?? 'http://localhost:3000';

(async () => {
  const browser = await chromium.launch();
  const signIn = async (email) => {
    const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'es-NI' });
    const page = await context.newPage();
    await page.goto(`${BASE}/login`);
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', setup.password);
    await Promise.all([page.waitForURL((url) => !url.pathname.startsWith('/login')), page.click('form:has(input[name="password"]) button[type="submit"]')]);
    return page;
  };
  const other = await signIn(setup.other);
  // Whoever is not the founder is taken to our own studio (docs/STUDIO-3D.md), not to this one.
  await other.goto(`${BASE}/estudio`);
  assert.equal(new URL(other.url()).pathname, '/estudio/3d');
  const page = await signIn(setup.founder);
  const wrong = [];
  page.on('console', (message) => message.type() === 'error' && wrong.push(message.text()));
  const shot = async (name) => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} fits the phone`);
    await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  };
  assert.equal((await page.goto(`${BASE}/estudio`)).status(), 200);
  await shot('0-rules');
  await page.getByLabel('Tengo 18 años o más y acepto estas reglas').check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByText('Lámpara de barro').waitFor();
  await page.getByText('En una casa, por la tarde').click();
  await page.getByText('10 segundos').click();
  await page.getByText('Económica (Wan 3.0), 1080p').click();
  await shot('1-choose');
  await page.getByRole('button', { name: 'Ver el precio' }).click();
  await page.getByText('Este video cuesta US$0.40', { exact: false }).waitFor();
  await shot('2-price');
  await page.getByRole('button', { name: 'Sí, hacerlo' }).click();
  await page.locator('.fs-film video').waitFor({ timeout: 60_000 });
  const film = await page.locator('.fs-film video').getAttribute('src');
  assert.equal((await page.request.get(`${BASE}${film}`)).status(), 200);
  assert.equal((await other.request.get(`${BASE}${film}`)).status(), 404);
  await shot('3-film');
  assert.equal(await page.getByRole('button', { name: 'Elegir' }).count(), 0, 'nothing can be bought');
  assert.equal(await page.getByText('Todavía no se vende', { exact: true }).count(), 5);
  await page.goto(`${BASE}/estudio?tienda=google`);
  assert.equal(await page.getByText('Planes', { exact: true }).count(), 0, 'closed for the app from Google Play');
  // His own AI (docs/CONNECT.md): the box is his alone, and the key it makes knows the studio.
  await other.goto(`${BASE}/conecta`);
  assert.equal(await other.locator('input[name="studio"]').count(), 0, 'another administrator has no such box');
  await page.goto(`${BASE}/conecta`);
  await page.getByLabel('Nombre, para reconocerla').fill('Mi ChatGPT');
  await page.locator('input[name="studio"]').check();
  await shot('4-key');
  await page.getByRole('button', { name: 'Crear clave' }).click();
  const field = page.getByLabel('Cópiala ahora. No la volveremos a mostrar.');
  await field.waitFor();
  const headers = { authorization: `Bearer ${await field.inputValue()}` };
  const ask = async (tool, data) => (await page.request.post(`${BASE}/api/v1/${tool}`, { headers, data })).json();
  const price = await ask('studio_price', { prompt: 'Una calle al amanecer' });
  assert.equal(price.total_usd, 0.4);
  assert.equal((await ask('studio_make', { id: price.id, total_usd: 0.1 })).error, 'refused');
  assert.equal((await ask('studio_make', { id: price.id, total_usd: price.total_usd })).films[0].seconds, 10);
  assert.equal((await ask('studio_films', {})).items.length, 2);
  const open = await (await page.request.get(`${BASE}/api/v1`)).json();
  assert.ok(!open.tools.some(({ name }) => name.startsWith('studio')), 'nobody is told about the studio');
  await page.getByText('Hace videos en tu estudio').waitFor();
  assert.deepEqual(wrong, []);
  await browser.close();
  console.log('film ads: all good');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
