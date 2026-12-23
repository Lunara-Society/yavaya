// What happens on the app's screens in "Tu puesto en Yavaya" (puesto.py). The people, prices and things on them are examples.
// SEEN is the folder with what the phones' cameras see in it (../seen.py): pot/ and code/.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { button, drawn, field, FPS, goods, market as anyMarket, press, rolls, shows, STILL, tool, writes } from '../hands.mjs';

/** The photo that she took of it at home, before the market. */
const HOME = drawn('films/goods/bike-home.jpg');
const hers = goods.map((one) => (one.id === 'bike' ? { ...one, image: HOME, seller: { name: 'Rosa', yayId: 'YAY-1' } } : one));
const [hammock, bike, bread, pot, guitar] = hers;
const market = { ...anyMarket, api: { ...anyMarket.api, '/api/mobile/v1/feed/mercadito': { ok: true, items: hers, page: 1, hasMore: false } } };
/** What a phone's camera sees, picture after picture; `wait` is how long it has been looking when the clip begins. The same picture is kept once. */
const seen = (name, wait) => {
  const folder = path.join(process.env.SEEN ?? '', name);
  if (!process.env.SEEN || !existsSync(folder)) return undefined;
  const pictures = [], known = new Map();
  const order = readdirSync(folder).filter((file) => file.endsWith('.jpg')).sort().map((file) => {
    const own = readFileSync(path.join(folder, file));
    const key = createHash('sha1').update(own).digest('hex');
    if (!known.has(key)) { known.set(key, pictures.length); pictures.push(`data:image/jpeg;base64,${own.toString('base64')}`); }
    return known.get(key);
  });
  return { pictures, order: [...Array(Math.round(wait * FPS)).fill(order[0]), ...order] };
};
const ID = { bike: '2f8fad5b-d9cb-469f-a165-70867728950e', bread: '3f8fad5b-d9cb-469f-a165-70867728950e' };
const seller = (name, yayId = 'YAY-1') => ({ displayName: name, yayId, memberSince: '2026-03-02T12:00:00Z', phoneVerified: true });
const ad = (id, thing, more) => ({ id, title: thing.title, price: thing.detail, category: 'Deportes', condition: 'Usado', status: 'published', place: 'Masaya', featured: false, photos: [thing.image], seller: seller(thing.seller.name), url: 'https://yavaya.lat', own: false, contact: { kind: 'whatsapp', href: 'https://wa.me/505' }, ...more });
const stall = {
  ok: true, own: true, name: 'Rosa Mendoza', yayId: 'YAY-1', since: '2026-03-02T12:00:00Z', phoneVerified: true, url: 'https://yavaya.lat', card: '', deals: { done: 12, good: 12 }, founder: [{ town: 'Masaya', number: 3 }],
  items: [hammock, bike, pot, guitar].map(({ id, title, detail, image }) => ({ id, title, price: detail, image, reserved: false })),
};
const minutes = (many) => new Date(Date.now() + many * 60000).toISOString();
const person = (id, name, amount, lastDay) => ({ id, name, phone: '50588887777', balances: amount ? [{ currency: 'NIO', amount, label: `C$ ${amount.toLocaleString('en')}` }] : [], lastDay });
const people = [person('a', 'Don Julio', 340, 'ayer'), person('b', 'La vecina Ana', 180, '19 de diciembre'), person('c', 'Marvin, el del taller', 95, '17 de diciembre'), person('d', 'Doña Tere', 0, '15 de diciembre')];
/** The notebook as the server keeps it: what is paid is no longer owed. */
const notebook = () => {
  const paid = { a: false };
  const now = () => people.map((one) => (one.id === 'a' && paid.a ? person('a', 'Don Julio', 140, 'hoy') : one));
  const owed = () => { const amount = now().reduce((sum, one) => sum + (one.balances[0]?.amount ?? 0), 0); return [{ currency: 'NIO', amount, label: `C$ ${amount}` }]; };
  const lines = () => [
    ...(paid.a ? [{ id: '4', kind: 'paid_to_me', label: 'C$ 200', day: 'Hoy', note: '', voided: false }] : []),
    { id: '3', kind: 'owed_to_me', label: 'C$ 120', day: 'Ayer', note: 'Arroz y aceite', voided: false }, { id: '2', kind: 'owed_to_me', label: 'C$ 140', day: '18 de diciembre', note: 'Frijoles, queso', voided: false }, { id: '1', kind: 'owed_to_me', label: 'C$ 80', day: '12 de diciembre', note: 'Pan dulce', voided: false },
  ];
  return {
    '/api/mobile/v1/fiado': () => ({ ok: true, people: now(), owed: owed(), currency: 'NIO' }),
    '/api/mobile/v1/fiado/a': (_url, body) => { if (body?.action === 'paid') paid.a = true; return { ok: true, person: now()[0], lines: lines() }; },
  };
};
/** What is waited for: a row more once it is saved. Or one that is there already, and of which there is something new. */
const waits = (fresh = 0) => {
  const items = fresh ? [{ id: 'g', query: 'Guitarra', category: null, town: 'Masaya', fresh }] : [];
  return { '/api/mobile/v1/searches': (_url, body) => { if (body?.query) items.push({ id: 'g', query: body.query, category: null, town: 'Masaya', fresh: 0 }); return { ok: true, items }; } };
};
/** A deal between two phones: the first one asks every three seconds whether the other has read its code, and `done.now` is when it has. */
const deals = (done) => ({
  '/api/mobile/v1/stall': stall,
  '/api/mobile/v1/deals': (_url, body) => {
    if (body?.action === 'open') return { ok: true, token: TOKEN, expiresAt: minutes(13), title: bike.title, url: `https://yavaya.lat/trato/${TOKEN}` };
    if (body?.action === 'close') { done.now = true; return { ok: true, deal: { title: bike.title } }; }
    return { ok: true, count: { done: done.now ? 13 : 12, good: 12 }, waiting: [] };
  },
});
const TOKEN = 'abcdefghijklmnopqrstuvwx';
const sold = { now: false }, bought = { now: false };
const plan = (api, more = {}) => ({ ...market, api: { ...market.api, ...api }, ...more });
const listing = (id, thing, more) => plan({ [`/api/mobile/v1/mercadito/${id}`]: ad(id, thing, more) });

