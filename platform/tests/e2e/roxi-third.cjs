/**
 * Browser check of Roxi's third round: the conversation with free hands, a suspicious message, the shopping list in a market
 * without signal, her door for whoever has no account, what is shared from another app and, with an account, a
 * telephone that rings.
 *
 *   npx next start &
 *   SHOTS=/tmp/shots node tests/e2e/roxi-third.cjs
 *
 * With ACCOUNT=email PASSWORD=… also the member's list and the alerts. The microphone and the voice are stand-ins, as in
 * roxi-voice.cjs, and so is the browser's message service: a browser without a screen has none of them.
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };
const LAST = '.wr-turn.is-last';

const standIns = () => {
  window.__read = [];
  window.__hold = false;
  class Recognition {
    start() { window.__mic = this; window.__opened = (window.__opened ?? 0) + 1; }
    stop() { if (window.__mic === this) window.__mic = null; setTimeout(() => this.onend?.(), 0); }
    hear(words) { this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: words }], { isFinal: true })] }); }
  }
  window.SpeechRecognition = Recognition;
  class Utterance { constructor(text) { this.text = text; } }
  const queue = [];
  let on = false;
  const next = () => {
    const one = queue.shift();
    if (!one) { on = false; return; }
    on = true;
    if (one.text.trim()) window.__read.push(one.text);
    one.onstart?.();
    const wait = () => { one.onboundary?.(); if (window.__hold) setTimeout(wait, 60); else { one.onend?.(); next(); } };
    setTimeout(wait, 15);
  };
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance });
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [{ lang: 'es_US', name: 'Español' }], speak: (one) => { queue.push(one); if (!on) next(); }, cancel: () => { queue.length = 0; }, addEventListener() {}, removeEventListener() {} } });
};

(async () => {
  const browser = await chromium.launch(process.env.BASE && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', ignoreHTTPSErrors: Boolean(process.env.BASE) };
  const context = await browser.newContext(phone);
  await context.addInitScript(standIns);
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  const shot = (name, from = page, fullPage = false) => from.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
  const write = async (text, from = page) => { await from.locator('.wr-box textarea').fill(text); await from.keyboard.press('Enter'); await from.locator(`${LAST} .wr-mine`, { hasText: text.slice(0, 40) }).waitFor(); await from.locator(`${LAST} .wr-hers`).waitFor(); await from.waitForTimeout(250); return from.locator(`${LAST} .wr-hers`).innerText(); };

  // Her door, without an account.
  await page.goto(`${BASE}/`);
  await page.locator('a.roxi-launch').waitFor();
  await page.waitForTimeout(900);
  await shot('third-1-home');
  check((await page.locator('main a[href="/roxi/chat"]').count()) === 1, 'the home page leads to her, for everybody');
  await page.locator('a.roxi-launch').click();
  await page.waitForURL(/\/roxi\/chat/);
  check((await page.locator('.roxi-launch').count()) === 0, 'and where she already is there is no second button');

  // Free hands.
  await page.locator('.wr-free').waitFor();
  await page.waitForTimeout(500);
  await shot('third-2-chat');
  await page.locator('.wr-free').click();
  await page.locator('.st .st-face canvas, .st .st-face svg').first().waitFor();
  await page.waitForTimeout(900);
  await shot('third-3-listening');
  const open = () => page.evaluate(() => window.__opened ?? 0);
  check((await page.locator('.st-chips.is-example button').count()) === 3, 'and says what can be asked of her');
  check((await open()) === 1 && /Te escucho/.test(await page.locator('.st-says').innerText()), 'with free hands she listens at once');
  const speak = async (text) => { await page.waitForFunction(() => window.__mic); await page.evaluate((words) => window.__mic.hear(words), text); await page.waitForTimeout(150); const seen = await page.locator('.st-says').innerText(); await page.evaluate(() => window.__mic.stop()); return seen; };
  await page.evaluate(() => { window.__hold = true; });
  check((await speak('apunta arroz, dos libras de queso y jabón')).startsWith('apunta arroz'), 'what is heard is read from far');
  await page.waitForFunction(() => window.__read.length > 0);
  await page.waitForTimeout(700);
  await shot('third-4-speaking');
  check(/Apunté arroz, dos libras de queso y jabón/.test(await page.locator('.st-says').innerText()), 'and so is what she says, as she says it');
  await page.evaluate(() => { window.__hold = false; });
  await page.waitForFunction((n) => (window.__opened ?? 0) > n, 1);
  check(true, 'she listens again after every answer');
  await speak('ya compré el arroz a 38');
  await page.waitForFunction((n) => (window.__opened ?? 0) > n, 2);
  // Silence: she stops, and the choices stay.
  await page.evaluate(() => { const mic = window.__mic; mic.onerror?.({ error: 'no-speech' }); mic.stop(); });
  await page.locator('.st-says', { hasText: 'No te escuché' }).waitFor();
  await page.waitForTimeout(400);
  await shot('third-5-quiet');
  check((await open()) === 3, 'and with silence she does not go on opening the microphone');
  await page.locator('.st-side').first().click();
  check((await page.locator('.st').count()) === 0 && /Taché arroz/.test(await page.locator(`${LAST} .wr-hers`).innerText()), 'leaving, the answer is there, whole');

  // A message that they were sent.
  await write('¿Será una estafa?');
  const scam = await write('Felicidades! Usted ha ganado un carro 0 km. Para liberar su premio deposite 500 hoy mismo en http://bit.ly/x');
  await page.waitForTimeout(500);
  await shot('third-6-scam');
  check((await page.locator(`${LAST} .wr-warn.is-stop svg`).count()) === 1, 'a stop sign, before a word is read');
  check(/Esto parece una estafa/.test(scam) && /Un premio de verdad no se paga/.test(scam) && /acortado/.test(scam), 'she says that it looks like a scam, and why');
  const doubt = await write('me mandaron este mensaje: Señora, encontramos a su perrito, escríbame para mandarle las fotos');
  check(/te piden dinero, un código o tus datos/.test(doubt), 'when she is not sure she asks what they want');
  await page.locator(`${LAST} .wr-chips button`, { hasText: 'Sí, dinero' }).click();
  await page.locator(`${LAST} .wr-hers`, { hasText: 'no mandes nada todavía' }).waitFor();
  check(true, 'and that decides');

  // Shared from another app of the telephone.
  const shared = await page.request.post(`${BASE}/roxi/compartir`, { multipart: { title: '', text: 'BANCO: su cuenta será bloqueada, confirme su clave', url: 'http://banco-x.top' }, maxRedirects: 0 });
  const to = shared.headers().location ?? '';
  check(shared.status() === 303 && to.startsWith('/roxi/chat#di=') && !to.includes('?'), 'what is shared arrives after the "#", where no server sees it');
  await page.goto('about:blank');
  await page.goto(`${BASE}${to}`);
  await page.locator(`${LAST} .wr-hers`, { hasText: 'Esto parece una estafa' }).waitFor();
  check(/banco-x\.top/.test(await page.locator(`${LAST} .wr-hers`).innerText()), 'and is read, with where its link leads');

  // The list, in the market.
  await page.goto(`${BASE}/roxi/lista`);
  await page.locator('.li-row').first().waitFor();
  await page.waitForTimeout(500);
  check((await page.locator('.li-row').count()) === 3 && (await page.locator('.li-row.is-done').count()) === 1, 'what was said is on the list');
  await page.locator('.li-add input').fill('tomate a 15, tortillas');
  await page.keyboard.press('Enter');
  await page.locator('.li-row', { hasText: 'Tortillas' }).waitFor();
  await page.waitForTimeout(500);
  await shot('third-7-list');
  await page.waitForFunction(async () => Boolean(await (await caches.open('yavaya-lista-1')).match('/roxi/lista')) || (await navigator.serviceWorker.ready, false), null, { timeout: 8000 }).catch(() => undefined);
  await page.reload();
  await page.locator('.li-row').first().waitFor();
  await page.waitForTimeout(800);
  await context.setOffline(true);
  await page.reload();
  await page.locator('.li-row', { hasText: 'Tortillas' }).waitFor();
  await page.locator('.li-tick', { hasText: 'Jabón' }).click();
  await page.waitForTimeout(500);
  check((await page.locator('.li-row.is-done').count()) === 2, 'without signal it opens and is crossed out');
  await context.setOffline(false);
  await page.reload();
  await page.locator('.li-row').first().waitFor();
  check((await page.locator('.li-row.is-done').count()) === 2, 'and nothing is lost');
  for (const thing of await page.locator('.li-row:not(.is-done) .li-tick').all()) await thing.click({ noWaitAfter: true }).catch(() => undefined);
  while (await page.locator('.li-row:not(.is-done) .li-tick').count()) { await page.locator('.li-row:not(.is-done) .li-tick').first().click(); await page.waitForTimeout(350); }
  await page.locator('.li-all').waitFor();
  await page.waitForTimeout(400);
  await shot('third-8-all');
  await page.locator('.li-do button', { hasText: 'Quitar lo comprado' }).click();
  await page.locator('.li-usual button', { hasText: 'Arroz' }).click();
  await page.locator('.li-row', { hasText: 'Arroz' }).waitFor();
  check(true, 'what they always buy is one touch');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  check(wide, 'everything fits a phone');

  if (process.env.ACCOUNT) {
    const mine = await browser.newContext({ ...phone, permissions: ['notifications'] });
    await mine.addInitScript(standIns);
    // The browser's message service: an address of the right shape, that nobody answers at.
    await mine.addInitScript(() => {
      const point = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';
      const phone = () => { const endpoint = localStorage.getItem('__phone'); return endpoint && { endpoint, toJSON: () => ({ endpoint, keys: { p256dh: point, auth: 'BTBZMqHH6r4Tts7J_aSIgg' } }), unsubscribe: async () => { localStorage.removeItem('__phone'); return true; } }; };
      if (!('PushManager' in window)) window.PushManager = class {};
      PushManager.prototype.getSubscription = async () => phone();
      PushManager.prototype.subscribe = async () => { localStorage.setItem('__phone', `https://fcm.googleapis.com/fcm/send/e2e-${Math.random()}`); return phone(); };
      Object.defineProperty(Notification, 'permission', { get: () => 'granted' });
      Notification.requestPermission = async () => 'granted';
    });
    // And the address is of nobody, so the message service would say that it does not exist: what the server does with a real one is in tests/integration/alerts.test.ts.
    let rings = false;
    await mine.route('**/api/push', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      const asked = route.request().postDataJSON();
      if (asked.do === 'save') rings = true;
      if (asked.do === 'forget') rings = false;
      return route.fulfill({ json: asked.do === 'here' ? { ok: true, here: rings } : { ok: true, rang: true } });
    });
    const own = await mine.newPage();
    own.setDefaultTimeout(20_000);
    own.on('pageerror', (error) => errors.push(String(error)));
    await own.goto(`${BASE}/login?next=/roxi/chat`);
    await own.locator('main input[name=email]').fill(process.env.ACCOUNT);
    await own.locator('main input[name=password]').fill(process.env.PASSWORD);
    await own.locator('main form button[type=submit]').last().click();
    await own.waitForURL((url) => url.pathname === '/roxi/chat');
    await write('recordame regar las plantas todos los días a las 6 de la mañana', own);
    await own.locator(`${LAST} .wr-chips button`, { hasText: 'Sí, guárdalo' }).click();
    await own.locator(`${LAST} .pa button`).waitFor();
    await own.waitForTimeout(400);
    await shot('third-9-reminder', own);
    await own.locator(`${LAST} .pa button`).click();
    await own.locator(`${LAST} .pa-says`, { hasText: 'Este teléfono ya suena' }).waitFor();
    await own.waitForTimeout(300);
    await shot('third-10-rings', own);
    check(true, 'after a reminder, one touch and the telephone rings');
    // What the telephone shows, from the worker itself. The browser without a screen refuses alerts, so this is the whole one, with a profile of its own.
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'yavaya-'));
    const whole = await chromium.launchPersistentContext(profile, { channel: 'chromium', permissions: ['notifications'] });
    const ringing = await whole.newPage();
    await ringing.goto(`${BASE}/roxi/lista`);
    await ringing.evaluate(async () => { await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready; });
    const devtools = await whole.newCDPSession(ringing);
    const registered = new Promise((done) => { devtools.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => { const one = registrations.find((r) => !r.isDeleted); if (one) done(one.registrationId); }); });
    await devtools.send('ServiceWorker.enable');
    const registrationId = await registered;
    await devtools.send('ServiceWorker.deliverPushMessage', { origin: new URL(BASE).origin, registrationId, data: JSON.stringify({ title: 'Regar las plantas', body: 'Roxi te lo recuerda · 6:00 a. m.', url: '/roxi/memory', tag: 'x', actions: [{ action: 'done', title: 'Listo' }, { action: 'later', title: 'En 10 minutos' }] }) });
    const shown = await ringing.evaluate(async () => { for (let i = 0; i < 40; i += 1) { const all = await (await navigator.serviceWorker.ready).getNotifications(); if (all.length) return all.map((one) => [one.title, one.body, one.actions.length]); await new Promise((next) => setTimeout(next, 100)); } return []; });
    check(shown[0]?.[0] === 'Regar las plantas' && shown[0]?.[2] === 2, `the alert has the reminder's own words and two answers (${JSON.stringify(shown)})`);
    await whole.close();
    fs.rmSync(profile, { recursive: true, force: true });
    await own.goto(`${BASE}/settings#notifications`);
    await own.locator('.pa .pa-off').waitFor();
    await own.locator('.pa').scrollIntoViewIfNeeded();
    await shot('third-11-settings', own);
    await own.locator('.pa .pa-off').click();
    await own.locator('.pa .pa-on').waitFor();
    check(true, 'and it is turned off in the settings');
    await own.goto(`${BASE}/roxi/chat`);
    await write('apunta café y azúcar en mi lista', own);
    await own.goto(`${BASE}/roxi/lista`);
    await own.locator('.li-row', { hasText: 'Café' }).waitFor();
    await own.locator('.li-tick', { hasText: 'Café' }).click();
    await own.waitForTimeout(1800);
    const other = await (await browser.newContext({ ...phone, storageState: await mine.storageState() })).newPage();
    await other.goto(`${BASE}/roxi/chat`);
    await other.evaluate(() => localStorage.removeItem('yavaya.lista'));
    await other.goto(`${BASE}/roxi/lista`);
    await other.locator('.li-row.is-done', { hasText: 'Café' }).waitFor();
    check(true, 'the list is the same on their other telephone');
    // The telephone is of the whole family.
    await mine.clearCookies();
    await own.goto(`${BASE}/roxi/lista`);
    await own.locator('.li-add').waitFor();
    await own.waitForTimeout(600);
    check((await own.locator('.li-row').count()) === 0, 'after they sign out, whoever opens it there does not see their list');
  }
  check(errors.length === 0, `no errors in the page ${JSON.stringify(errors)}`);
  console.log(failed ? `${failed} FAILED` : 'all good');
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
