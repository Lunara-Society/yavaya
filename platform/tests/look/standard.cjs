/**
 * Measures the look on the real pages (docs/LOOK.md): what can be read, what a thumb can touch, and what fits the screen.
 *
 *   BASE=http://localhost:3100 node tests/look/standard.cjs              every open page, on a telephone, by day
 *   … --night --wide                                                     by night, on a computer
 *   … --tablet                                                           on a tablet on its side, or a telephone with "Desktop site" on
 *   … --city                                                             the city, as whoever has its link sees it while it is off
 *   … /mercadito /work                                                   only these pages
 *   … --all                                                              every finding, not only the kinds of it
 *   STATE=session.json …                                                 as whoever signed in (Playwright's storage state)
 *   SIGN_IN=email:password …                                             as that member, who signs in first
 *   TAP='.pz-place .locbar-chip' …                                       after touching that: what opens over a page is measured too
 *   WRITE='#cy-q=plomero' …                                              after writing that
 *
 * It fails when something is under the standard. Letters over a picture or a shaded colour are measured on a photograph of what is
 * under them, taken with every letter made transparent.
 */
const { chromium } = require('playwright');
const sharp = require('sharp');

const BASE = process.env.BASE ?? 'http://localhost:3100';
const OPEN = `/ /districts /publicar /mercadito /mercadito/about /mercadito/listo /services /services/about /work /work/about /yavayago /yavayago/about /yavayago/mapa /yavayago/viajes /community /community/about
/sanctuary /sanctuary/vela /animals /animals/about /animals/learn /animals/lost /hogar /movilidad /salud /salud/buenos-dias /salud/compania /aprender /negocios /campo /barrio /diaspora
/hoy /a-cuanto-esta /alcanza /bus /cerca /cortes /felicita /fotos-a-pdf /imagen /juntos /llego /repaso /turno /planes /planes/condiciones /clase /conecta
/roxi/chat /roxi/ayudas /roxi/cartas /roxi/escudo /roxi/facil /roxi/guias /roxi/lista /roxi/pidele /roxi/volvi /roxi/negocio /estudio /estudio/3d
/lo-busco /cotizaciones /login /register /help /trust /reputation /tokens /pricing /about /guia /roadmap /status /transparency /impact /privacy /terms /violeta /apelacion`.split(/\s+/);