export const clips = {
  // "Una foto. Un precio. Y listo."
  sell: {
    plan: shows(plan({ '/api/mercadito/listings': { ok: true, id: ID.bike }, [`/api/mobile/v1/mercadito/${ID.bike}`]: ad(ID.bike, bike, { own: true, contact: null, photos: [HOME], seller: seller('Rosa Mendoza') }) }, { papers: [{ uri: HOME }] }), { kind: 'sell', fields: {} }),
    seconds: 8.5, warm: 1500, before: async (tab, go) => { await field('¿Qué es?')(tab).fill('Bicicleta de montaña'); await go(500); },
    acts: [...press(2.35, button('Tomar foto')), ...writes(3.25, field('Precio'), '3200', 0.15), ...press(4.6, button('Publicar'))],
  },
  // "Quien lo quiere te escribe por WhatsApp."
  ad: { plan: shows(listing(ID.bike, bike, { seller: seller('Rosa Mendoza'), description: 'Poco uso, frenos nuevos. Se puede ver cualquier tarde.' }), { kind: 'listing', id: ID.bike }), seconds: 7, warm: 1500, acts: [...rolls(0.8, 1.8, 150), ...press(3.6, button('Escribir por WhatsApp'))] },
  // "Y no es una lista aburrida." The list, and then the street.
  list: { plan: shows(market, { kind: 'shop', query: '' }), seconds: 5, warm: 1800, acts: [...rolls(0.4, 1.8, 260), ...rolls(2.3, 0.8, -260), ...press(3.5, button(/Caminá el mercado/))] },
  // "Tu puesto tiene su propia página, y un código para imprimir."
  stall: { plan: tool(plan({ '/api/mobile/v1/stall': stall }), 'mercado', 'stall'), seconds: 7, warm: 1800, acts: rolls(3.0, 2.2, 560) },
  // "La cámara te dice qué mostrar, toma por toma."
  // Its camera has been looking for a second and a third when the clip begins.
  film: { plan: { ...tool(plan({ '/api/mobile/v1/film': { ok: true, open: true, limits: { least: 2, most: 90, bytes: 262144000, words: 300 }, links: [] } }), 'mercado', 'film'), view: seen('pot', 1.3) ?? drawn('films/goods/pot.jpg') }, seconds: 12, warm: 1500, acts: press(0.4, button('Empezar a filmar')) },
  // "O dejá que Roxi lo presente."
  present: { plan: tool(plan({ '/api/mobile/v1/stall': stall }), 'mercado', 'present'), seconds: 7, warm: 1900, acts: [...press(0.5, button(/^Hamaca tejida/)), ...press(3.2, button(/^Guitarra/))] },
  // "La libreta se acuerda de quién te debe, y cuánto."
  notebook: {
    plan: shows(plan(notebook()), { kind: 'fiado' }), seconds: 9, warm: 1600,
    acts: [...press(1.6, button(/^Don Julio/)), ...press(3.6, button('Pagó')), ...writes(4.7, field('Monto'), '200', 0.17), ...press(5.7, button('Guardar'))],
  },
  // "Dejalo dicho, y te avisamos cuando aparezca."
  wanted: { plan: tool(plan(waits()), 'mercado', 'wanted'), seconds: 6, warm: 1500, acts: [...writes(0.4, field('¿Qué estás buscando?'), 'Guitarra', 0.10), ...press(1.9, button('Avisame cuando aparezca'))] },
  found: { plan: tool(plan(waits(1)), 'mercado', 'wanted'), seconds: STILL, warm: 1800 },
  // "Publicá por ella."
  godparent: {
    plan: { ...tool(market, 'mercado', 'godparent'), papers: [{ uri: bread.image }] }, seconds: 6, warm: 1500,
    before: async (tab, go) => { await button('Tomar foto')(tab).click(); await go(700); await field('¿Qué es?')(tab).fill('Pan dulce'); await field('Precio')(tab).fill('12'); await go(900); },
    acts: [...rolls(0.9, 1.1, 380), ...writes(2.3, field('¿Cómo se llama tu vecino?'), 'Doña Julia', 0.11), ...writes(3.8, field('Su teléfono'), '8888 7777', 0.08)],
  },
  // "Dejale su anuncio listo. Solo le falta decir que sí."
  bring: { plan: tool(market, 'mercado', 'bring', { with: 'Vendo guitarra acústica\nPoco uso, con estuche. Se entrega en Masaya.\nC$ 2,400' }), seconds: 6, warm: 1600, before: async (tab, go) => { await field('¿Cómo se llama? Si lo sabés')(tab).fill('Marvin'); await go(400); }, acts: rolls(1.2, 2.2, 700) },
  // "Que alguien tuyo sepa dónde estás."
  meet: {
    plan: shows(plan({ '/api/mobile/v1/trusted-contact': { ok: true, contact: { name: 'Mamá', phone: '50588887777' } } }), { kind: 'meet', id: ID.bike, title: bike.title, role: 'seller' }), seconds: 8, warm: 1500,
    acts: [...writes(0.4, field('¿Cuándo?'), 'Mañana a las 10', 0.075), ...writes(2.1, field('¿Dónde? (lugar público)'), 'Frente a la iglesia', 0.075), ...press(4.6, button('Avisar a Mamá por WhatsApp'))],
  },
  // "Un código entre los dos teléfonos": who sells shows it, who buys reads it, and it is done for both.
  code: { plan: tool(plan(deals(sold)), 'mercado', 'deal'), seconds: 9, warm: 1500, before: async (tab, go) => { await button(/Mostrar mi código/)(tab).click(); await go(900); await button(/^Bicicleta/)(tab).click(); await go(900); }, acts: [[3.6, async () => { sold.now = true; }]] },
  scan: { plan: { ...tool(plan(deals(bought)), 'mercado', 'deal'), view: seen('code', 0), reads: { after: 3900, data: `https://yavaya.lat/trato/${TOKEN}` } }, seconds: 7, warm: 1500, before: async (tab, go) => { await button(/Escanear el código/)(tab).click(); await go(900); } },
  // The stall by itself, for whoever looks from far away.
  street: { plan: tool(market, 'mercado', 'street'), seconds: STILL, warm: 4600 },
};
