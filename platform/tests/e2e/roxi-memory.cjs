/**
 * Browser check of what Roxi remembers: the permission, "Mis cosas con Roxi",
 * private things and their PIN, and forgetting. Against a LOCAL build:
 *
 *   npx tsx --conditions=react-server tests/e2e/roxi-plans-setup.ts > /tmp/roxi-plans.json
 *   ROXI_KEY=… npx next start &
 *   SETUP=/tmp/roxi-plans.json SHOTS=/tmp/shots node tests/e2e/roxi-memory.cjs
 */
const { chromium } = require('playwright');
const fs = require('node:fs');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
const setup = JSON.parse(fs.readFileSync(process.env.SETUP ?? '/tmp/roxi-plans.json', 'utf8'));
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed += 1;
};
const seen = (locator) => locator.first().waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false);
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function signIn(context, who) {
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="email"]', who.email);
  await page.fill('input[name="password"]', who.password);
  await Promise.all([page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 60_000 }), page.click('form:has(input[name="password"]) button[type="submit"]')]);
  return page;
}

/** Every button and link a thumb has to hit, at least 40 px tall. */
const small = (page, scope) =>
  page.evaluate((root) => [...document.querySelectorAll(`${root} button, ${root} summary, ${root} a, ${root} select, ${root} input:not([type=hidden])`)].filter((el) => el.offsetParent && (el.closest('.mm-switch') ?? el).getBoundingClientRect().height < 40).map((el) => `${el.tagName} ${(el.textContent || el.name).trim().slice(0, 30)}`), scope);