/** Runs in the page, once for every screenful of it. */
function measure({ least, thumb }) {
  const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const known = new Map();
  const rgba = (colour) => {
    if (!known.has(colour)) {
      ink.clearRect(0, 0, 1, 1); ink.fillStyle = '#000'; ink.fillStyle = colour; ink.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ink.getImageData(0, 0, 1, 1).data; known.set(colour, [r, g, b, a / 255]);
    }
    return known.get(colour);
  };
  const over = (top, under) => { const a = top[3] + under[3] * (1 - top[3]); return a ? [0, 1, 2].map((i) => (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a).concat(a) : [0, 0, 0, 0]; };
  const light = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const name = (el) => { const own = (one) => one.tagName.toLowerCase() + (typeof one.className === 'string' && one.className.trim() ? '.' + one.className.trim().split(/\s+/).slice(0, 2).join('.') : ''); return (el.parentElement ? own(el.parentElement) + ' > ' : '') + own(el); };
  const found = [];
  const say = (kind, el, detail, text) => found.push({ kind, where: name(el), detail, text: (text ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 60) });

  // Letters: each piece of text that is on the screen now, against what is painted under it.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode; const el = node.parentElement;
    if (!node.data.trim() || !el || el.closest('script,style,noscript,template,option,svg,[hidden],[data-measured],.maplibregl-ctrl-attrib,.idcard,.ids-stage')) continue; // Who drew the map, as its makers ask for it; and a member's own page and card, with the design that they chose, also small while they choose it.
    const range = document.createRange(); range.selectNodeContents(node);
    const box = [...range.getClientRects()].find((one) => one.width > 2 && one.height > 2);
    if (!box || box.top < 0 || box.bottom > innerHeight || box.left < 0 || box.right > innerWidth + 1) continue;
    const style = getComputedStyle(el);
    // What is folded (the menu while it is closed) has a place on the page and is not seen.
    if (style.visibility !== 'visible' || style.clipPath !== 'none' || !el.checkVisibility()) continue;
    const [x, y] = [box.left + Math.min(box.width / 2, 40), box.top + box.height / 2];
    const stack = document.elementsFromPoint(x, y);
    const at = stack.findIndex((one) => one === el || el.contains(one) || one.contains(el));
    if (at !== 0 && !(stack[0] && (el.contains(stack[0]) || stack[0].contains(el)))) continue; // Something lies over it: the bar, Roxi's button.
    let see = 1; for (let one = el; one; one = one.parentElement) see *= Number(getComputedStyle(one).opacity);
    if (see < 0.05) continue;
    let paints = [[0, 0, 0, 0]]; let picture = at < 0; // What no finger reaches cannot be asked what lies under it: it is looked at.
    for (const one of stack.slice(Math.max(0, at))) {
      if (/^(IMG|VIDEO|CANVAS|PICTURE|IFRAME)$/.test(one.tagName)) { picture = true; break; }
      const s = getComputedStyle(one);
      if (s.backgroundImage.includes('url(') && one.tagName !== 'SELECT') { picture = true; break; }
      const stops = s.backgroundImage.includes('gradient') ? s.backgroundImage.match(/(rgba?|color|oklch|oklab|hsla?)\([^()]*\)|#[0-9a-f]{3,8}/gi) ?? [] : [];
      if (stops.length) paints = paints.flatMap((p) => [...new Set(stops)].slice(0, 6).map((stop) => over(p, rgba(stop))));
      paints = paints.map((p) => over(p, rgba(s.backgroundColor)));
      if (paints.every((p) => p[3] > 0.99)) break;
    }
    // Whatever is fading in or out is not measured half way: it is met again further down the page, or it is leaving.
    let fading = false; for (let one = el; one && !fading; one = one.parentElement) fading = one.getAnimations().some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity);
    if (fading) continue;
    el.setAttribute('data-measured', '');
    const size = parseFloat(style.fontSize); const heavy = Number(style.fontWeight) >= 700; const large = size >= 24 || (heavy && size >= 18.66);
    const fill = rgba(style.webkitTextFillColor || style.color); const colour = [fill[0], fill[1], fill[2], fill[3] * see];
    const needs = large ? 3 : 4.5; const off = el.closest('[disabled],[aria-disabled="true"]');
    if (picture || paints.length > 1) { if (!off) found.push({ kind: 'look', where: name(el), detail: '', text: node.data.trim().replace(/\s+/g, ' ').slice(0, 60), needs, colour, box: [box.left, box.top, Math.min(box.right, innerWidth) - box.left, box.height].map(Math.round) }); }
    else {
      const under = over(paints[0], [255, 255, 255, 1]); const has = ratio(over(colour, under), under);
      if (has < needs - 0.02 && !off) say('hard to read', el, has.toFixed(1), node.data);
    }
    if (size < least - 0.01) say('small letters', el, `${size.toFixed(1)}px`, node.data);
    if (style.textTransform === 'uppercase' && parseFloat(style.letterSpacing) > 0.5) say('spaced capitals', el, `${size.toFixed(0)}px`, node.data);
  }

  // What a thumb touches. A link inside a sentence is as tall as its line, and that is fine.
  for (const el of document.querySelectorAll('a[href],button,select,summary,input:not([type="hidden"]),textarea,[role="button"]')) {
    if (el.hasAttribute('data-touched') || el.closest('.maplibregl-ctrl-attrib,.idp')) continue;
    if (!el.checkVisibility()) continue;
    const target = /^(checkbox|radio|file)$/.test(el.type) ? el.closest('label') ?? el : el;
    const box = target.getBoundingClientRect(); const style = getComputedStyle(el);
    if (!box.width || !box.height || box.top < 0 || box.bottom > innerHeight || style.visibility !== 'visible' || (style.clipPath !== 'none' && box.width < 3) || box.width < 2) continue;
    el.setAttribute('data-touched', '');
    const around = el.tagName === 'A' ? el.parentElement?.closest('p,li,td,dd,label,figcaption,blockquote,span') : null;
    if (around && around.textContent.trim().length > el.textContent.trim().length + 12) continue;
    if (box.height < thumb - 0.5) say('small to touch', el, `${Math.round(box.width)}×${Math.round(box.height)}`);
  }
  return found;
}

