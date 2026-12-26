/**
 * Browser check of "¿Qué bus me lleva?" (docs/BUS.md), without an account: which bus, from two places written by hand; from where the
 * telephone is; riding, with the telephone moving over the road of the bus; without signal; the page of a route; and what Roxi says.
 *
 *   npx next start &
 *   SHOTS=/tmp/shots node tests/e2e/bus.cjs
 *
 * BASE=https://yavaya.lat tries the live site: it changes nothing there.
 */
const { chromium } = require('playwright');
const fs = require('node:fs');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };
const LIVE = Boolean(process.env.BASE);
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', ignoreHTTPSErrors: LIVE };
/** The road of a line, as the page opens it (src/ui/bus/network.ts). */
function decode(text) {
  const points = []; let [at, lat, lon] = [0, 0, 0];
  const read = () => { let [shift, value, byte] = [0, 0, 0]; do { byte = text.charCodeAt(at) - 63; at += 1; value |= (byte & 31) << shift; shift += 5; } while (byte >= 32); return value & 1 ? ~(value >> 1) : value >> 1; };
  while (at < text.length) { lat += read(); lon += read(); points.push([lat / 1e5, lon / 1e5]); }
  return points;
}

(async () => {
  const browser = await chromium.launch(LIVE && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
  const errors = []; const asked = [];
  const fresh = async (options = {}) => {
    const context = await browser.newContext({ ...PHONE, ...options });
    // Said, not heard: what she says and when it shakes.
    await context.addInitScript(() => {
      window.__said = []; window.__shook = [];
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
      speechSynthesis.getVoices = () => [{ lang: 'es-US', name: 'Stand-in', localService: true, default: true, voiceURI: 'x' }];
      speechSynthesis.speak = (one) => { window.__said.push(one.text); setTimeout(() => one.onend?.(new Event('end')), 30); };
      navigator.vibrate = (how) => { window.__shook.push(how); return true; };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    // Without signal the site says that it could not bring the next page beforehand: nothing is wrong.
    page.on('console', (message) => { if (message.type() === 'error' && !/accounts\.google|gsi|GSI|identity provider|accounts list|ERR_|Failed to load resource|Failed to fetch RSC payload/.test(message.text())) errors.push(message.text().slice(0, 200)); });
    page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)));
    page.on('request', (request) => asked.push(request.url()));
    return { context, page };
  };
  const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const box = (page, field) => page.getByRole('combobox', { name: field });
  const write = async (page, field, text) => { await box(page, field).fill(text); await page.getByRole('option').first().waitFor(); };
  const FROM = '¿Dónde estás?'; const TO = '¿A dónde vas?';

  const { context, page } = await fresh();
  await page.goto(`${BASE}/bus`, { waitUntil: 'networkidle' });
  check(/Qué bus/.test(await page.locator('h1').innerText()), 'the page opens without an account');
  check((await wide(page)) <= 0, 'and fits on a telephone');
  await page.getByRole('button', { name: 'Buscar mi bus' }).click();
  check(await page.getByText('Escribe dónde estás.').isVisible(), 'with nothing written it says what is missing');
  await write(page, FROM, 'belo horisonte');
  check(/Bello Horizonte/.test(await page.getByRole('option').first().innerText()), 'a name with two mistakes is understood');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  check(/Bello Horizonte/.test(await box(page, FROM).inputValue()), 'and chosen with the keyboard');
  await write(page, TO, 'metrocentro'); await page.getByRole('option').first().click();
  await page.locator('.bus-glass').waitFor();
  const cards = await page.locator('.bus-card .bus-plate').allInnerTexts();
  check(cards.includes('105'), `the cards of the buses are behind the windscreen (${cards.join(', ')})`);
  await page.waitForTimeout(1_200);
  const tops = await page.locator('.bus-card').evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().top)));
  check(cards.length > 3 || new Set(tops).size === 1, 'one beside the other');
  const steps = await page.locator('.bus-steps').innerText();
  check(/Camina .*hasta la parada/.test(steps) && /Toma la /.test(steps) && /Bájate en «/.test(steps) && /La parada anterior a la tuya/.test(steps), 'and it is told step by step');
  check(/(Hoy sale de|Apúrate|ya no pasa|Todavía no pasa)/.test(steps), 'with the hours of today');
  check(!/undefined|NaN|\{/.test(steps), 'and nothing is left without a word');
  await page.waitForTimeout(1_200);
  await page.screenshot({ path: `${SHOTS}/bus-viaje.png` });
  const boxes = await page.locator('.bus-map text').evaluateAll((all) => all.map((one) => { const { left, right, top, bottom } = one.getBoundingClientRect(); return { left, right, top, bottom, text: one.textContent }; }));
  const over = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top + 2 < b.bottom && b.top + 2 < a.bottom).map((b) => `${a.text} / ${b.text}`));
  check(!over.length, `no name on the map is written over another ${over.join('; ')}`);
  await page.locator('.bus-steps .is-off button').click(); await page.waitForTimeout(900);
  check(await page.getByRole('button', { name: 'Ver todo el viaje' }).isVisible(), 'a step that is pressed is shown near on the map');
  await page.locator('.bus-look').screenshot({ path: `${SHOTS}/bus-cerca.png` });
  await page.getByRole('button', { name: 'Ver todo el viaje' }).click();
  const link = decodeURIComponent((await page.getByRole('link', { name: 'Enviar por WhatsApp' }).getAttribute('href')) ?? '');
  check(/Para llegar a Metrocentro/.test(link) && /\/bus#a=Metrocentro/.test(link), 'what is sent by WhatsApp takes them there from wherever they are');
  check(!asked.some((url) => /horizonte|metrocentro/i.test(decodeURIComponent(url))), 'and nothing of what was looked for left the telephone');
  await page.locator('.bus-swap').click(); await page.waitForTimeout(500);
  check(/Metrocentro/.test(await box(page, FROM).inputValue()) && /Bello Horizonte/.test(await page.locator('.bus-steps').innerText()), 'the way back is one press away');

  // Changing buses, and an address told in cuadras.
  await box(page, FROM).fill('de la rotonda Bello Horizonte 2 cuadras al lago y 1 arriba'); await box(page, TO).fill('hospital lenin fonseca'); await page.keyboard.press('Enter'); await page.waitForTimeout(1_800);
  check(!(await page.getByRole('option').first().isVisible()), 'the search key of the telephone closes the list');
  check(/cuadras? /.test(await page.locator('.bus-steps').innerText()), 'an address in cuadras is understood');
  await page.goto(`${BASE}/bus#de=${encodeURIComponent('Batahola Sur')}&a=${encodeURIComponent('Villa Libertad')}`); await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.bus-glass').waitFor(); await page.waitForTimeout(1_200);
  check((await page.locator('.bus-steps .is-take').count()) >= 1, 'a link with both places opens with the answer');
  await page.screenshot({ path: `${SHOTS}/bus-enlace.png` });
  await box(page, TO).fill('xqzptl'); await page.keyboard.press('Enter');
  await page.getByText('No encuentro «xqzptl»').waitFor(); check(true, 'what is not on the map is said, with what to try');

  // Without signal.
  await page.goto(`${BASE}/bus`, { waitUntil: 'networkidle' }); await page.waitForTimeout(LIVE ? 4_000 : 1_500);
  await context.setOffline(true);
  await page.reload(); await page.getByRole('button', { name: 'Buscar mi bus' }).waitFor();
  await write(page, FROM, 'huembes'); await page.getByRole('option').first().click();
  await write(page, TO, 'mercado mayoreo'); await page.getByRole('option').first().click();
  await page.locator('.bus-glass').waitFor(); check(true, 'without internet it opens and finds the bus');
  await page.waitForTimeout(900); await page.screenshot({ path: `${SHOTS}/bus-sin-internet.png` });
  await context.setOffline(false);

  // Riding: the telephone goes over the road of the 110.
  const network = await (await context.request.get(`${BASE}/bus/managua.json`)).json();
  const line = network.lines.find(({ ref }) => ref === '110'); const road = decode(line.path); const [on, off] = [4, 14];
  const spot = (nth) => { const [, lat, lon] = network.stops[line.stops[nth]]; return { latitude: lat / 1e5, longitude: lon / 1e5, accuracy: 15 }; };
  const { context: moving, page: rider } = await fresh({ geolocation: spot(on), permissions: ['geolocation'] });
  await rider.goto(`${BASE}/bus`, { waitUntil: 'networkidle' });
  await rider.getByRole('button', { name: 'Usar donde estoy' }).click();
  await rider.waitForFunction(() => [...document.querySelectorAll('.bus-field input')].some((one) => one.value === 'Donde estás')); check(true, 'it knows where they are when they say so');
  await write(rider, TO, network.stops[line.stops[off]][0]); await rider.getByRole('option').first().click(); await rider.locator('.bus-glass').waitFor();
  const taken = (await rider.locator('.bus-card .bus-plate').first().innerText()).trim();
  // Whichever bus it chose, the telephone goes over that one's road.
  const chosen = network.lines.filter(({ ref }) => ref === taken).map((one) => ({ one, way: decode(one.path) }));
  await rider.getByRole('button', { name: 'Avísame dónde bajarme' }).click(); await rider.locator('.bus-ride').waitFor();
  const names = await rider.locator('.bus-ride-stops').innerText();
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const start = [spot(on).latitude, spot(on).longitude];
  const direction = chosen.map(({ one, way }) => {
    const nearest = (point) => way.reduce((best, here, i) => (far(here, point) < far(way[best], point) ? i : best), 0);
    const goal = one.stops.findIndex((stop) => network.stops[stop][0] && names.includes(`«${network.stops[stop][0]}»`));
    return { way, from: nearest(start), to: goal < 0 ? -1 : one.at[goal] };
  }).filter(({ from, to }) => to > from).sort((a, b) => (a.to - a.from) - (b.to - b.from))[0];
  if (direction) { const [latitude, longitude] = direction.way[direction.from]; await moving.setGeolocation({ latitude, longitude, accuracy: 18 }); await rider.locator('.bus-ride-say b').waitFor(); }
  const first = Number(await rider.locator('.bus-ride-say b').innerText()); check(first > 1, `it counts the stops that are left (${first})`);
  await rider.waitForTimeout(500); await rider.screenshot({ path: `${SHOTS}/bus-ruta-1.png` });
  const seen = []; const shots = { 'is-soon': 0, 'is-next': 0, 'is-here': 0 };
  if (direction) for (let i = direction.from; i <= direction.to; i += 1) {
    const [latitude, longitude] = direction.way[i];
    await moving.setGeolocation({ latitude, longitude, accuracy: 18 }); await rider.waitForTimeout(130);
    const how = (await rider.locator('.bus-ride').getAttribute('class')).split(' ').at(-1);
    if (seen.at(-1) !== how) seen.push(how);
    if (how in shots && !shots[how]) { shots[how] = 1; await rider.waitForTimeout(250); await rider.screenshot({ path: `${SHOTS}/bus-ruta-${how}.png` }); }
  }
  check(seen.at(-1) === 'is-here' && seen.includes('is-soon') && seen.includes('is-next'), `it says to get ready, that the next is theirs, and to get off (${seen.join(' → ')})`);
  await rider.waitForTimeout(1_000);
  const said = await rider.evaluate(() => ({ said: window.__said, shook: window.__shook.length }));
  check(said.said.some((text) => /Bájate aquí/.test(text)) && said.shook >= 3, 'out loud, and it shakes');
  await rider.getByRole('button', { name: 'Ya me bajé' }).click();
  await moving.close();

  // On a computer and by day, the page of a route, and in English.
  for (const [name, options, theme, path] of [['bus-compu', { viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false }, 'dark', '/bus#de=UCA&a=Mercado%20Huembes'], ['bus-claro', {}, 'light', '/bus#de=UCA&a=Mercado%20Huembes'], ['bus-compu-claro', { viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false }, 'light', '/bus#de=Linda%20Vista%20Sur&a=Villa%20Libertad'], ['bus-110-claro', {}, 'light', '/bus/110'], ['bus-110-compu', { viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false }, 'dark', '/bus/110']]) {
    const one = await fresh(options);
    await one.page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
    await one.page.evaluate((to) => { document.documentElement.dataset.theme = to; }, theme); await one.page.waitForTimeout(2_000);
    check((await wide(one.page)) <= 0, `${name} fits`);
    if (path.includes('#')) await one.page.screenshot({ path: `${SHOTS}/${name}.png` }); else await one.page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
    if (path === '/bus/110') check((await one.page.locator('.bus-stops li').count()) > 40, 'the page of a route has every stop');
    await one.context.close();
  }
  check((await context.request.get(`${BASE}/bus/999`)).status() === 404, 'a route that does not exist is not found');

  // Roxi.
  const { page: chat } = await fresh();
  await chat.goto(`${BASE}/roxi/chat`); await chat.locator('.wr-chips button').first().waitFor(); await chat.waitForTimeout(800);
  const say = async (text) => { await chat.locator('.wr-box textarea').fill(text); await chat.keyboard.press('Enter'); await chat.locator('.wr-turn.is-last .wr-mine', { hasText: text }).waitFor(); await chat.locator('.wr-turn.is-last .wr-hers').waitFor(); await chat.waitForTimeout(600); return chat.locator('.wr-turn.is-last .wr-hers').innerText(); };
  check(/toma la /.test(await say('¿Qué bus me lleva de la UCA al Huembes?')), 'Roxi says which bus');
  await chat.screenshot({ path: `${SHOTS}/bus-roxi.png` });
  check(/pasan .*¿Desde dónde sales\?/s.test(await say('qué ruta va al mercado mayoreo')), 'and asks for what is missing');
  check(/toma/i.test(await say('desde metrocentro')), 'and goes on with it');
  check(/La ruta 110 va entre/.test(await say('por dónde pasa la 110')), 'and knows where a route goes');
  check(/solo conozco los buses urbanos/.test(await say('qué bus va a Estelí')), 'and says so when it is another town');

  check(!errors.length, `no errors in the browser ${JSON.stringify(errors.slice(0, 5))}`);
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})();
