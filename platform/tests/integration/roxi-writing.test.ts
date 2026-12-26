import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { resetServerEnvCache } from '@/config/env';
import { ROXI_MEMORY_RULES } from '@/config/business-rules';
import { closeDb, db } from '@/server/db/client';
import { locations, mercaditoListings, roxiHelpDaily, roxiItems, roxiLists, userProfiles, users } from '@/server/db/schema';
import { register } from '@/server/domains/identity/service';
import { memberClock } from '@/server/domains/roxi/world';
import { recordEntry, voidEntry, recentEntries } from '@/server/domains/roxi/business';
import { addPerson, fiadoBook } from '@/server/domains/roxi/fiado';
import { memberList } from '@/server/domains/roxi/list';
import { addItem, listItems } from '@/server/domains/roxi/items';
import { watchMatches } from '@/server/domains/roxi/world';
import { helloFor } from '@/server/domains/roxi/writing/hello';
import { readReady } from '@/ui/mercadito/ready';
import { savePermission } from '@/server/domains/roxi/memory';
import type { Reply } from '@/server/domains/roxi/writing/reply';
import { RATE_LIMITS } from '@/server/security/rate-limit';
import { writtenAnswer, type Written } from '@/server/domains/whatsapp/written';
import { resetTransactionalData } from '../helpers/database';

/**
 * Writing to Roxi (docs/roxi/WRITING.md), from the door the page knocks on: what she finds, what she keeps and only
 * when asked, and what she never keeps.
 */
const session = { user: { userId: '' }, sessionId: '00000000-0000-4000-8000-000000000001', createdAt: new Date() };
let signedIn: typeof session | null = null;
vi.mock('@/server/auth/context', async (original) => ({ ...(await original<object>()), currentSession: async () => signedIn }));

vi.mock('@/i18n/server', async () => { const { createTranslator } = await import('@/i18n'); return { getTranslator: async () => ({ locale: 'es', t: createTranslator('es') }) }; });

const context = { networkHash: null, addressHash: 'roxi-writing-test', deviceFingerprint: null, userAgent: 'vitest' };
let managua: string;