/** Runs once for each page: what the standard says there is none of. */
function forbidden() {
  const found = []; const name = (el) => el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (wide > 0) {
    const guilty = [...document.querySelectorAll('main *')].filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(0, 3).map(name).join(', ');
    found.push({ kind: 'wider than the screen', where: guilty, detail: `${wide}px`, text: '' });
  }
  for (const el of document.querySelectorAll('body *')) {
    if (!el.getClientRects().length || el.closest('.idp,.idcard')) continue;
    const s = getComputedStyle(el);
    // A card, a button or a box whose words are wider than itself.
    if (el.scrollWidth > el.clientWidth + 2 && s.overflowX === 'visible' && (parseFloat(s.borderRightWidth) || !/^(rgba\(.*, 0\)|transparent)$/.test(s.backgroundColor)) && !/^(HTML|BODY|MAIN|HEADER|FOOTER|SECTION)$/.test(el.tagName)) {
      const edge = el.getBoundingClientRect().right;
      const out = [el, ...el.querySelectorAll('*')].find((one) => one.getClientRects().length && one.textContent.trim() && ![...one.children].some((child) => child.textContent.trim()) && (one === el || getComputedStyle(one).position !== 'absolute') && (() => { const range = document.createRange(); range.selectNodeContents(one); return [...range.getClientRects()].some((box) => box.right > edge + 1); })());
      if (out) found.push({ kind: 'out of its frame', where: name(el), detail: `${el.scrollWidth - el.clientWidth}px`, text: out.textContent.trim().replace(/\s+/g, ' ').slice(0, 60) });
    }
    if (s.backdropFilter && s.backdropFilter !== 'none') found.push({ kind: 'glass', where: name(el), detail: s.backdropFilter, text: '' });
    const halo = s.boxShadow.match(/(rgba?\([^)]*\)|color\([^)]*\)|#\w+) 0px 0px (\d+)px/);
    if (halo && Number(halo[2]) > 12) found.push({ kind: 'glow', where: name(el), detail: halo[0], text: '' });
  }
  for (const one of document.getAnimations()) if (one.effect?.getTiming().iterations === Infinity && one.playState === 'running') {
    const el = one.effect.target; if (el?.getClientRects().length) found.push({ kind: 'moves without end', where: name(el), detail: one.animationName ?? '', text: '' });
  }
  return found;
}

