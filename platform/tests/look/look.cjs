/**
 * Compares the site with the pictures that were approved (README.md beside).
 *
 *   node tests/look/look.cjs                    compares, and fails if a page looks different
 *   node tests/look/look.cjs --approve          takes today's pages as the approved ones
 *   node tests/look/look.cjs --approve entrar   only the pages whose name begins so (one or several)
 *
 * run.sh starts a site with an empty database for it, which is what the
 * approved pictures were taken from.
 */
const { chromium } = require('playwright');
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { compare, light, sideBySide } = require('./compare.cjs');

const BASE = process.env.LOOK_BASE_URL ?? 'http://localhost:3100';
const OUT = process.env.LOOK_OUT ?? path.join(__dirname, 'out');
/** `before` keeps some pages of the look that this one took the place of (docs/LOOK.md). */
const APPROVED = path.join(__dirname, process.env.LOOK_APPROVED ?? 'approved');
/** Pages anybody can open, one of each kind. */
const PAGES = {
  inicio: '/', distritos: '/districts', publicar: '/publicar', mercadito: '/mercadito', estudio3d: '/estudio/3d', guias: '/roxi/guias', trabajo: '/work',
  salud: '/salud', ayuda: '/help', precios: '/pricing', entrar: '/login', registro: '/register', terminos: '/terms', escribele: '/roxi/chat',
};
/** The same site as the city by night (docs/LOOK.md), which whoever has its link sees while its switch is off. */
const CITY = { ciudad: '/', 'ciudad-distritos': '/districts', 'ciudad-publicar': '/publicar', 'ciudad-mercadito': '/mercadito', 'ciudad-salud': '/salud', 'ciudad-oracion': '/sanctuary/prayer', 'ciudad-entrar': '/login', 'ciudad-escribele': '/roxi/chat' };
const WIDTHS = { telefono: [412, 915], tableta: [820, 1180], computadora: [1280, 800] };
/** A page is photographed down to here: what is wrong is nearly always wrong near its top. */
const DEEP = 3600;
/** The part of a page that may differ, for what is drawn a little differently from one computer to another. */
const ALLOWED = 0.004;
/** What moves by itself or is drawn by the graphics card is a flat patch in the picture. The place it takes is still compared. */
const STILL = `*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}
video,canvas,iframe{visibility:hidden!important}html{scrollbar-width:none}`;

async function photograph(page, url) {
  await page.goto(BASE + url, { waitUntil: 'load' });
  await page.addStyleTag({ content: STILL });
  // Pictures that wait to be seen are seen, and then we are at the top again.
  await page.evaluate(async (deep) => {
    for (let y = 0; y < Math.min(deep, document.documentElement.scrollHeight); y += 500) { scrollTo(0, y); await new Promise((next) => setTimeout(next, 60)); }
    scrollTo(0, 0);
    await document.fonts.ready;
    // Every picture that has a place in the page is asked for and waited for; the first time, the site still has to cut it to size.
    const pictures = [...document.images].filter((one) => one.getClientRects().length && one.getBoundingClientRect().top < deep);
    pictures.forEach((one) => { one.loading = 'eager'; });
    for (let i = 0; i < 150 && !pictures.every((one) => one.complete); i += 1) await new Promise((next) => setTimeout(next, 200));
    // There is not yet drawn: a slow machine was photographed with three empty arches on the home page (26 December 2026). And one that did not come is asked for once more.
    const drawn = (one) => Promise.race([one.decode().then(() => true, () => false), new Promise((next) => setTimeout(() => next(false), 15_000))]);
    await Promise.all(pictures.map(async (one) => { if (await drawn(one)) return; const { src, srcset } = one; one.srcset = ''; one.src = ''; one.srcset = srcset; one.src = src; await drawn(one); }));
    await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
  }, DEEP);
  await page.waitForTimeout(700);
  const { width } = page.viewportSize();
  // A whole number of eights: halved and doubled again, an odd height would be stretched.
  const height = Math.floor(Math.min(DEEP, await page.evaluate(() => document.documentElement.scrollHeight)) / 8) * 8;
  return page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width, height } });
}

(async () => {
  const approving = process.argv.includes('--approve');
  const only = process.argv.slice(2).filter((one) => !one.startsWith('--'));
  [OUT, APPROVED].forEach((one) => mkdirSync(one, { recursive: true }));
  // Without 3D each page shows the still pictures that it has for a simple telephone; with it, what is seen depends on how fast it started.
  // Letters are measured as they were drawn and not fitted to the screen's points, which each computer does its own way: lines broke elsewhere.
  const browser = await chromium.launch({ args: ['--disable-3d-apis', '--font-render-hinting=none', '--disable-font-subpixel-positioning', '--disable-lcd-text'] });
  const wrong = [];
  for (const [size, [width, height]] of Object.entries(WIDTHS)) {
    const visit = { viewport: { width, height }, locale: 'es-NI', timezoneId: 'America/Managua', reducedMotion: 'reduce', isMobile: size === 'telefono', hasTouch: size !== 'computadora' };
    const [context, city] = [await browser.newContext(visit), await browser.newContext(visit)];
    await city.addCookies([{ name: 'yav_mirar', value: 'ciudad', url: BASE }]);
    for (const [name, url] of Object.entries({ ...PAGES, ...CITY }).filter(([one]) => !only.length || only.some((begins) => one.startsWith(begins)))) {
      const page = await (name in CITY ? city : context).newPage();
      page.setDefaultTimeout(60_000);
      const now = await photograph(page, url);
      await page.close();
      const kept = path.join(APPROVED, `${name}-${size}.webp`);
      if (approving) {
        writeFileSync(kept, await light(now));
        console.log(`approved  ${name} ${size}`);
        continue;
      }
      if (!existsSync(kept)) { wrong.push(`${name} ${size}: there is no approved picture`); continue; }
      const seen = await compare(readFileSync(kept), now);
      const different = seen.share > ALLOWED || Math.abs(seen.taller) > 24;
      console.log(`${different ? 'DIFFERENT' : 'same     '} ${name} ${size}  ${(seen.share * 100).toFixed(2)}%${seen.taller ? `, ${seen.taller > 0 ? 'taller' : 'shorter'} by ${Math.abs(seen.taller)}` : ''}`);
      if (!different) continue;
      wrong.push(`${name} ${size}`);
      writeFileSync(path.join(OUT, `${name}-${size}.webp`), await sideBySide(readFileSync(kept), now, seen));
    }
    await context.close();
    await city.close();
  }
  await browser.close();
  if (wrong.length) {
    console.error(`\n${wrong.length} look different: ${wrong.join(', ')}\nEach is in ${OUT}: approved, new, and what changed in red.\nIf the change is wanted: bash tests/look/run.sh --approve, look at the pictures, and commit them.`);
    process.exit(1);
  }
  console.log(approving ? 'approved' : 'ok');
})().catch((error) => { console.error(error); process.exit(1); });
