/**
 * Browser check of talking to Roxi (/roxi/chat): the microphone, her answers out loud, an ad written by voice and, with
 * an account, the notebook. The recognition and the voice of the telephone are stand-ins, because a browser without a
 * screen has neither: what is checked is ours, from what was heard to what is read.
 *
 *   npx next start &
 *   SHOTS=/tmp/shots node tests/e2e/roxi-voice.cjs
 *
 * With ACCOUNT=email PASSWORD=… of a member whose place is in Nicaragua, also the notebook.
 */
const { chromium } = require('playwright');
const fs = require('node:fs');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };
const LAST = '.wr-turn.is-last';

/** Runs in the page before anything of ours. `window.__mic` is who is listening; `window.__read`, what was said. */
const standIns = () => {
  window.__read = [];
  window.__hold = false;
  class Recognition {
    start() { window.__mic = this; window.__opened = (window.__opened ?? 0) + 1; }
    stop() { const mine = window.__mic === this; if (mine) window.__mic = null; setTimeout(() => this.onend?.(), 0); }
    hear(...parts) { this.onresult?.({ resultIndex: 0, results: parts.map((transcript) => Object.assign([{ transcript }], { isFinal: true })) }); }
  }
  window.SpeechRecognition = Recognition;
  class Utterance { constructor(text) { this.text = text; } }
  const queue = [];
  let on = false;
  const next = () => { const one = queue.shift(); if (!one) { on = false; return; } on = true; if (one.text.trim()) window.__read.push(one.text); const wait = () => (window.__hold ? setTimeout(wait, 20) : (one.onend?.(), next())); setTimeout(wait, 5); };
  const voices = [{ lang: 'en-US', name: 'English' }, { lang: 'es_US', name: 'Español' }];
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance });
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => voices, speak: (one) => { queue.push(one); if (!on) next(); }, cancel: () => { queue.length = 0; window.__cancelled = (window.__cancelled ?? 0) + 1; }, addEventListener() {}, removeEventListener() {} } });
};

