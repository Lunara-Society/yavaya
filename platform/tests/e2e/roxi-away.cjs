/**
 * Roxi without signal, in a real browser: kept with a button, the network cut off, and she answers (docs/roxi/AWAY.md).
 *   npm run build && npx next start, then: SHOTS=<dir> NODE_PATH=$(npm root -g) node tests/e2e/roxi-away.cjs
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
let bad = 0;
const check = (ok, what) => { if (!ok) bad += 1; console.log(ok ? 'ok  ' : 'BAD ', what); };

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/away-${name}.png` }); };

  await page.goto(`${BASE}/roxi/chat`, { waitUntil: 'networkidle' });
  const button = page.getByRole('button', { name: 'Usar a Roxi sin señal' });
  await button.scrollIntoViewIfNeeded();
  await shot('1-offer');
  await button.click();
  await page.getByText('Roxi ya funciona sin señal en este teléfono.').waitFor({ timeout: 60000 });
  await shot('2-kept');
  const weight = await page.evaluate(async () => { const kit = await caches.open('yavaya-sin-senal-1'); let total = 0; const all = await kit.keys(); for (const one of all) total += (await (await kit.match(one)).arrayBuffer()).byteLength; return { files: all.length, mb: total / 1e6 }; });
  console.log(`     ${weight.files} files, ${weight.mb.toFixed(2)} MB unpacked`);
  check(await page.evaluate(async () => { const kit = await caches.open('yavaya-sin-senal-1'); return !/Cerrar sesión|data-member/.test(await (await kit.match('/roxi/chat')).text()); }), 'what is kept has nobody in it');

  await context.setOffline(true);
  await page.close();
  const use = await context.newPage();
  use.on('pageerror', (error) => errors.push(error.message));
  await use.goto(`${BASE}/`, { waitUntil: 'load' }).catch((error) => console.log('     ', error.message.split('\n')[0]));
  check(new URL(use.url()).pathname === '/roxi/chat', 'the icon on the telephone leads to her when there is no signal');
  await use.getByText('Sin señal, pero aquí estoy').waitFor({ timeout: 15000 }).catch(() => undefined);
  check(await use.getByText('Sin señal, pero aquí estoy').isVisible(), 'she says that there is no signal, and what she can still do');
  const say = async (text) => {
    const before = await use.locator('.wr-turn').count();
    await use.locator('.wr-box textarea').fill(text);
    await use.locator('.wr-box button[type=submit]').click();
    await use.waitForFunction((n) => document.querySelectorAll('.wr-turn').length > n && document.querySelector('.wr-turn.is-last .wr-hers'), before, { timeout: 30000 });
    return use.locator('.wr-turn.is-last').innerText();
  };
  const snap = async (name) => { if (SHOTS) await use.waitForTimeout(900); if (SHOTS) await use.screenshot({ path: `${SHOTS}/away-${name}.png` }); };
  const sum = await say('me despidieron, gano 9000 al mes en Nicaragua desde enero de 2021 hasta hoy, ¿cuánto me toca?');
  check(/C\$/.test(sum) && /Sin señal: te contesté/.test(sum), 'works out what they are owed');
  await snap('3-sum');
  const help = await say('se está quemando mi casa en Nicaragua');
  check(await use.locator('.wr-turn.is-last a[href^="tel:"]').count() > 0, 'gives the emergency numbers, to be called');
  await snap('4-danger');
  const scam = await say('Me llegó este mensaje: "Felicidades, ganaste un premio de 5000 dólares. Manda tu código de WhatsApp para reclamarlo"');
  check(/código/i.test(scam) && /Sin señal: te contesté/.test(scam), 'reads a suspicious message');
  await snap('5-scam');
  check(/precio|lleva|Mira/i.test(await say('¿qué necesito para sacar la cédula en Nicaragua?')), 'tells what to bring for the cédula');
  await snap('6-paper');
  const later = await say('busca una moto en León');
  check(/ahora no hay señal/.test(later) && await use.getByRole('button', { name: 'Probar otra vez' }).or(use.locator('.wr-turn.is-last .wr-chips button')).first().isVisible(), 'does not make up what it has to look for');
  await snap('7-later');
  await use.goto(`${BASE}/roxi/lista`, { waitUntil: 'load' });
  check(await use.locator('h1').first().isVisible(), 'the shopping list opens too');
  await snap('8-list');
  await use.goto(`${BASE}/roxi/chat`, { waitUntil: 'load' });
  await context.setOffline(false);
  await use.reload({ waitUntil: 'networkidle' });
  check(!(await use.getByText('Sin señal, pero aquí estoy').isVisible()), 'and with signal everything is as always');
  await use.getByRole('button', { name: 'Quitar' }).click();
  await use.getByRole('button', { name: 'Usar a Roxi sin señal' }).waitFor();
  check(await use.evaluate(async () => !(await caches.has('yavaya-sin-senal-1'))), 'it can be taken off the telephone');
  check(errors.length === 0, `no errors in the pages${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
  await browser.close();
  console.log(bad ? `${bad} BAD` : 'all good');
  process.exit(bad ? 1 : 0);
})();