async function person(name = 'Vecina') {
  const { userId } = await register(db(), { email: `writing-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: name, locale: 'es', acceptedTerms: true }, context);
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  return userId;
}
async function member() {
  const userId = await person();
  await db().update(userProfiles).set({ locationId: managua }).where(eq(userProfiles.userId, userId));
  signedIn = { ...session, user: { userId } };
  return userId;
}
async function ad(title: string, priceMinor = 150_000) {
  await db().insert(mercaditoListings).values({ id: crypto.randomUUID(), sellerUserId: await person('Vende'), title, description: 'En buen estado', priceMinor, currencyCode: 'NIO', category: 'home', condition: 'used', locationId: managua, publishedAt: new Date() });
}
type Said = Reply & { ok: boolean; error?: string; country?: string };
async function write(messages: unknown, more: Record<string, unknown> = {}, headers: Record<string, string> = {}): Promise<Said & { status: number }> {
  const { POST } = await import('@/app/api/roxi/write/route');
  const response = await POST(new Request('https://yavaya.lat/api/roxi/write', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://yavaya.lat', 'x-forwarded-host': 'yavaya.lat', 'accept-language': 'es', ...headers }, body: JSON.stringify({ messages, timeZone: 'America/Managua', ...more }) }));
  expect(response.headers.get('cache-control')).toContain('no-store');
  return { ...((await response.json()) as Said), status: response.status };
}

beforeEach(async () => {
  await resetTransactionalData();
  signedIn = null;
  const [row] = await db().select().from(locations).where(eq(locations.code, 'ca.ni.mn.managua')).limit(1);
  managua = row!.id;
});
afterEach(() => { vi.unstubAllEnvs(); resetServerEnvCache(); });
afterAll(async () => { await closeDb(); });

describe('for everybody', () => {
  it('works out a sum without an account, and says with what', async () => {
    const said = await write(['me prestan 10000 y pago 1200 al mes', 'un año']);
    expect(said.status).toBe(200);
    expect(said.sum?.answer.headline).toContain('44');
    expect(said.sum?.used.join(' ')).toMatch(/10,000.*1,200.*12/);
  });
  it('gives the price of a paper before how to ask for it, and remembers the country for the page', async () => {
    const said = await write(['cuánto cuesta el pasaporte', 'soy de honduras']);
    expect(said).toMatchObject({ country: 'hn', factsFirst: true });
    expect(said.facts?.[0]?.prices?.length).toBeGreaterThan(0);
    expect((await write(['cuánto cuesta la cédula'], { country: 'ni' })).facts?.[0]?.title).toBe('Nicaragua');
    // A country she does not know is not passed on.
    expect((await write(['cuánto cuesta la cédula'], { country: '<b>' })).country).toBeUndefined();
  });
  it('gives the numbers at once in an emergency, knowing the country or not', async () => {
    expect((await write(['mi hijo no respira'], { country: 'ni' })).phones?.[0]).toEqual({ label: 'Ambulancia', number: '102' });
    const anywhere = await write(['mi hijo no respira']);
    expect(anywhere.everywhere?.length).toBeGreaterThanOrEqual(7);
    expect(anywhere.everywhere?.[0]).toMatch(/Nicaragua: ambulancia 102/);
    expect((await write(['huele a gas en mi casa'], { country: 'ni' }))).toMatchObject({ phones: [{ number: '115' }, { number: '102' }] });
  });
  it('finds an ad whatever its accents and by its other names, and says when there is none', async () => {
    await ad('Colchón matrimonial casi nuevo');
    await ad('Refrigeradora Mabe de dos puertas');
    await ad('Casa en alquiler, barrio tranquilo');
    expect((await write(['busco un colchon'])).found?.map(({ title }) => title)).toEqual(['Colchón matrimonial casi nuevo']);
    expect((await write(['busco una nevera usada en managua'])).found?.map(({ title }) => title)).toEqual(['Refrigeradora Mabe de dos puertas']);
    expect((await write(['ando buscando casa en alquiler'])).found?.map(({ title }) => title)).toEqual(['Casa en alquiler, barrio tranquilo']);
    const none = await write(['busco un submarino']);
    expect(none.found).toBeUndefined();
    expect(none.lines[0]).toContain('submarino');
  });
  it('keeps nothing of somebody without an account, and tells them so', async () => {
    const fact = await write(['acordate que mi hija se llama Sofía']);
    expect(fact.lines.join(' ')).toContain('cuenta');
    const reminder = await write(['recordame pagar la luz mañana a las 5', 'sí']);
    expect(reminder.links[0]?.href).toMatch(/^https:\/\/calendar\.google\.com\/.*Pagar\+la\+luz.*T170000/);
    expect(await db().select().from(roxiItems)).toEqual([]);
  });
  it('refuses another site, an empty message and too many of them', async () => {
    expect((await write(['hola'], {}, { origin: 'https://otra.example' })).status).toBe(403);
    expect((await write([])).status).toBe(400);
    expect((await write(['  ', 7, null])).status).toBe(400);
    expect((await write('hola')).status).toBe(400);
    const { limit } = RATE_LIMITS.roxiWrite;
    vi.spyOn(RATE_LIMITS.roxiWrite, 'limit', 'get').mockReturnValue(2 as typeof limit);
    await write(['hola']);
    await write(['hola']);
    expect((await write(['hola'])).status).toBe(429);
    vi.restoreAllMocks();
  });
});

describe('for a member', () => {
  it('asks before a reminder, keeps it at the hour of where they live, and once', async () => {
    const userId = await member();
    const asked = await write(['recordame pagar la luz mañana a las 5'], { timeZone: 'Europe/Madrid' });
    expect(asked.chips).toHaveLength(2);
    expect(await listItems(db(), userId, 'reminder')).toEqual([]);
    const yes = ['recordame pagar la luz mañana a las 5', asked.chips[0]!];
    await write(yes, { timeZone: 'Europe/Madrid' });
    await write(yes, { timeZone: 'Europe/Madrid' });
    const [reminder, ...others] = await listItems(db(), userId, 'reminder');
    expect(others).toEqual([]);
    expect(reminder?.title).toBe('Pagar la luz');
    // Five in the afternoon in Managua is eleven at night in London.
    expect(reminder?.dueAt?.toISOString()).toMatch(/T23:00:00/);
  });
  it('without a plan that repeats, says it once and leaves the repeating to their calendar', async () => {
    const userId = await member();
    const said = await write(['recordame los días 5 pagar el internet', 'sí']);
    expect(said.lines.join(' ')).toContain('Pro');
    expect(said.alert).toBe(true);
    expect(said.links[0]?.href).toContain('FREQ%3DMONTHLY');
    expect((await listItems(db(), userId, 'reminder')).map(({ title, repeat }) => [title, repeat])).toEqual([['Pagar el internet', 'none']]);
    expect((await write(['recordame regar las plantas de lunes a viernes a las 6 de la mañana', 'sí'])).links[0]?.href).toContain('BYDAY%3DMO%2CTU%2CWE%2CTH%2CFR');
  });
  it('remembers with a yes, or by herself with the permission, and finds it when asked', async () => {
    const userId = await member();
    expect((await write(['acordate que mi hija se llama Sofía'])).chips).toHaveLength(2);
    expect(await listItems(db(), userId, 'fact')).toEqual([]);
    await write(['acordate que mi hija se llama Sofía', 'sí']);
    expect((await write(['cómo se llama mi hija?'])).lines).toEqual(['Me dijiste:', '«Mi hija se llama Sofía»']);
    await savePermission(db(), userId, { general: true, sensitive: false });
    await write(['acordate que calzo 38']);
    expect((await listItems(db(), userId, 'fact')).map(({ title }) => title).sort()).toEqual(['Calzo 38', 'Mi hija se llama Sofía']);
    // The sensitive needs its own permission.
    expect((await write(['acordate que soy diabética'])).chips).toHaveLength(2);
    expect((await write(['cómo se llama mi hija?'])).lines).toEqual(['Me dijiste:', '«Mi hija se llama Sofía»']);
    expect((await write(['qué sabés de mí'])).lines.join(' ')).toMatch(/Sofía.*Calzo 38/);
  });
  it('never keeps a password, not even with a yes', async () => {
    const userId = await member();
    await savePermission(db(), userId, { general: true, sensitive: true });
    const said = await write(['acordate que mi contraseña es gato123', 'sí']);
    expect(said.lines.join(' ')).toMatch(/contraseñas/);
    expect(await listItems(db(), userId, 'fact')).toEqual([]);
    expect(ROXI_MEMORY_RULES.facts).toBeGreaterThan(0);
  });
});

describe('the notebook of a member', () => {
  const plainly = (text: string | undefined) => (text ?? '').replace(/\u00a0/g, ' ');
  it('says back what it understood, and writes it with a yes, once', async () => {
    const userId = await member();
    const asked = await write(['hoy vendí 1800 de frijoles']);
    expect(asked.lines.map(plainly)).toEqual(['¿Lo anoto así en tu libreta?', 'Venta: C$1,800 (frijoles)']);
    expect(await recentEntries(db(), userId)).toHaveLength(0);
    const id = crypto.randomUUID();
    const yes = ['hoy vendí 1800 de frijoles', 'Sí, guárdalo'];
    expect((await write(yes, { id })).lines.map(plainly)).toEqual(['Anotado.', 'Hoy llevas C$1,800 en ventas.']);
    // A bad connection sends the same message again; the same words another day are another sale.
    expect((await write(yes, { id })).lines.map(plainly)).toEqual(['Anotado.', 'Hoy llevas C$1,800 en ventas.']);
    expect((await write(yes, { id: crypto.randomUUID() })).lines.map(plainly)).toEqual(['Anotado.', 'Hoy llevas C$3,600 en ventas.']);
    expect(await recentEntries(db(), userId)).toMatchObject([{ kind: 'sale', amount: 1800, currency: 'NIO', note: 'frijoles' }, { kind: 'sale' }]);
  });
  it('keeps who owes, knows them by part of their name, and adds up in the database', async () => {
    const userId = await member();
    expect((await write(['doña maría me debe 200 de arroz'])).lines.map(plainly)).toEqual(['¿Lo anoto así en tu libreta?', 'Doña María te debe C$200 (arroz)', 'Doña María es un nombre nuevo en tu libreta.']);
    const id = crypto.randomUUID();
    for (let twice = 0; twice < 2; twice += 1) expect((await write(['doña maría me debe 200 de arroz', 'sí'], { id })).lines.map(plainly)).toEqual(['Anotado.', 'Doña María te debe C$200 en total.']);
    expect((await fiadoBook(db(), userId)).people).toHaveLength(1);
    expect((await write(['maria me pagó 50'])).lines.map(plainly)).toEqual(['¿Lo anoto así en tu libreta?', 'Doña María te pagó C$50', 'A Doña María le quedan C$150 por pagar.']);
    await write(['maria me pagó 50', 'sí'], { id: crypto.randomUUID() });
    await write(['le fié 80 a Carlos', 'sí'], { id: crypto.randomUUID() });
    const owed = await write(['quién me debe']);
    expect(owed.rows?.map((row) => [row.label, plainly(row.amount)])).toEqual([['Doña María', 'C$150'], ['Carlos', 'C$80']]);
    expect(plainly(owed.small)).toBe('En total: C$230');
    // She writes the reminder; they send it, from their own WhatsApp.
    expect(decodeURIComponent(owed.rows![0]!.link!.href)).toContain('Hola, Doña María.');
    expect((await write(['cuánto me debe carlos'])).lines.map(plainly)).toEqual(['Carlos te debe C$80 en total.']);
    expect((await write(['cuánto me debe Pedro'])).lines).toEqual(['No tengo a Pedro en tu libreta.']);
    await write(['Carlos me pagó 80', 'sí'], { id: crypto.randomUUID() });
    expect((await write(['cuánto me debe carlos'])).lines).toEqual(['Carlos ya no te debe nada.']);
  });
  it('asks which one when two have the name', async () => {
    const userId = await member();
    for (const name of ['María López', 'María Ruiz']) await addPerson(db(), userId, { name, phone: '' });
    const which = await write(['maría me debe 200']);
    expect(which.chips.sort()).toEqual(['María López', 'María Ruiz']);
    expect((await write(['maría me debe 200', 'María Ruiz'])).lines.map(plainly)[1]).toBe('María Ruiz te debe C$200');
  });
  it('tells how the day went without calling it profit', async () => {
    await member();
    expect((await write(['cuánto vendí hoy'])).lines).toEqual(['Hoy no tengo nada anotado. Dímelo como lo dirías: «vendí 500» o «gasté 200 en mercadería».']);
    for (const said of ['vendí 900 y me costó 600', 'gasté 200 en mercadería', 'gasté 50 en luz']) await write([said, 'sí'], { id: crypto.randomUUID() });
    const today = await write(['cómo va mi negocio']);
    expect(today.rows?.map((row) => [row.label, plainly(row.amount)])).toEqual([['Ventas', 'C$900'], ['Mercadería', 'C$200'], ['Otros gastos', 'C$50'], ['Ganancia donde me dijiste el costo', 'C$300'], ['Lo que entró menos lo que salió', 'C$650']]);
    expect(today.small).toContain('no es la ganancia');
    expect((await write(['cómo va mi negocio', 'Este mes'])).lines).toEqual(['Este mes']);
  });
  it('needs an account, and a place to know in which money', async () => {
    expect((await write(['hoy vendí 1800'])).links[0]!.href).toBe('/register');
    signedIn = { ...session, user: { userId: await person() } };
    expect((await write(['hoy vendí 1800'])).lines[0]).toContain('elige en tu perfil dónde vives');
    expect((await write(['hoy vendí 20 dólares'])).lines.map(plainly)[1]).toBe('Venta: $20');
  });
});

describe('the shopping list', () => {
  it('of a member is one on the server, sealed, joined from two telephones', async () => {
    const userId = await member();
    const said = await write(['apunta arroz, dos libras de queso y jabón en mi lista']);
    expect(said.lines).toEqual(['Apunté arroz, dos libras de queso y jabón.', '¿Algo más?']);
    expect(said.list).toMatchObject({ things: [{ what: 'Arroz' }, { what: 'Dos libras de queso' }, { what: 'Jabón' }], version: 1 });
    const [row] = await db().select().from(roxiLists);
    expect(row!.bodySealed).not.toContain('rroz');
    const spent = await write(['mi lista', 'ya compré el arroz a 38']);
    expect(spent.lines.join(' ')).toMatch(/Taché arroz\. Te faltan 2 cosas\. Hasta ahora suma C\$\s?38\./);

    const { GET, PUT } = await import('@/app/api/roxi/list/route');
    const put = async (list: unknown, version?: number) => (await (await PUT(new Request('https://yavaya.lat/api/roxi/list', { method: 'PUT', headers: { origin: 'https://yavaya.lat', 'x-forwarded-host': 'yavaya.lat' }, body: JSON.stringify({ list, version }) }))).json()) as { list: { things: Array<{ what: string }> }; version: number };
    // The other telephone began from the first version, in a market without signal.
    const joined = await put({ things: [{ what: 'Jabón', done: true }, { what: 'Pan' }] }, 1);
    expect(joined.list.things.map(({ what }) => what).sort()).toEqual(['Arroz', 'Dos libras de queso', 'Jabón', 'Pan']);
    // From the last one, what they took off stays off.
    expect((await put({ things: [{ what: 'Pan' }] }, joined.version)).list.things).toEqual([{ what: 'Pan' }]);
    expect(await (await GET()).json()).toMatchObject({ ok: true, list: { things: [{ what: 'Pan' }] } });
    signedIn = null;
    expect((await GET()).status).toBe(401);
    expect((await memberList(db(), userId)).list.things).toHaveLength(1);
  });
  it('of whoever has no account comes and goes with the message, and is kept nowhere', async () => {
    const said = await write(['me falta sal en la lista'], { list: { things: [{ what: 'Pan' }], often: { Leche: 3 } } });
    expect(said.list).toEqual({ things: [{ what: 'Pan' }, { what: 'Sal' }], often: { Leche: 3 } });
    expect(said.chips).toEqual(['Apunta leche']);
    expect(await db().select().from(roxiLists)).toEqual([]);
  });
});

describe('selling, waiting and being received', () => {
  it('leaves the ad written, for the seller to publish', async () => {
    for (let i = 0; i < 5; i += 1) await ad(`Cama usada ${i}`, 100_000 + i * 10_000);
    const price = await write(['quiero vender mi cama'], { country: 'ni' });
    expect(price.lines.join(' ').replace(/\u00a0/g, ' ')).toMatch(/lo parecido se pide entre \S+ ?1,100 y \S+ ?1,300/);
    const done = await write(['vendo cama matrimonial, casi nueva, en 1500, en Masaya', 'Nada más'], { country: 'ni' });
    expect(done.ad).toMatchObject({ title: 'Cama matrimonial', facts: 'Hogar · Como nuevo · Masaya', text: 'Vendo cama matrimonial. Estado: como nuevo. En Masaya.' });
    const [page, hash] = done.links[0]!.href.split('#');
    expect(page).toBe('/mercadito/listo?de=roxi');
    expect(readReady(hash!)).toEqual({ title: 'Cama matrimonial', price: '1500', currency: 'NIO', category: 'home', condition: 'like_new', description: 'Vendo cama matrimonial. Estado: como nuevo. En Masaya.' });
  });
  it('tells a member when it appears, whatever its accents and its name there', async () => {
    const userId = await member();
    const none = await write(['busco un colchon']);
    expect(none.chips).toEqual(['Sí, avísame']);
    expect((await write(['busco un colchon', 'Sí, avísame'])).lines[0]).toContain('te aviso');
    await write(['busco un colchon', 'Sí, avísame']);
    const watches = await listItems(db(), userId, 'watch');
    expect(watches).toHaveLength(1);
    await ad('Colchón matrimonial');
    expect((await watchMatches(db(), watches[0]!, new Date(Date.now() - 60_000))).map((match) => match.title)).toEqual(['Colchón matrimonial']);
    const cheap = await write(['avisame cuando haya una nevera de menos de 5000 córdobas', 'sí']);
    expect(cheap.lines[1]!.replace(/\u00a0/g, ' ')).toBe('«nevera», hasta C$5,000');
    await ad('Refrigeradora LG', 400_000);
    await ad('Refrigeradora nueva', 900_000);
    const nevera = (await listItems(db(), userId, 'watch')).find((item) => item.query === 'nevera')!;
    expect((await watchMatches(db(), nevera, new Date(Date.now() - 60_000))).map((match) => match.title)).toEqual(['Refrigeradora LG']);
  });
  it('shows a member their own ads', async () => {
    const userId = await member();
    expect((await write(['mis anuncios'])).lines[0]).toContain('no tienes anuncios abiertos');
    await db().insert(mercaditoListings).values({ id: crypto.randomUUID(), sellerUserId: userId, title: 'Mi moto', description: 'En buen estado', priceMinor: 150_000, currencyCode: 'NIO', category: 'vehicles', condition: 'used', locationId: managua, publishedAt: new Date() });
    await ad('La de otro');
    expect((await write(['mis anuncios'])).found?.map((item) => item.title)).toEqual(['Mi moto']);
  });
  it('receives them by name, with what they left for today', async () => {
    const userId = await member();
    const now = new Date('2026-12-24T15:00:00Z');
    expect(await helloFor(db(), userId, 'Luis Pérez', 'es', now)).toEqual(['Hola, Luis.', '¿Qué necesitas?']);
    await addItem(db(), userId, { kind: 'reminder', body: { title: 'Pagar la luz' }, dueAt: new Date('2026-12-24T23:00:00Z') });
    expect((await helloFor(db(), userId, 'Luis Pérez', 'es', now))[1]!.replace(/\s/g, '')).toBe('Parahoytienes«Pagarlaluz»alas5:00p.m.');
  });
  it('tells what they have today or tomorrow, counts what is private, and says what comes next on a free day', async () => {
    const userId = await member();
    expect((await write(['¿qué tengo hoy?'])).lines[0]).toBe('Hoy no tienes nada apuntado conmigo.');
    const at = (hours: number) => new Date(Date.now() + hours * 3_600_000);
    const title = (rows: { label: string }[] | undefined) => rows?.map(({ label }) => label);
    await addItem(db(), userId, { kind: 'reminder', body: { title: 'Llamar a Rosa' }, dueAt: at(24 * 9) });
    await addItem(db(), userId, { kind: 'reminder', body: { title: 'Cita del banco' }, dueAt: at(24 * 9 + 1), private: true });
    const free = await write(['¿qué tengo hoy?']);
    expect([free.lines, title(free.rows)]).toEqual([['Hoy no tienes nada apuntado conmigo.', 'Lo próximo es:'], ['Llamar a Rosa']]);
    const all = await write(['mis recordatorios']);
    expect(title(all.rows)).toEqual(['Llamar a Rosa']);
    expect(all.small).toContain('Hay 1 más en lo privado');
    expect(JSON.stringify(all)).not.toContain('banco');
    await addItem(db(), userId, { kind: 'reminder', body: { title: 'Mañana sin falta' }, dueAt: at(24) });
    expect(title((await write(['¿qué tengo mañana?'])).rows)).toEqual(['Mañana sin falta']);
  });
  it('counts how it ended, and nothing of what was said', async () => {
    await write(['hola']);
    await write(['xq zzz wrt']);
    await write(['vendo cama usada en 100 dólares', 'nada más']);
    const rows = await db().select({ event: roxiHelpDaily.event, count: roxiHelpDaily.count }).from(roxiHelpDaily);
    expect(Object.fromEntries(rows.map((row) => [row.event, row.count]))).toEqual({ written_lost: 1, written_ad: 1 });
  });
});

describe('on WhatsApp, when ElevenLabs is silent', () => {
  const now = new Date('2026-12-25T02:00:00Z');
  const came = (text: string | null, more: Partial<Written> = {}): Written => ({ direction: 'in', kind: 'text', text, at: new Date(now.getTime() - 60_000), ...more });
  const nicaragua = { name: 'Nicaragua', speech: null, code: 'ni', timeZone: 'America/Managua' };
  const answer = (latest: Written[], earlier: Written[] = []) => writtenAnswer(db(), { latest, earlier, country: nicaragua, chat: 'one', now });

  it('answers with whole addresses, and knows the country by the number', async () => {
    const said = await answer([came('cuánto cuesta el pasaporte')]);
    expect(said?.text).toContain('*Nicaragua*');
    expect(said?.text).toMatch(/https?:\/\/[^\s]+\/roxi\/guias\/papers_passport/);
    expect(said?.handover).toBe(false);
  });
  it('goes on with what was said a moment ago, never with yesterday', async () => {
    const earlier = [came('me despidieron, ganaba 9000'), came('¿Desde cuándo?', { direction: 'out' })];
    expect((await answer([came('hace 3 años'), came('hoy')], earlier))?.text).toContain('En total');
    const old = earlier.map((message) => ({ ...message, at: new Date(now.getTime() - 86_400_000) }));
    expect((await answer([came('hace 3 años')], old))?.text).not.toContain('En total');
  });
  it('answers the question and not the "gracias" after it, says that it cannot hear, and leaves a sticker alone', async () => {
    expect((await answer([came('cuánto cuesta el pasaporte'), came('gracias')]))?.text).toContain('Nicaragua');
    expect((await answer([came(null, { kind: 'audio' })]))?.text).toContain('audios');
    expect((await answer([came(null, { kind: 'image' })]))?.text).toContain('fotos');
    expect(await answer([came(null, { kind: 'sticker' })])).toBeNull();
  });
  it('calls the team when a person is needed', async () => {
    for (const text of ['quiero hablar con una persona', 'mi marido me pega', 'me quiero morir', 'no me escriban más']) expect((await answer([came(text)]))?.handover, text).toBe(true);
    expect((await answer([came('me quiero morir')]))?.text).toContain('102');
  });
  it('keeps nothing', async () => {
    expect((await answer([came('acordate que mi hija se llama Sofía')]))?.text).toContain('no guardo nada');
    expect(await db().select().from(roxiItems)).toEqual([]);
  });
});


describe('Roxi workbench through member entry points', () => {
  it('offers local draft tools to all and requires an account for CSV', async () => {
    expect((await write(['Crear documento profesional'])).links[0]?.href).toBe('/roxi/taller#document');
    expect((await write(['Crear pieza gráfica'])).links[0]?.href).toBe('/roxi/taller#media');
    const guest = await write(['Descargar informe de negocio']);
    expect(guest.lines.join(' ')).toContain('sesión');
    const { GET } = await import('@/app/api/roxi/business/report/route');
    expect((await GET(new Request('https://yavaya.lat/api/roxi/business/report?period=day'))).status).toBe(401);
    await member();
    expect((await write(['Descargar informe de negocio'])).links[0]?.href).toBe('/roxi/taller#business');
  });
  it('reports only the signed-in member, by currency and excluding voids', async () => {
    const first = await member();
    const other = await person('Otro');
    await db().update(userProfiles).set({ locationId: managua }).where(eq(userProfiles.userId, other));
    const { today } = await memberClock(db(), first);
    await recordEntry(db(), first, { kind: 'sale', amount: 100, cost: 30, currency: 'NIO', day: today });
    await recordEntry(db(), first, { kind: 'expense', amount: 120, currency: 'NIO', day: today });
    await recordEntry(db(), first, { kind: 'sale', amount: 25, currency: 'USD', day: today });
    const mistaken = await recordEntry(db(), first, { kind: 'sale', amount: 654321, currency: 'USD', day: today });
    await voidEntry(db(), first, mistaken.id);
    await recordEntry(db(), other, { kind: 'sale', amount: 987654, currency: 'NIO', day: today });
    const { GET } = await import('@/app/api/roxi/business/report/route');
    const url = 'https://yavaya.lat/api/roxi/business/report?period=';
    expect((await GET(new Request(url + 'wrong'))).status).toBe(400);
    // An attacker-chosen id is ignored.
    const response = await GET(new Request(url + 'day&userId=' + other));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('content-disposition')).toContain('.csv');
    const csv = await response.text();
    expect(csv).toContain('"NIO",100.00,1,100.00,30.00,70.00,0.00,120.00,-20.00');
    expect(csv).toContain('"USD",25.00,1,0.00');
    expect(csv).not.toContain('987654');
    expect(csv).not.toContain('654321');
    signedIn = { ...session, user: { userId: other } };
    const theirs = await (await GET(new Request(url + 'day'))).text();
    expect(theirs).toContain('987654.00');
    expect(theirs).not.toContain('"USD"');
  });
});