async function submit(page, button) {
  const before = page.url();
  await button.click();
  await page.waitForURL((url) => url.href !== before, { waitUntil: 'load', timeout: 30_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle').catch(() => undefined);
}

(async () => {
  const browser = await chromium.launch();
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'es-NI', timezoneId: 'America/Managua' });
  const page = await signIn(phone, setup.plain);
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto(`${BASE}/roxi/memory`);
  check(await seen(page.locator('.mm-ask a[href="/roxi/memory/permiso"]')), 'the page asks for the permission until it is answered');
  await page.screenshot({ path: `${SHOTS}/1-pagina-vacia.png`, fullPage: true });

  await page.click('.mm-ask a');
  await page.waitForURL(/permiso/);
  check(!(await page.isChecked('input[name="general"]')) && !(await page.isChecked('input[name="sensitive"]')), 'both switches start off');
  check(!(await page.locator('input[name="sensitive"]').isVisible()), 'health, money and faith cannot be switched on alone');
  await page.screenshot({ path: `${SHOTS}/2-permiso.png`, fullPage: true });
  check(await fits(page), 'the permission fits a phone');
  check((await small(page, '.mm-permit')).length === 0, `thumbs reach every control (${(await small(page, '.mm-permit')).join(', ')})`);
  // From the keyboard, as well as by touch.
  await page.focus('input[name="general"]');
  await page.keyboard.press('Space');
  check(await page.locator('input[name="sensitive"]').isVisible(), 'the second switch opens with the first');
  await page.check('input[name="sensitive"]');
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${SHOTS}/3-permiso-si.png`, fullPage: true });
  await submit(page, page.locator('.mm-permit button[type="submit"]'));
  check(await seen(page.locator('.rx-banner.is-good')), 'the answer is saved and said');

  const add = async (title, topic) => {
    await page.fill('#fact .mm-add input[name="title"]', title);
    await page.selectOption('#fact .mm-add select[name="topic"]', topic);
    await submit(page, page.locator('#fact .mm-add button'));
  };
  await add('Vendo pan de coco los domingos', 'work');
  await add('Mi hija Sofía cumple el 17 de junio', 'family');
  await add('Me gusta que me hablen despacio', 'likes');
  await add('Quiero abrir mi propia panadería', 'plans');
  check((await page.locator('#fact .mm-kept').count()) === 4, 'four everyday things, each under its topic');
  await add('Soy alérgica al maní', 'health');
  check((await page.locator('#fact .mm-kept').count()) === 4 && (await seen(page.locator('#privado .rx-item-title', { hasText: 'maní' }))), 'health goes to the private things by itself');
  await add('El pin de la tarjeta es 4821', 'me');
  check(await seen(page.locator('[role="alert"]')), 'a PIN is refused, with the reason');
  check((await page.locator('.rx-item-title', { hasText: '4821' }).count()) === 0, 'and is nowhere on the page');

  // Correct one.
  const bread = page.locator('#fact .mm-kept', { hasText: 'pan de coco' });
  await bread.locator('summary').click();
  await bread.locator('input[name="title"]').fill('Vendo pan de coco sábados y domingos');
  await bread.screenshot({ path: `${SHOTS}/4-corregir.png` });
  await submit(page, bread.locator('details button[type="submit"]'));
  check(await seen(page.locator('#fact .rx-item-title', { hasText: 'sábados y domingos' })), 'a correction is saved');
  await submit(page, page.locator('#fact .mm-kept', { hasText: 'Sofía' }).locator('button', { hasText: 'privad' }));
  check(await seen(page.locator('#privado .rx-item-title', { hasText: 'Sofía' })), 'one thing can be made private');

  await page.goto(`${BASE}/roxi/memory`);
  await page.screenshot({ path: `${SHOTS}/5-pagina.png`, fullPage: true });
  check(await fits(page), 'the memory page fits a phone');
  const tight = await small(page, '#fact, #privado');
  check(tight.length === 0, `thumbs reach every control (${tight.join(', ')})`);

  // The PIN.
  await page.click('#privado details.mm-lock summary');
  await page.fill('#privado .mm-pins input[name="pin"]', '7306');
  await page.fill('#privado .mm-pins input[name="again"]', '7306');
  await submit(page, page.locator('#privado .mm-pins button'));
  check(await seen(page.locator('#privado .mm-lock', { hasText: ':' })), 'with a PIN, it says until when they stay open');
  await page.locator('#privado').screenshot({ path: `${SHOTS}/6-privado-abierto.png` });
  await submit(page, page.locator('#privado .mm-lock > form button'));
  check((await page.locator('#privado .rx-item-title').count()) === 0 && !(await page.content()).includes('maní'), 'closed: not one word of them is in the page');
  await page.locator('#privado').screenshot({ path: `${SHOTS}/7-privado-cerrado.png` });
  await page.goBack({ waitUntil: 'load' }).catch(() => undefined);
  await page.waitForLoadState('networkidle').catch(() => undefined);
  check(!(await page.content()).includes('maní'), 'and Back does not bring them back');
  await page.goto(`${BASE}/roxi/memory`);
  await page.fill('#privado input[name="pin"]', '7307');
  await submit(page, page.locator('#privado .rx-cta'));
  check(await seen(page.locator('[role="alert"]')), 'a wrong PIN is refused');
  await page.fill('#privado input[name="pin"]', '7306');
  await submit(page, page.locator('#privado .rx-cta'));
  check(await seen(page.locator('#privado .rx-item-title', { hasText: 'maní' })), 'the right one opens them');
  // Ten minutes later, on a page nobody touched. In a browser of its own: a faked clock is the whole context's, and it also stops screenshots.
  const after = await browser.newContext({ storageState: await phone.storageState() });
  const later = await after.newPage();
  await later.clock.install();
  await later.goto(`${BASE}/roxi/memory`);
  const reloaded = later.waitForEvent('load', { timeout: 15_000 }).then(() => true, () => false);
  await later.clock.runFor(11 * 60_000);
  check(await reloaded, 'when the minutes end, the page shuts them by itself');
  await after.close();

  // The same page on a computer, and in daylight.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE}/roxi/memory`);
  await page.screenshot({ path: `${SHOTS}/8-pagina-computadora.png`, fullPage: true });
  await page.goto(`${BASE}/roxi/memory/permiso`);
  await page.screenshot({ path: `${SHOTS}/9-permiso-computadora.png` });
  await phone.addCookies([{ name: 'yav_theme', value: 'light', url: BASE }]);
  await page.goto(`${BASE}/roxi/memory/permiso`);
  await page.screenshot({ path: `${SHOTS}/10-permiso-claro.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/roxi/memory`);
  await page.screenshot({ path: `${SHOTS}/11-pagina-claro.png`, fullPage: true });

  // Forgetting: everything, the permission too.
  await page.check('#olvidar input[name="confirm"]');
  await submit(page, page.locator('#olvidar button[type="submit"]'));
  check((await page.locator('.rx-item-title').count()) === 0 && (await seen(page.locator('.mm-ask a.rx-cta'))), 'forget everything empties the page and asks again');
  check(errors.length === 0, `no page errors (${errors.join(' | ')})`);

  await browser.close();
  console.log(failed === 0 ? '\nAll good.' : `\n${failed} check(s) failed.`);
  process.exitCode = failed === 0 ? 0 : 1;
})();
