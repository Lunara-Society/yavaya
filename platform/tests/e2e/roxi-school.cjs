/**
 * Browser check of Roxi's school (docs/roxi/SCHOOL.md): anybody asks for a recipe and leaves with a text; and, with WHO, the founder
 * opens the class, a teacher hands lessons in with the key (by the page and by the API), she uses them at once, he pastes others himself, and the key opens nothing once the class is closed.
 *
 *   npx tsx --conditions=react-server tests/e2e/roxi-fourth-setup.ts > /tmp/roxi-fourth.json
 *   WHO=/tmp/roxi-fourth.json SHOTS=/tmp/shots node tests/e2e/roxi-school.cjs
 *
 * Without WHO nothing is changed, which is what can be done on the live site (BASE=https://yavaya.lat).
 */
const { chromium } = require('playwright');
const fs = require('node:fs');

const BASE = process.env.BASE ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS ?? '/tmp/shots';
const who = process.env.WHO ? JSON.parse(fs.readFileSync(process.env.WHO, 'utf8')) : null;
fs.mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed += 1; };
const PHONE = { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: 'es-NI', timezoneId: 'America/Managua' };
const LESSON = {
  kind: 'answer', slug: 'fotos-con-el-telefono', title: 'Tomar buenas fotos con el teléfono', group: 'phone',
  asks: ['cómo tomo buenas fotos con el celular', 'mis fotos salen oscuras', 'trucos para fotos con el teléfono', 'por qué salen borrosas mis fotos', 'cómo tomar fotos bonitas'],
  lines: ['Casi todo está en la luz y en tener quieto el teléfono.'], steps: ['Limpia el lente con un trapo suave.', 'Ponte cerca de una ventana.'],
};

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const fresh = async (cookies = [], options = PHONE) => {
    const context = await browser.newContext({ ...options, permissions: ['clipboard-read', 'clipboard-write'] });
    if (cookies.length) await context.addCookies(cookies.map(([name, value]) => ({ name, value, url: BASE })));
    const page = await context.newPage();
    page.on('console', (message) => { if (message.type() === 'error' && !/accounts\.google|gsi|FedCM|accounts list is empty|identity provider|ERR_|Failed to load resource/i.test(message.text())) errors.push(message.text().slice(0, 200)); });
    page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)));
    return page;
  };
  const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  const last = (page) => page.locator('.wr-turn.is-last .wr-hers');
  const send = async (page, text) => {
    const before = await page.locator('.wr-turn .wr-hers').count();
    await page.locator('.wr-box textarea').fill(text);
    await page.locator('.wr-box textarea').press('Enter');
    await page.waitForFunction((n) => document.querySelectorAll('.wr-turn .wr-hers').length > n, before, { timeout: 30_000 });
    return last(page).innerText();
  };

  const visitor = await fresh();
  await visitor.goto(`${BASE}/roxi/pidele`, { waitUntil: 'networkidle' });
  check((await visitor.locator('.pd li').count()) >= 12, 'the page shows what she can write');
  check((await wide(visitor)) <= 0, 'and it fits on a telephone');
  await shot(visitor, 'pidele');
  await visitor.getByRole('link', { name: 'Mensaje para un cliente que no volvió a contestar' }).click();
  await last(visitor).waitFor({ timeout: 30_000 });
  check(/¿Cómo se llama el cliente\?/.test(await last(visitor).innerText()), 'touching one begins it at once');
  check(!/di=/.test(visitor.url()), 'and what they asked is not in the address');
  await send(visitor, 'Marta');
  const third = await send(visitor, 'La cama matrimonial');
  check(/Pregunta 3 de 3/.test(third), 'she says how many are left');
  await shot(visitor, 'receta-pregunta');
  await visitor.getByRole('button', { name: 'Saltar esta' }).click();
  const box = visitor.locator('.wr-made textarea');
  await box.waitFor({ timeout: 30_000 });
  check(/^Hola, Marta, ¿cómo está\? Le escribo por la cama matrimonial\.\n¿Todavía le interesa\?/.test(await box.inputValue()), 'the text comes out with the answers in it, and without what they skipped');
  await visitor.waitForTimeout(400);
  check(await box.evaluate((it) => it.scrollHeight <= it.clientHeight + 4), 'the whole text is in sight');
  await box.fill(`${await box.inputValue()}\nSaludos.`);
  await visitor.getByRole('button', { name: 'Copiar' }).click();
  check((await visitor.evaluate(() => navigator.clipboard.readText())).endsWith('Saludos.'), 'what is copied is what they changed');
  check(/wa\.me\/\?text=Hola%2C%20Marta/.test(await visitor.locator('.wr-made a[href*="wa.me"]').getAttribute('href')), 'and it can go on WhatsApp');
  check(/Lo escribió un programa, no una persona/.test(await last(visitor).innerText()), 'who wrote it is said');
  await shot(visitor, 'receta-hecha');
  const one = await box.inputValue();
  await visitor.getByRole('button', { name: 'Otra versión' }).click();
  await visitor.waitForFunction((before) => { const all = document.querySelectorAll('.wr-made textarea'); return all.length > 1 && all[all.length - 1].value !== before; }, one, { timeout: 30_000 });
  check(true, 'another version is another one');
  check(/liquidación|Nicaragua|país/i.test(await send(visitor, 'me despidieron, cuánto me toca')), 'and what she did before, she still does');
  check((await wide(visitor)) <= 0, 'the conversation fits on a telephone');

  // What people mean, whatever words they use (docs/roxi/WRITING.md, "What words mean").
  const asks = async (text) => { const page = await fresh(); await page.goto(`${BASE}/roxi/chat`, { waitUntil: 'networkidle' }); const said = await send(page, text); return { page, said }; };
  check(/Guion para exponer en clase/.test((await asks('mañana tengo que exponer sobre el agua')).said), 'she knows which lesson they mean');
  const next = await asks('quiero grabar algo de lo que hago para subirlo');
  check(/¿O buscabas alguna de estas\?/.test(next.said), 'under an answer of hers she offers the lesson that is nearer');
  check((await wide(next.page)) <= 0, 'and it fits on a telephone');
  await shot(next.page, 'o-buscabas');
  await next.page.goto(`${BASE}/roxi/pidele?busca=${encodeURIComponent('quiero grabar algo para subirlo')}`, { waitUntil: 'networkidle' });
  check(await next.page.getByRole('link', { name: 'Guion de un video corto para vender' }).isVisible(), 'and the search of the page finds it in other words too');
  check(/centro de salud/.test((await asks('tengo un bulto en el seno')).said), 'somebody who tells of their body is told who can help');
  check(!/Números de emergencia\n|\b118\b|\b911\b/.test((await asks('di un número equivocado')).said.split('¿Es alguna')[0]), 'a number is not an emergency');
  check(/118|911|128/.test((await asks('número de la policía en Nicaragua')).said), 'and whoever asks whom to call is told');

  const stranger = await fresh();
  for (const path of ['/admin/maestro', '/admin/maestro/lecciones']) {
    const answer = await stranger.goto(`${BASE}${path}`);
    check(/\/login/.test(stranger.url()) || answer.status() === 404, `${path} is not for a stranger`);
  }
  await stranger.goto(`${BASE}/clase`, { waitUntil: 'networkidle' });
  check(/YOU ARE GOING TO TEACH ROXI/.test(await stranger.locator('pre').first().innerText()), 'a teacher finds how to teach');
  await stranger.locator('input[name=key]').fill('yvk_not_a_key_that_exists');
  await stranger.locator('textarea[name=lessons]').fill(JSON.stringify([LESSON]));
  await stranger.getByRole('button', { name: 'Entregar' }).click();
  check(/no abre la clase/.test(await stranger.locator('form [role=alert]').innerText()), 'and without the key nothing comes in');
  await shot(stranger, 'clase');
  const api = (name, body, key) => fetch(`${BASE}/api/v1/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify(body) });
  check((await api('teach_lessons', { lessons: [LESSON] })).status === 401, 'nor by the API');

  if (who) {
    const founder = await fresh();
    await founder.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
    await founder.locator('input[name=email]').fill(who.founder);
    await founder.locator('input[name=password]').fill(who.password);
    await founder.locator('input[name=password]').press('Enter');
    await founder.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 30_000 });
    await founder.goto(`${BASE}/admin/maestro`, { waitUntil: 'networkidle' });
    check(/La clase está cerrada/.test(await founder.locator('main').innerText()), 'the founder finds the class closed');
    await founder.getByRole('button', { name: 'Abrir la clase' }).click();
    const message = founder.locator('.sc-message textarea');
    await message.waitFor();
    const key = /yvk_[\w-]+/.exec(await message.inputValue())[0];
    check(/Do not use or mention anything private/.test(await message.inputValue()), 'the message to his assistant is ready to copy');
    check(/está abierta/.test(await founder.locator('main').innerText()), 'and it says until when it is open');
    await shot(founder, 'maestro-abierta');

    await stranger.goto(`${BASE}/clase`, { waitUntil: 'networkidle' });
    await stranger.locator('input[name=key]').fill(key);
    await stranger.locator('textarea[name=lessons]').fill(JSON.stringify({ lessons: [LESSON, { ...LESSON, slug: 'con-telefono', lines: ['Llama al 8888 7777.'] }], abilities: [{ name: 'Comparar vuelos', what: 'Busca vuelos en varias páginas.', needs: ['internet'] }] }));
    await stranger.getByRole('button', { name: 'Entregar' }).click();
    const result = JSON.parse(await stranger.locator('form pre').innerText());
    check(result.lessons[0].kept === true && result.lessons[1].kept === false && result.abilities[0].kept === true, 'the teacher hands in by the page, and a telephone is refused');
    check((await (await api('teach_try', { messages: ['mis fotos salen oscuras'] }, key)).json()).with === 'lesson', 'and by the API it hears what it taught');
    check((await api('my_listings', {}, key)).status === 404, 'the key opens nothing else');
    const before = await fresh();
    await before.goto(`${BASE}/roxi/chat`, { waitUntil: 'networkidle' });
    check(/Limpia el lente/.test(await send(before, 'mis fotos salen oscuras')), 'and anybody hears it at once');
    check(/YOU ARE GOING TO TEACH ROXI/.test(await (await fetch(`${BASE}/clase/instrucciones`)).text()), 'the instructions are also there as plain words');

    await founder.goto(`${BASE}/admin/maestro`, { waitUntil: 'networkidle' });
    await founder.locator('.sc-lesson summary').first().click();
    check(/Limpia el lente/.test(await founder.locator('.sc-lesson').first().innerText()), 'the founder reads the whole lesson');
    check((await wide(founder)) <= 0, 'on his telephone');
    await shot(founder, 'maestro-lista');
    const example = (await message.count()) ? '' : 'Aquí van:\n```json\n' + JSON.stringify({ lessons: [{ kind: 'answer', slug: 'limpiar-la-pantalla', title: 'Limpiar la pantalla del teléfono', group: 'phone', asks: ['cómo limpio la pantalla del celular', 'mi pantalla está llena de grasa', 'limpiar la pantalla sin rayarla', 'la pantalla tiene huellas', 'puedo mojar la pantalla'], lines: ['Apaga el teléfono antes de empezar.'] }, { slug: 'rota' }] }) + '\n```\n¿Sigo?';
    await founder.locator('.sc-paste textarea[name=text]').fill(example);
    await founder.getByRole('button', { name: 'Enseñárselas a Roxi' }).click();
    await founder.locator('.sc-paste [role=status]').first().waitFor({ timeout: 30_000 });
    check(/aprendió 1\. No pasaron 1/.test(await founder.locator('.sc-paste').innerText()), 'he pastes a whole answer of a chat, and is told what went in');
    check(/"rota"/.test(await founder.locator('.sc-paste textarea[readonly]').inputValue()), 'with the reasons ready to send back');
    await shot(founder, 'maestro-pegar');
    check(/Apaga el teléfono/.test(await send(before, 'la pantalla tiene huellas')), 'and she knows that one too');
    await founder.goto(`${BASE}/admin/maestro`, { waitUntil: 'networkidle' });
    await visitor.goto(`${BASE}/roxi/pidele`, { waitUntil: 'networkidle' });
    check(/Tomar buenas fotos/.test(await visitor.locator('.pd').innerText()), 'and it is on the page for everybody');
    await founder.getByRole('button', { name: 'Cerrar la clase ahora' }).click();
    await founder.waitForURL(/hecho=closed/);
    check((await api('teach_lessons', { lessons: [LESSON] }, key)).status === 401, 'closed, the key opens nothing');
    await founder.locator('.sc-lesson', { hasText: LESSON.title }).first().locator('summary').click();
    await founder.getByRole('button', { name: `Borrar: ${LESSON.title}` }).click();
    await founder.waitForURL(/hecho=removed/);
    check(!/Limpia el lente/.test(await send(before, 'mis fotos salen oscuras')), 'and what he deletes, she forgets');
  }

  check(errors.length === 0, `no errors on any page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await browser.close();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
