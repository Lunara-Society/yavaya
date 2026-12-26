/* "Roxi te felicita" (docs/roxi/GREETING.md): a name becomes a video file on the telephone, and nothing of it leaves. BASE, SHOTS, OUT (keeps the file). */
const { chromium } = require('playwright');
const { statSync } = require('node:fs');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const { SHOTS, OUT } = process.env;
let failed = 0;
const check = (good, what) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${what}`); if (!good) failed += 1; };
(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'], ...(process.env.BASE && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}) });
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'es-NI', permissions: ['microphone'], ignoreHTTPSErrors: Boolean(process.env.BASE) });
  const page = await context.newPage();
  const left = []; const errors = [];
  page.on('request', (request) => left.push(decodeURIComponent(`${request.url()} ${request.postData() ?? ''}`))); page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${BASE}/felicita`, { waitUntil: 'networkidle' });
  const name = page.locator('.fe-field input').first();
  await page.getByRole('button', { name: 'Hacer el video' }).click();
  check(await page.getByText('Escribe primero un nombre').isVisible(), 'it asks for a name first');
  await page.getByText('Cumpleaños', { exact: true }).click();
  await name.fill('Zoraida 555-1234');
  check((await name.inputValue()) === 'Zoraida -', 'a name has letters and no numbers');
  await name.fill('Zoraida');
  await page.locator('.fe-field input').nth(1).fill('Ñusta y Beto');
  await page.getByText('Con mis palabras').click();
  await page.locator('.fe textarea').fill('Gracias por cuidarme cuando estuve lejos.');
  // The microphone of the test beeps; two seconds of it are enough.
  await page.getByRole('button', { name: 'Grabar' }).click();
  await page.waitForTimeout(2600);
  await page.getByRole('button', { name: 'Ya terminé' }).click();
  check(await page.getByText('Tu voz ya está').waitFor({ timeout: 8000 }).then(() => true, () => false), 'it records a voice');
  await page.locator('input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 1000; const p = c.getContext('2d'); p.fillStyle = '#7fb0c8'; p.fillRect(0, 0, 800, 1000); p.fillStyle = '#b5794f'; p.beginPath(); p.arc(400, 430, 220, 0, 7); p.fill(); return c.toDataURL('image/png').split(',')[1]; }), 'base64') });
  check(await page.getByRole('button', { name: 'Quitar' }).nth(1).waitFor({ timeout: 5000 }).then(() => true, () => false), 'it takes a photo');
  const began = Date.now();
  await page.getByRole('button', { name: 'Hacer el video' }).click();
  check(await page.getByText('No cierres esta página').isVisible(), 'it says that it is working, and where');
  const done = await page.locator('.fe-screen video').waitFor({ timeout: 280000 }).then(() => true, () => false);
  check(done, `the video is written (${Math.round((Date.now() - began) / 1000)} s here)`);
  if (done) {
    const film = await page.evaluate(async () => {
      const video = document.querySelector('.fe-screen video');
      if (video.readyState < 1) await new Promise((yes) => { video.onloadedmetadata = yes; });
      return { seconds: video.duration, width: video.videoWidth, height: video.videoHeight };
    });
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Guardar el video' }).click()]);
    const size = statSync(await file.path()).size;
    if (OUT) await file.saveAs(OUT);
    check(film.seconds >= 16.9 && film.seconds < 22.2 && film.width === 720 && film.height === 1280, `it lasts ${film.seconds.toFixed(1)} s and is ${film.width} by ${film.height}`);
    check(size > 300_000 && size < 5_500_000, `it weighs ${(size / 1e6).toFixed(1)} MB`);
    check(file.suggestedFilename() === 'feliz-cumple-zoraida.mp4', `the file is called ${file.suggestedFilename()}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/greeting-made.png` });
  }
  check(!left.some((one) => /Zoraida|Ñusta|cuidarme/i.test(one)), 'no name, word, voice or photo left the telephone');

  await page.evaluate(() => { window.open = (url) => { window.__sent = url; return null; }; });
  await page.getByRole('button', { name: 'Mandar solo el enlace' }).click();
  const sent = new URL(await page.evaluate(() => window.__sent)).searchParams.get('text');
  check(sent.startsWith('¡Feliz cumpleaños, Zoraida!') && sent.includes('/felicita#o=birthday'), 'the link carries it after the "#"');
  left.length = 0;
  const other = await context.newPage();
  other.on('request', (request) => left.push(decodeURIComponent(`${request.url()} ${request.postData() ?? ''}`))); other.on('pageerror', (error) => errors.push(error.message));
  await other.goto(sent.split(' ').pop().replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: 'networkidle' });
  check(/Zoraida, esto es para ti/.test(await other.locator('h1').innerText()), 'whoever opens it is called by their name');
  await other.getByRole('button', { name: 'Abrir' }).click();
  check(await other.getByRole('button', { name: 'Parar' }).waitFor({ timeout: 5000 }).then(() => true, () => false), 'and it plays');
  check(!left.some((one) => /Zoraida|Ñusta/i.test(one)), 'and still nobody is told the name');
  await other.getByRole('button', { name: 'Hacer uno para alguien' }).click();
  check(await other.getByRole('button', { name: 'Hacer el video' }).isVisible(), 'and from there they make another');
  await other.goto(`${BASE}/felicita?x=1#o=birthday&p=${encodeURIComponent('<b>Llama 8888-0000 estafa.com</b>')}&d=${encodeURIComponent('www.malo.com')}&m=99`, { waitUntil: 'networkidle' });
  const bad = await other.locator('.fe-open').innerText();
  check(!/8888|estafa|malo|www/i.test(bad) && /Esto es para ti/.test(bad), 'a link with an address or a telephone in it shows none of them');
  check(errors.length === 0, `no errors on the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await browser.close();
  console.log(failed ? `${failed} FAILED` : 'all good');
  process.exit(failed ? 1 : 0);
})();
