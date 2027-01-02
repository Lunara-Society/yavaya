/**
 * The city by night (docs/LOOK.md), as somebody uses it on a phone: a place and back through its door of light, a street that says
 * its name, the sound, their zone, the one box, the walk, publishing and coming back from signing in. It only reads, so it can be run on the live site. LINK=1 comes in by the link of "Seeing it
 * first", for when its switch is off.
 *
 *   BASE=http://localhost:3000 [LINK=1] [SIGN_IN=email:password] [SHOTS=dir] node tests/e2e/ciudad.cjs
 */
const { chromium } = require('playwright');
const [BASE, SHOTS] = [process.env.BASE || 'http://localhost:3000', process.env.SHOTS];
let failed = 0;
const check = (what, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `  (${more})` : ''}`); if (!ok) failed += 1; };
const at = (page) => new URL(page.url()).pathname;
/** How far to the left the city is, while somebody walks through it. */
const where = (page) => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.cy-ground')).transform).e);
/** Where each name of the city stands on the screen, and how tall the city is. */
const names = (page) => page.evaluate(() => ({ tall: document.querySelector('.cy-scene').clientHeight, at: [...document.querySelectorAll('.cy-tag')].filter((tag) => tag.offsetWidth).map((tag) => { const { x, y } = tag.getBoundingClientRect(); return [x, y]; }) }));
/** The styles as a telephone reads them that stopped being updated in 2022: what it does not know is made unreadable. */
const stopped = (page) => page.route('**/*.css*', async (route) => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/svh\b/g, 'zvh').replace(/\bcontainer-type/g, 'zontainer-type').replace(/(\d)cq(w|h)\b/g, '$1zq$2').replace(/([;{])(translate|scale|rotate):/g, '$1z$2:') }); });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const errors = [];
  /** A phone of its own each time, that was never here. */
  const visit = async (path = '/', more = {}, before = async () => {}, rest = 1200) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua', ...more });
    if (process.env.LINK) await context.addCookies([{ name: 'yav_mirar', value: 'ciudad', url: BASE }]);
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await before(page);
    await page.goto(BASE + path, { waitUntil: rest === 1200 ? 'load' : 'domcontentloaded' });
    await page.waitForTimeout(rest);
    return page;
  };
  // Counts what is sounding: the browser gives each sound its own context.
  const hear = (page) => page.addInitScript(() => { const all = []; const Real = window.AudioContext; window.AudioContext = class extends Real { constructor(...how) { super(...how); all.push(this); } }; window.__loud = () => all.filter(({ state }) => state === 'running').length; window.__felt = []; navigator.vibrate = (how) => { window.__felt.push([how].flat().length); return true; }; });
  const loud = (page) => page.evaluate(() => window.__loud());
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/ciudad-${name}.png` }); };
  const write = async (page, words, answer) => { await page.locator('#cy-q').tap(); await page.locator('#cy-q').fill(''); await page.locator('#cy-q').pressSequentially(words, { delay: 20 }); await page.locator(answer).first().waitFor({ timeout: 15_000 }); };

  {
    const page = await visit();
    await shot(page, '1-inicio');
    await page.locator('.cy-places li[data-house="work"] .cy-tag').tap();
    await page.waitForURL('**/work');
    check('a place of the city opens its page, with its building and its name', await page.locator('.cy-head strong').isVisible());
    await page.goBack(); await page.waitForTimeout(900);
    check('back is the same city, and nothing stays lit', at(page) === '/' && (await page.locator('.is-going').count()) === 0);
    await page.evaluate(() => scrollTo(0, 1100)); await page.waitForTimeout(300);
    await page.locator('.cy-all a').nth(7).tap(); await page.waitForTimeout(2000); await page.goBack(); await page.waitForTimeout(1200);
    check('back from the list is at the same height', Math.abs((await page.evaluate(() => scrollY)) - 1100) < 160);
    await page.context().close();
  }
  {
    // The city lives: a street that is touched says its name, the first touch makes it sound, and a door opens into a place.
    const page = await visit('/', {}, hear);
    const silent = (await loud(page)) === 0 && (await page.locator('.cy-hand button[aria-pressed]').getAttribute('aria-pressed')) === 'false';
    check('nothing sounds before somebody touches it', silent);
    const hour = await page.evaluate(async () => { const it = document.querySelector('.cy-hour'); for (let i = 0; i < 40 && !it.classList.contains('is-read'); i += 1) await new Promise((done) => setTimeout(done, 250)); const say = (ago) => new Intl.DateTimeFormat(document.documentElement.lang, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Managua' }).format(Date.now() - ago * 60_000); const first = it.firstElementChild?.textContent ?? ''; return { first, ok: [0, 1].some((ago) => first === `Granada, ${say(ago)}`) }; });
    check('the city says what hour it is in Granada, and it is that one', hour.ok, hour.first);
    const alive = await page.waitForSelector('.cy-life.is-on', { timeout: 20_000 }).then(() => true, () => false);
    check('the city lives', alive);
    await page.waitForTimeout(3000);
    let street = '';
    // Calle Atravesada goes down by the right of the screen; where exactly, each telephone has it a little aside.
    for (let x = 380; x > 330 && !street; x -= 6) { await page.touchscreen.tap(x, 430); await page.waitForTimeout(260); street = await page.evaluate(() => document.querySelector('.cy-street')?.textContent ?? ''); }
    await shot(page, '1b-calle');
    check('a street that is touched says its name', /^(Calle|Avenida) /.test(street), street);
    const ear = page.locator('.cy-hand button[aria-pressed]');
    check('with the first touch, wherever it is, the city is heard', (await ear.getAttribute('aria-pressed')) === 'true' && (await loud(page)) === 1, `${await loud(page)} sounding`);
    await ear.tap(); await page.waitForTimeout(500);
    const off = (await ear.getAttribute('aria-pressed')) === 'false' && (await loud(page)) === 0;
    const felt = await page.evaluate(() => window.__felt);
    check('a street with a name is felt in the hand', felt.includes(3), JSON.stringify(felt));
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500); await page.touchscreen.tap(200, 420); await page.waitForTimeout(700);
    check('nor is anything felt then', (await page.evaluate(() => window.__felt.length)) === 0);
    check('whoever turns it off does not hear it again by itself, not even when they come back', off && (await ear.getAttribute('aria-pressed')) === 'false' && (await loud(page)) === 0);
    await ear.tap(); await page.waitForTimeout(500);
    check('and its button turns it on', (await loud(page)) === 1);
    const opened = page.waitForSelector('.cy-portal', { state: 'attached', timeout: 5000 }).then(() => true, () => false);
    await page.locator('.cy-places li[data-house="community"] .cy-tag').tap();
    const door = await opened;
    await page.waitForURL('**/community');
    // The page answers while the door is still open over it, and the door goes by itself.
    const under = await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('.cy-portal') === null);
    await shot(page, '1c-puerta');
    const gone = await page.waitForSelector('.cy-portal', { state: 'detached', timeout: 20_000 }).then(() => true, () => false);
    check('a door of light opens into the place, takes no touch from the page, and goes', door && under && gone, `opened ${door}, free ${under}, gone ${gone}`);
    await page.context().close();
  }
  {
    // On another page too, and its button is in the menu; but not where it could hurt somebody.
    const page = await visit('/mercadito', {}, hear);
    await page.locator('h1').first().tap({ force: true }); await page.waitForTimeout(800);
    const on = await loud(page);
    await page.locator('.pz-menu summary').tap(); await page.locator('#cy-ear').tap(); await page.waitForTimeout(500);
    check('in a district the first touch is heard too, and the menu turns it off', on === 1 && (await loud(page)) === 0, `${on} sounding`);
    await shot(page, '1e-menu');
    await page.context().close();
    for (const path of ['/violeta', '/salud', '/sanctuary']) {
      const quiet = await visit(path, {}, hear);
      await quiet.locator('h1').first().tap({ force: true }); await quiet.waitForTimeout(700);
      check(`${path} stays silent`, (await loud(quiet)) === 0);
      await quiet.context().close();
    }
    const going = await visit('/', {}, hear);
    await going.locator('.cy-places li[data-house="sanctuary"] .cy-tag').tap(); await going.waitForURL('**/sanctuary'); await going.waitForTimeout(600);
    check('and a touch that goes there does not wake it', (await loud(going)) === 0);
    await going.context().close();
  }
  {
    const [now, before] = [await visit(), await visit('/', {}, stopped)];
    const [a, b] = [await names(now), await names(before)];
    const apart = Math.max(...a.at.map(([x, y], i) => Math.hypot(x - (b.at[i]?.[0] ?? 0), y - (b.at[i]?.[1] ?? 0))));
    check('a telephone that is not updated any more sees the same city', b.tall > 290 && a.at.length > 1 && apart < 4, `${b.tall} px tall, names ${Math.round(apart)} px apart`);
    await now.context().close(); await before.context().close();
  }
  {
    const page = await visit();
    await page.locator('.pz-place .locbar-chip').tap();
    await page.locator('.locbar-panel .place-picker input[type="text"]').fill('Masaya');
    await page.locator('.locbar-panel [role="option"]').nth(1).tap();
    await page.waitForFunction(() => /Masaya/.test(document.querySelector('.pz-place .locbar-name')?.textContent ?? ''));
    check('the zone they choose is in the header', true);
    await page.context().close();
  }
  {
    // What the box finds is shown in the city: the strip over the keyboard has the place in it, and a light goes there.
    const page = await visit();
    const alive = await page.waitForSelector('.cy-life.is-on', { timeout: 20_000 }).then(() => true, () => false);
    await page.waitForTimeout(2500);
    await write(page, 'plomero', '.cy-places li.is-lit');
    const house = await page.locator('.cy-places li.is-lit').first().getAttribute('data-house');
    const here = await page.waitForSelector(`.cy-places li[data-house="${house}"].is-here`, { state: 'attached', timeout: 15_000 }).then(() => true, () => false);
    await page.waitForTimeout(500);
    const seen = () => page.evaluate((key) => { const [name, head, sheet] = [`.cy-places li[data-house="${key}"] .cy-tag`, '.pz-top', '.cy-sheet'].map((one) => document.querySelector(one).getBoundingClientRect()); return { in: name.top >= head.bottom - 1 && name.bottom <= sheet.top + 1 && name.left >= 0 && name.right <= innerWidth, strip: Math.round(sheet.top - head.bottom), down: new DOMMatrix(getComputedStyle(document.querySelector('.cy-ground')).transform).f }; }, house);
    const strip = await seen();
    const over = await page.evaluate((key) => { const name = document.querySelector(`.cy-places li[data-house="${key}"] .cy-tag`); const { left, top, width, height } = name.getBoundingClientRect(); return [0.15, 0.5, 0.85].every((k) => name.contains(document.elementFromPoint(left + width * k, top + height / 2))); }, house);
    check('and no other name lies over its own', over);
    await shot(page, '1d-responde');
    check('the city turns to what was found, over the box, and a light goes there', strip.in && strip.strip < 190 && (here || !alive), `${house}, ${strip.strip} px of city, ${Math.round(strip.down)} px down, light ${here}`);
    await page.evaluate(() => { document.activeElement.blur(); scrollTo({ top: 0, behavior: 'instant' }); }); await page.waitForTimeout(500);
    const top = await seen();
    check('as the page goes back up, the city is where it was', top.in && Math.abs(top.down) < 1, `${Math.round(top.down)} px`);
    await page.locator('.cy-clear').tap(); await page.waitForTimeout(900);
    check('without the words, nothing stays lit', (await page.locator('#ciudad :is(.is-lit, .is-here), .has-found').count()) === 0);
    await page.context().close();
  }
  // With little signal they write before the page is awake, or it wakes in the middle of a word: no letter is lost, and they are answered.
  for (const [asleep, slowly] of [[2600, 20], [1500, 170], [1250, 60], [0, 20]]) {
    const page = await visit('/', {}, async (one) => { if (asleep) await one.route('**/_next/static/chunks/**', async (route) => { await new Promise((done) => { setTimeout(done, asleep); }); await route.continue(); }); }, asleep ? 300 : 0);
    await page.locator('#cy-q').focus();
    await page.locator('#cy-q').pressSequentially('plomero', { delay: slowly });
    const answered = await page.waitForSelector('.cy-door', { timeout: 25_000 }).then(() => true, () => false);
    const kept = await page.locator('#cy-q').inputValue();
    check(`what is written while the page wakes (${asleep} ms) is kept whole and answered`, answered && kept === 'plomero', kept);
    await page.context().close();
  }
  {
    const page = await visit();
    await write(page, 'plomero', '.cy-door');
    await shot(page, '2-plomero');
    await page.locator('.cy-door').first().tap(); await page.waitForURL('**/services?cat=home_repairs**');
    check('"plomero" leads to the repairs of Servicios', true);
    await page.goBack(); await page.waitForTimeout(900);
    await write(page, 'hazme un recibo de 500 córdobas', '.cy-sheet a[href*="#di="]');
    await page.locator('.cy-sheet a[href*="#di="]').first().tap(); await page.waitForURL('**/roxi/chat**'); await page.waitForTimeout(3000);
    check('what Roxi does with them goes on in her page, with what they wrote', /recibo de 500/.test(await page.locator('main').innerText()));
    await shot(page, '3-recibo');
    await page.goto(`${BASE}/`, { waitUntil: 'load' }); await page.waitForTimeout(700);
    await write(page, 'cuánto cuesta el arroz', '.cy-says');
    check('a question is answered, and not read as the name of a thing', (await page.locator('.cy-note, .cy-none').count()) === 0, (await page.locator('.cy-says').first().innerText()).replace(/\s+/g, ' ').slice(0, 80));
    await write(page, 'qué bus tomo', '.cy-door[href="/bus"]');
    check('"¿Qué bus tomo?" leads to who finds it', true);
    await write(page, 'huele a gas', '.cy-calls a');
    check('danger has telephones to call, and nothing for sale beside them', (await page.locator('.cy-calls a[href^="tel:"]').count()) > 0 && (await page.locator('.cy-found, .cy-door').count()) === 0);
    await shot(page, '4-peligro');
    await page.context().close();
  }
  {
    const page = await visit();
    await page.locator('.is-explore').tap(); await page.waitForTimeout(1500);
    check('the walk fills the screen, and what is behind it waits', await page.evaluate(() => { const city = document.getElementById('ciudad'); return city.getAttribute('role') === 'dialog' && Math.round(city.getBoundingClientRect().height) >= innerHeight - 1; }));
    const before = await where(page);
    const finger = await page.context().newCDPSession(page);
    const touch = (type, x, y) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await touch('touchStart', 300, 400); for (let i = 1; i <= 12; i += 1) { await touch('touchMove', 300 - i * 12, 400 + i); await page.waitForTimeout(16); }
    const during = await where(page); await touch('touchEnd'); await page.waitForTimeout(600);
    check('the city follows the finger', before - during > 90, `${Math.round(before - during)} px`);
    check('a drag opens nothing', at(page) === '/' && (await page.locator('.cy-card').count()) === 0);
    await page.locator('.cy-row button', { hasText: 'Comunidad' }).tap(); await page.waitForTimeout(1600);
    await shot(page, '5-comunidad');
    check('a place rises with what can be done in it', (await page.locator('.cy-card a').count()) >= 2);
    const rests = [];
    for (const name of ['Mercadito', 'Santuario', 'Diáspora']) {
      await page.locator('.cy-row button', { hasText: name }).tap(); await page.waitForTimeout(1500);
      rests.push(await page.evaluate(() => ({ aside: document.getElementById('ciudad').scrollLeft, free: Math.round(document.querySelector('.cy-card').getBoundingClientRect().top - document.querySelector('.cy-rising').getBoundingClientRect().bottom), top: Math.round(document.querySelector('.cy-rising').getBoundingClientRect().top) })));
    }
    check('each one is whole over its card, and the last of the row takes only the row with it', rests.every(({ aside, free, top }) => aside === 0 && free >= 0 && top > 60), JSON.stringify(rests));
    await page.goBack(); await page.waitForTimeout(900);
    check("the telephone's own back leaves the walk and stays in the page", at(page) === '/' && (await page.locator('#ciudad[role="dialog"]').count()) === 0);
    await page.context().close();
  }
  {
    // With a mouse, a browser would rather carry the picture away as a file than let the city be moved.
    const page = await visit('/', { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
    await page.locator('.is-explore').click(); await page.waitForTimeout(1500);
    await page.locator('.cy-walk-hand button').first().click(); await page.waitForTimeout(700);
    const before = await where(page);
    await page.mouse.move(800, 420); await page.mouse.down(); for (let i = 1; i <= 15; i += 1) { await page.mouse.move(800 - i * 12, 420 + i); await page.waitForTimeout(12); }
    const during = await where(page); await page.mouse.up();
    check('and a mouse on a computer', before - during > 150, `${Math.round(before - during)} px`);
    await page.context().close();
  }
  {
    const page = await visit();
    await page.locator('.pz-dock .is-main').tap(); await page.waitForURL('**/publicar');
    await page.locator('main a[href$="/services/new"]').first().tap(); await page.waitForURL('**/login**');
    check('without an account it asks them in, and knows where they were going', decodeURIComponent(page.url()).includes('/services/new'));
    if (process.env.SIGN_IN) {
      const [email, ...password] = process.env.SIGN_IN.split(':');
      await page.fill('input[name=email]', email); await page.fill('input[name=password]', password.join(':'));
      await page.locator('form:has(input[name=password]) button[type=submit]').first().tap(); await page.waitForURL('**/services/new**', { timeout: 60_000 });
      check('and takes them there', true);
    }
    await page.context().close();
  }
  {
    // The street by daylight is gone for everybody: also for whoever had chosen it, and there is nowhere to choose it.
    const page = await visit('/', {}, (one) => one.context().addCookies([{ name: 'yav_theme', value: 'light', url: BASE }]));
    const city = () => page.evaluate(() => document.documentElement.dataset.theme === 'dark' && 'city' in document.documentElement.dataset);
    const first = await city(); await page.goto(`${BASE}/mercadito`); const second = await city(); await page.goto(`${BASE}/settings`);
    check('whoever had chosen the day is in the city too, and is not asked again', first && second && (await city()) && (await page.locator('input[name="theme"]').count()) === 0);
    await page.context().close();
  }
  {
    const page = await visit('/', { reducedMotion: 'reduce' });
    await page.waitForTimeout(1500);
    check('whoever asked for less movement has a still city', (await page.locator('.cy-life.is-on').count()) === 0);
    await page.locator('.cy-places li[data-house="work"] .cy-tag').tap();
    const door = await page.waitForSelector('.cy-portal', { state: 'attached', timeout: 900 }).then(() => true, () => false);
    await page.waitForURL('**/work');
    check('and goes into a place with no door in between', !door);
    await page.context().close();
  }
  {
    // "Desktop site": the page is 980 wide on a screen of 412, and they are told how to see it in its size. Nobody else is.
    const told = async (more) => { const page = await visit('/', { viewport: { width: 980, height: 1731 }, screen: { width: 412, height: 915 }, ...more }); const seen = await page.locator('.cy-desk').isVisible(); await page.context().close(); return seen; };
    check('a telephone that asks for the page of a computer is told how to see it large', (await told({})) && !(await told({ screen: { width: 1024, height: 1366 } })) && !(await told({ isMobile: false, hasTouch: false })) && !(await told({ viewport: { width: 412, height: 883 } })));
  }
  {
    const page = await visit('/en', { locale: 'en-US' });
    check('and it speaks English', /Explore/.test(await page.locator('h1').innerText()));
    await page.context().close();
  }
  {
    // The same city at two hours of the same day, by the clock of the telephone.
    const at = (when) => (page) => page.addInitScript((now) => { const Real = Date; const from = Real.now(); const here = () => now + Real.now() - from; window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(here()); } static now() { return here(); } }; }, Date.parse(when));
    const day = async (when) => { const page = await visit('/', {}, at(when)); const is = await page.waitForFunction(() => document.querySelector('.cy-hour.is-read') && (document.querySelector('.cy-scene.is-day') || performance.now() > 14_000), null, { timeout: 25_000 }).then(() => page.evaluate(() => Boolean(document.querySelector('.cy-scene.is-day')))); return { page, is }; };
    const noon = await day('2027-01-02T18:00:00Z');
    check('at noon it is day in the city', noon.is); await shot(noon.page, '9-mediodia');
    await noon.page.locator('.cy-round.is-quiet').last().tap(); await noon.page.waitForTimeout(600);
    check('and whoever stops the movement keeps the day that they were looking at', await noon.page.evaluate(() => document.querySelectorAll('.cy-life.is-still').length === 1));
    await noon.page.context().close();
    // A telephone that cannot keep up: everything takes too long, and the city stops moving without going back to the night.
    const tired = await day('2027-01-02T18:00:00Z');
    await tired.page.evaluate(() => window.setInterval(() => { const from = performance.now(); while (performance.now() - from < 110); }, 120));
    const kept = await tired.page.waitForSelector('.cy-life.is-still', { state: 'attached', timeout: 90_000 }).then(() => true, () => false);
    check('and a telephone that cannot keep up keeps the day too, without movement', kept && tired.is); await tired.page.context().close();
    const late = await day('2027-01-03T05:00:00Z');
    check('at eleven at night it is night', !late.is); await late.page.context().close();
  }
  check('no page broke', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all well');
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
