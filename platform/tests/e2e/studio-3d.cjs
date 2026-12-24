/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script run outside the build */
/**
 * Our own 3D studio on a phone (docs/STUDIO-3D.md): who has no pass finds the
 * door and is not let in; who has one chooses each set, puts a photo and words,
 * and makes a picture and a video, which stay on the telephone. See README.md.
 *
 *   node tests/e2e/studio-3d.cjs /tmp/studio-3d.json /tmp/shots
 *
 * FILM=1 also makes a whole video. Without a graphics card that takes a quarter of an hour.
 */
const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

const [people, shots] = process.argv.slice(2);
const setup = JSON.parse(readFileSync(people, 'utf8'));
const BASE = process.env.BASE ?? 'http://localhost:3000';
const PHOTO = path.join(__dirname, '../../public/art/market-960.webp');

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const visit = async (email) => {
    const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'es-NI' });
    const page = await context.newPage();
    page.setDefaultTimeout(120_000);
    if (!email) return page;
    await page.goto(`${BASE}/login`);
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', setup.password);
    await Promise.all([page.waitForURL((url) => !url.pathname.startsWith('/login')), page.click('form:has(input[name="password"]) button[type="submit"]')]);
    return page;
  };
  const shot = async (page, name, fullPage = true) => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} fits the phone`);
    await page.screenshot({ path: `${shots}/${name}.png`, fullPage });
  };

  // The door, for a stranger and for a member without a pass. The studio of the outside engines is not theirs either.
  for (const email of [null, setup.outside]) {
    const page = await visit(email);
    await page.goto(`${BASE}/estudio`);
    assert.equal(new URL(page.url()).pathname, '/estudio/3d');
    await page.getByRole('heading', { name: 'Tu negocio en 3D, hecho en tu teléfono' }).waitFor();
    assert.equal(await page.locator('canvas').count(), 0, 'no studio without a pass');
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((next) => setTimeout(next, 60)); } scrollTo(0, 0); });
    await shot(page, email ? '1-door-member' : '0-door');
    await page.context().close();
  }

  const page = await visit(setup.inside);
  const wrong = [];
  const sent = [];
  page.on('console', (message) => message.type() === 'error' && wrong.push(message.text()));
  page.on('pageerror', (error) => wrong.push(String(error)));
  page.on('request', (request) => request.method() !== 'GET' && sent.push(`${request.method()} ${new URL(request.url()).pathname}`));
  await page.goto(`${BASE}/estudio/3d`);
  const canvas = page.locator('.e3-frame canvas');
  const ready = async () => { await page.getByText('Preparando la escena').waitFor({ state: 'detached' }); await page.waitForTimeout(3500); };
  /** How many different colours are in the picture: a set that failed is one flat colour. */
  const colours = () => canvas.evaluate((from) => {
    const small = Object.assign(document.createElement('canvas'), { width: 48, height: 48 });
    const pen = small.getContext('2d');
    pen.drawImage(from, 0, 0, 48, 48);
    const { data } = pen.getImageData(0, 0, 48, 48);
    return new Set(Array.from({ length: 48 * 48 }, (_, i) => `${data[i * 4] >> 4},${data[i * 4 + 1] >> 4},${data[i * 4 + 2] >> 4}`)).size;
  });
  await ready();
  await page.locator('input[type="file"]').setInputFiles(PHOTO);
  await page.getByLabel('Nombre').fill('Mercado La Unión');
  await page.getByLabel('Precio').fill('C$ 180');
  await page.getByLabel('Una frase').fill('Fruta fresca todos los días');
  await page.getByLabel('Contacto').fill('WhatsApp 8888 0000');
  for (const name of ['Letras', 'Fotos', 'Vitrina', 'Caja', 'Bolsa', 'Frasco', 'Botella', 'Valla']) {
    await page.locator('.e3-sets label', { hasText: name }).click();
    await page.waitForTimeout(3000);
    const many = await colours();
    assert.ok(many > 25, `${name} is a picture (${many} colours)`);
    await canvas.screenshot({ path: `${shots}/set-${name.toLowerCase()}.png` });
  }
  await shot(page, '2-studio');
  await page.locator('.e3-pick label', { hasText: 'Cuadrado' }).click();
  await page.locator('.e3-pick label', { hasText: '6 segundos' }).click();
  await page.waitForTimeout(2500);
  const make = async (button, kind) => {
    await page.getByRole('button', { name: button }).click();
    await page.getByRole('button', { name: 'Cancelar' }).waitFor();
    await page.waitForTimeout(4000);
    await shot(page, `3-making-${kind}`, false);
    const saved = page.getByRole('link', { name: 'Guardar' });
    await saved.waitFor({ timeout: 40 * 60_000 });
    const bytes = await saved.evaluate(async (link) => {
      // Read as the page can: from what it has just made.
      const shown = document.querySelector('.e3-result');
      const answer = await new Promise((done, fail) => { const ask = new XMLHttpRequest(); ask.open('GET', link.href); ask.responseType = 'arraybuffer'; ask.onload = () => done(ask.response); ask.onerror = fail; ask.send(); }).catch(() => null);
      return answer ? Array.from(new Uint8Array(answer)) : shown ? [] : null;
    });
    assert.ok(bytes, 'something was made');
    if (bytes.length) writeFileSync(`${shots}/made.${kind === 'film' ? 'mp4' : 'jpg'}`, Buffer.from(bytes));
    await shot(page, `4-made-${kind}`, false);
    await page.getByRole('button', { name: 'Hacer otro' }).click();
  };
  await make('Hacer una foto', 'photo');
  if (process.env.FILM) await make('Hacer el video', 'film');

  await page.getByText('US$2 al mes. Se renueva el', { exact: false }).waitFor();
  assert.deepEqual(sent.filter((one) => !one.includes('/api/')), [], 'nothing of the member is sent');
  assert.deepEqual(wrong, [], 'no errors in the page');
  await browser.close();
  console.log('ok');
})().catch((error) => { console.error(error); process.exit(1); });