(async () => {
  const browser = await chromium.launch(process.env.BASE && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', ignoreHTTPSErrors: Boolean(process.env.BASE) });
  await context.addInitScript(standIns);
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  const shot = (name, fullPage = false) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
  const said = () => page.locator(`${LAST} .wr-hers`).innerText();
  const read = () => page.evaluate(() => window.__read.splice(0));
  const listening = () => page.locator('.wr-box.is-hearing').waitFor();
  /** They speak, and the browser says that they finished. */
  const speak = async (text) => {
    await listening();
    await page.evaluate((words) => { const mic = window.__mic; mic.hear(words.split(' ').slice(0, 2).join(' '), words); }, text);
    await page.waitForTimeout(120);
    const live = await page.locator('.wr-box textarea').inputValue();
    await page.evaluate(() => window.__mic.stop());
    await page.locator(`${LAST} .wr-mine`, { hasText: text }).waitFor();
    await page.locator(`${LAST} .wr-hers`).waitFor();
    return live;
  };

  await page.goto(`${BASE}/roxi/chat`);
  await page.locator('.wr-mic').waitFor();
  await page.waitForTimeout(700);
  await shot('voice-1-hello');
  check((await page.locator('.wr-box button').count()) === 1, 'an empty box has the microphone, and nothing else to press');
  await page.locator('.wr-box textarea').fill('hola');
  check(await page.locator('.wr-box button[type="submit"]').isVisible() && (await page.locator('.wr-mic').count()) === 0, 'with something written, it sends');
  await page.locator('.wr-box textarea').fill('');

  await page.locator('.wr-mic').click();
  await listening();
  await shot('voice-2-listening');
  const live = await speak('quiero vender mi moto');
  check(live === 'quiero vender mi moto', `what she hears is seen while they speak (${live})`);
  check(/¿Cuánto pides\?/.test(await said()), 'she asks for the price of the bike');
  await listening();
  const first = (await read()).join(' ');
  check(/¿Cuánto pides\?/.test(first) && /Lo pongo después/.test(first), 'and says it out loud, with the choices');
  check((await page.evaluate(() => window.__opened)) === 2, 'then listens again by herself');
  await speak('mil doscientos dólares');
  await listening();
  await speak('usada');
  await listening();
  await read();
  await speak('tiene los papeles al día');
  await page.locator('.wr-ad').waitFor();
  await page.waitForTimeout(500);
  check(/Moto/.test(await said()) && /1,200/.test(await page.locator('.wr-price').innerText()), 'the ad is written');
  check((await read()).join(' ').includes('1200 dólares'), 'and read, with the amount as people say it');
  check((await page.locator('.wr-box.is-hearing').count()) === 0, 'when there is nothing to answer, the microphone stays closed');
  await page.locator(`${LAST} .wr-mine`).scrollIntoViewIfNeeded();
  await shot('voice-3-ad');

  // Silence, and a browser that does not allow it.
  await page.locator('.wr-mic').click();
  await listening();
  await page.evaluate(() => { const mic = window.__mic; mic.onerror({ error: 'no-speech' }); mic.stop(); });
  await page.locator('.wr-trouble').waitFor();
  check(/No te escuché/.test(await page.locator('.wr-trouble').innerText()), 'she says when she did not hear');
  await page.locator('.wr-mic').click();
  await listening();
  await page.evaluate(() => { const mic = window.__mic; mic.onerror({ error: 'not-allowed' }); mic.stop(); });
  await page.waitForTimeout(200);
  check(/Dale permiso/.test(await page.locator('.wr-trouble').innerText()), 'and when the browser does not let her');

  // Whoever writes is answered in silence, and may ask to hear it.
  await read();
  await page.locator('.wr-box textarea').fill('me están asaltando, soy de Nicaragua');
  await page.keyboard.press('Enter');
  await page.locator(`${LAST} .wr-phones`).first().waitFor();
  await page.waitForTimeout(500);
  check((await read()).length === 0, 'an answer to something written is not read by itself');
  await page.evaluate(() => { window.__hold = true; });
  await page.locator(`${LAST} .wr-hear`).click();
  await page.waitForTimeout(150);
  check((await page.locator(`${LAST} .wr-hear`).innerText()) === 'Callar', 'the button to hear it turns into the one to stop it');
  await page.evaluate(() => { window.__hold = false; });
  await page.waitForTimeout(500);
  check((await read()).join(' ').includes('Policía: 1 1 8'), 'a telephone is said one figure at a time');
  check((await page.locator(`${LAST} .wr-hear`).innerText()) === 'Escuchar', 'and the button is back when she finishes');

  // The ad goes on to the page where it is published.
  await page.locator('button.wr-clear').click();
  await page.locator('.wr-box textarea').fill('vendo cama matrimonial, casi nueva, en 200 dólares, en Masaya');
  await page.keyboard.press('Enter');
  await page.locator(`${LAST} .wr-chips button`, { hasText: 'Nada más' }).click();
  await page.locator('.wr-ad').waitFor();
  await page.waitForTimeout(400);
  await shot('voice-4-ad-written', true);
  await page.locator(`${LAST} .rx-cta`).click();
  await page.locator('.mk-ready').waitFor();
  check(/Lo escribiste con Roxi/.test(await page.locator('.mk-head').innerText()) && /Cama matrimonial/.test(await page.locator('.mk-ready').innerText()), 'and opens written, saying who wrote it');
  await shot('voice-5-ready');

  if (process.env.ACCOUNT) {
    await page.goto(`${BASE}/login?next=/roxi/chat`);
    await page.locator('main input[name=email]').fill(process.env.ACCOUNT);
    await page.locator('main input[name=password]').fill(process.env.PASSWORD);
    await page.locator('main form button[type=submit]').last().click();
    await page.waitForURL(/roxi\/chat/);
    await page.locator('.wr-mic').waitFor();
    await page.waitForTimeout(700);
    await shot('voice-6-member');
    check(/^Hola, /.test(await page.locator('.wr-hers').first().innerText()), 'she receives a member by name');
    await page.locator('.wr-mic').click();
    await speak('doña María me debe 200 de arroz');
    await listening();
    await speak('sí');
    await page.waitForTimeout(500);
    check(/Doña María te debe C\$\s?\d+ en total/.test(await said()), 'the notebook by voice, with a yes');
    for (const text of ['Carlos me debe 80', 'sí', 'vendí 900 y me costó 600', 'sí', 'gasté 200 en mercadería', 'sí']) { await page.locator('.wr-box textarea').fill(text); await page.keyboard.press('Enter'); await page.locator(`${LAST} .wr-mine`, { hasText: text }).waitFor(); await page.locator(`${LAST} .wr-hers`).waitFor(); await page.waitForTimeout(150); }
    const ask = async (text, name) => { await page.locator('.wr-box textarea').fill(text); await page.keyboard.press('Enter'); await page.locator(`${LAST} .wr-mine`, { hasText: text }).waitFor(); await page.locator(`${LAST} .wr-rows`).waitFor(); await page.waitForTimeout(500); await shot(name); };
    await ask('quién me debe', 'voice-7-owed');
    check((await page.locator(`${LAST} .wr-rows a[href^="https://wa.me/"]`).count()) >= 2, 'who owes, with a reminder ready to send');
    await ask('cómo va mi negocio', 'voice-8-business');
    check(/Ventas/.test(await said()), 'and how the day goes');
    await page.goto(`${BASE}/roxi/negocio`);
    check(/Doña María · /.test(await page.locator('main').innerText()), 'the same names are on the notebook page');
    await shot('voice-9-notebook', true);
  }

  const small = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  check(small, 'everything fits a phone');
  check(errors.length === 0, `no errors in the page ${JSON.stringify(errors)}`);
  await browser.close();
  console.log(failed ? `${failed} FAILED` : 'all good');
  process.exit(failed ? 1 : 0);
})();