const light = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
/** What nine tenths of the letters have at least: a leaf that crosses one of them does not make a word unreadable. */
async function onThePicture(photo, { box: [left, top, width, height], colour: [r, g, b, a] }) {
  const { data, info } = await sharp(photo).extract({ left: Math.max(0, left), top: Math.max(0, top), width: Math.max(1, width), height: Math.max(1, height) }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const all = [];
  for (let i = 0; i < data.length; i += info.channels * 3) {
    const under = [data[i], data[i + 1], data[i + 2]]; const letter = [r, g, b].map((v, k) => v * a + under[k] * (1 - a));
    const [x, y] = [light(letter), light(under)].sort((p, q) => q - p); all.push((x + 0.05) / (y + 0.05));
  }
  return all.sort((p, q) => p - q)[Math.floor(all.length / 10)];
}

(async () => {
  const args = process.argv.slice(2); const flag = (f) => args.includes(f); const only = args.filter((one) => one.startsWith('/'));
  const wide = flag('--wide'); const tablet = flag('--tablet'); const night = flag('--night'); const city = flag('--city');
  const browser = await chromium.launch();
  const context = await browser.newContext({ ...(wide ? { viewport: { width: 1280, height: 860 } } : { viewport: tablet ? { width: 980, height: 1100 } : { width: 390, height: 780 }, isMobile: true, hasTouch: true }), locale: 'es-NI', timezoneId: 'America/Managua', storageState: process.env.STATE });
  if (night) await context.addCookies([{ name: 'yav_theme', value: 'dark', url: BASE }]);
  if (city) await context.addCookies([{ name: 'yav_mirar', value: 'ciudad', url: BASE }]);
  if (process.env.SIGN_IN) {
    const [email, ...password] = process.env.SIGN_IN.split(':'); const page = await context.newPage();
    await page.goto(`${BASE}/login`, { waitUntil: 'load' });
    await page.fill('input[name="email"]', email); await page.fill('input[name="password"]', password.join(':'));
    await Promise.all([page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 60_000 }), page.locator('form:has(input[name="password"]) button[type="submit"]').first().click()]);
    await page.close();
  }
  const kinds = new Map(); let measured = 0; let away = 0;
  for (const path of only.length ? only : OPEN) {
    const page = await context.newPage();
    try {
      const answer = await page.goto(BASE + path, { waitUntil: 'load', timeout: 120_000 });
      if (!answer || answer.status() >= 400) { console.log(`${path}: answered ${answer?.status()}`); away += 1; continue; }
      // A map says what it has to say once it has arrived.
      await page.waitForTimeout(await page.locator('.lm-map, .maplibregl-map').count() ? 5000 : 400);
      // What is folded is read too, once somebody opens it. Not the menus of the frame: they open over the page.
      await page.evaluate(() => { for (const one of document.querySelectorAll('main details:not([open])')) one.open = true; });
      if (process.env.WRITE) { const [where, ...what] = process.env.WRITE.split('='); await page.locator(where).first().click(); await page.locator(where).first().pressSequentially(what.join('='), { delay: 20 }); await page.waitForTimeout(2500); }
      if (process.env.TAP) { await page.locator(process.env.TAP).first().click(); await page.waitForTimeout(1200); }
      const found = await page.evaluate(forbidden);
      const tall = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < Math.min(tall, 14_000); y += 520) {
        // What is on this screenful has arrived and is drawn before it is measured.
        await page.evaluate(async (to) => {
          scrollTo({ top: to, behavior: 'instant' }); await new Promise((next) => setTimeout(next, 40));
          const here = [...document.images].filter((one) => { const box = one.getBoundingClientRect(); return box.width && box.top < innerHeight && box.bottom > 0 && box.left < innerWidth && box.right > 0; });
          await Promise.all(here.map((one) => { one.loading = 'eager'; return Promise.race([one.decode().catch(() => {}), new Promise((next) => setTimeout(next, 8000))]); }));
        }, y);
        const seen = await page.evaluate(measure, { least: 13, thumb: wide ? 32 : 44 });
        const look = seen.filter((one) => one.kind === 'look');
        if (look.length) {
          const clear = await page.addStyleTag({ content: '*,*::before,*::after{-webkit-text-fill-color:transparent!important;text-shadow:none!important;transition:none!important}.roxi,.live,.pz-dock,.pz-top,nextjs-portal{visibility:hidden!important}' });
          const photo = await page.screenshot();
          await clear.evaluate((one) => one.remove());
          for (const one of look) {
            const has = await onThePicture(photo, one).catch(() => null);
            if (has === null || has < one.needs - 0.02) found.push({ ...one, kind: 'hard to read', detail: `${has?.toFixed(1)} pic` });
          }
        }
        found.push(...seen.filter((one) => one.kind !== 'look'));
      }
      measured += 1;
      for (const one of found) {
        const key = `${one.kind}|${one.where}|${one.detail}`; const kept = kinds.get(key) ?? { ...one, pages: new Set(), times: 0 };
        kept.pages.add(path); kept.times += 1; kinds.set(key, kept);
      }
    } catch (error) { console.log(`${path}: ${String(error).split('\n')[0]}`); away += 1; } finally { await page.close(); }
  }
  await browser.close();
  const all = [...kinds.values()]; const order = ['wider than the screen', 'out of its frame', 'hard to read', 'small to touch', 'small letters', 'glow', 'glass', 'moves without end', 'spaced capitals'];
  for (const kind of order) {
    const these = all.filter((one) => one.kind === kind).sort((a, b) => b.pages.size - a.pages.size || b.times - a.times);
    if (!these.length) continue;
    console.log(`\n── ${kind}: ${these.reduce((sum, one) => sum + one.times, 0)} in ${these.length} places`);
    for (const one of flag('--all') ? these : these.slice(0, 40)) console.log(`  ${one.detail.padEnd(9)} ${one.where}  “${one.text}”  ${one.pages.size > 3 ? `${one.pages.size} pages, ${[...one.pages][0]}` : [...one.pages].join(' ')}`);
  }
  const failing = all.filter((one) => ['wider than the screen', 'out of its frame', 'hard to read', 'small to touch', 'small letters', 'glow', 'glass', 'moves without end'].includes(one.kind));
  console.log(`\n${measured} pages measured ${city ? 'in the city' : night ? 'by night' : 'by day'} on a ${wide ? 'computer' : tablet ? 'tablet' : 'telephone'}: ${failing.length ? `${failing.length} places under the standard` : 'all of them inside the standard'}.`);
  process.exit(failing.length || away ? 1 : 0);
})();
