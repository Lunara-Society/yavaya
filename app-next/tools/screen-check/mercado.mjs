// The stall and its tools, the boards and the safety page, with a made-up server. NOBODY=1 is a market where nobody sells yet.
const since = '2026-03-02T12:00:00Z';
const picture = (a, b) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><rect x="90" y="150" width="220" height="150" rx="14" fill="rgba(0,0,0,.28)"/></svg>`)}`;
const items = [
  { id: '1', title: 'Hamaca tejida de Masaya, dos plazas', price: 'C$ 1,850', image: picture('#7A3B2E', '#D9A05B'), reserved: false, town: 'Masaya', seller: { name: 'Rosa Mendoza', yayId: 'YAY-9367-4947' } },
  { id: '2', title: 'Rosquillas somoteñas, docena', price: 'C$ 120', image: picture('#8A6A33', '#E8D1A0'), reserved: true, town: 'Masaya', seller: { name: 'Don Beto', yayId: 'YAY-2' } },
];
const post = { id: '0f8fad5b-d9cb-469f-a165-70867728950e', district: 'salud', subdistrict: 'medical_equipment', subdistrictLabel: 'Equipo médico', kind: 'offer', title: 'Silla de ruedas en préstamo', body: 'La usó mi papá seis meses y está en buen estado. La presto sin costo por el tiempo que haga falta. Se retira en Masaya, cerca del parque.', price: null, town: 'Masaya', open: true, author: { name: 'Marta Solís', yayId: 'YAY-1' }, own: false, photos: [picture('#2C3A44', '#8FA6B2')], at: since, url: 'https://yavaya.lat/salud/x' };
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { Shop } from './src/shop/Shop';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'hub', district: 'mercado' }); }, []); return <><Shop /><HubHost /></>; }`;
export const api = {
  '/api/mobile/v1/stall': { ok: true, own: true, name: 'Rosa Mendoza', yayId: 'YAY-9367-4947', since, phoneVerified: true, url: 'https://yavaya.lat/members/YAY-9367-4947', card: '', deals: { done: 12, good: 11 }, founder: [{ town: 'Masaya', number: 3 }], items },
  '/api/mobile/v1/deals': (url, body) => (body?.action === 'open' ? { ok: true, token: 'abcdefghijklmnopqrstuvwx', expiresAt: new Date(Date.now() + 14 * 60000).toISOString(), title: items[0].title, url: 'https://yavaya.lat/trato/abcdefghijklmnopqrstuvwx' } : { ok: true, count: { done: 12, good: 11 }, waiting: [{ id: 'd', title: 'Rosquillas somoteñas', other: 'Carlos', otherYayId: 'YAY-2', role: 'seller' }] }),
  '/api/mobile/v1/searches': { ok: true, items: [{ id: 's', query: 'Bicicleta para niño', category: null, town: 'Masaya', fresh: 2 }, { id: 't', query: 'Refrigeradora', category: null, town: null, fresh: 0 }] },
  '/api/mobile/v1/alerts': { ok: true, unread: 1, items: [{ id: 'n1', title: 'Lucía se ofreció a acompañarte', body: 'Mañana a las 7:30, Managua', category: 'company', path: '/salud/compania', read: false, at: new Date(Date.now() - 300000).toISOString() }, { id: 'n2', title: 'Alguien vende lo que buscabas', body: 'Bicicleta para niño, C$ 1,200', category: 'mercadito', path: '/mercadito/guardadas', read: true, at: new Date(Date.now() - 90000000).toISOString() }] },
  '/api/mobile/v1/boards/salud': { ok: true, corners: [{ key: 'home_care', label: 'Cuidado en casa' }, { key: 'medical_equipment', label: 'Equipo médico' }, { key: 'blood_donation', label: 'Donación de sangre' }], items: [post, { ...post, id: '1f8fad5b-d9cb-469f-a165-70867728950e', title: 'Busco donante O negativo', kind: 'request', subdistrictLabel: 'Donación de sangre', photos: [], town: 'Managua' }], hasMore: false, page: 1 },
  [`/api/mobile/v1/boards/post/${post.id}`]: { ok: true, post, contact: 'https://wa.me/505', signIn: false },
  '/api/mobile/v1/safety': { ok: true, blocks: [{ yayId: 'YAY-7', name: 'Persona bloqueada' }] },
  '/api/mobile/v1/feed/mercadito': { ok: true, items: (process.env.NOBODY ? [] : items).map((item) => ({ id: item.id, title: item.title, detail: item.price, place: 'Masaya', image: item.image, featured: false, seller: item.seller })), page: 1, hasMore: false },
  '/api/mobile/v1/mercadito/2f8fad5b-d9cb-469f-a165-70867728950e': { id: '2f8fad5b-d9cb-469f-a165-70867728950e', title: items[0].title, description: 'Tejida a mano en Masaya, hilo de algodón. Aguanta dos personas. Se puede ver en la casa cualquier tarde.', price: items[0].price, category: 'Artesanía', condition: 'Nuevo', status: 'published', place: 'Masaya', featured: false, photos: [items[0].image], seller: { displayName: 'Rosa Mendoza', yayId: 'YAY-9367-4947', memberSince: since, phoneVerified: true }, behalf: 'Doña Julia', url: 'https://yavaya.lat/mercadito/x', own: false, contact: { kind: 'whatsapp', href: 'https://wa.me/505' } },
  '/api/mobile/v1/mercadito/3f8fad5b-d9cb-469f-a165-70867728950e': { id: '3f8fad5b-d9cb-469f-a165-70867728950e', title: items[0].title, description: 'Tejida a mano en Masaya, hilo de algodón.', price: items[0].price, category: 'Artesanía', condition: 'Nuevo', status: 'published', place: 'Masaya', featured: false, photos: [items[0].image], seller: { displayName: 'Rosa Mendoza', yayId: 'YAY-9367-4947', memberSince: since, phoneVerified: true }, behalf: null, url: 'https://yavaya.lat/mercadito/x', own: true, contact: null },
};
let looks = 0;
Object.assign(api, {
  '/api/mobile/v1/film': { ok: true, open: true, limits: { least: 2, most: 90, bytes: 262144000, words: 300 }, links: [{ type: 'service_provider', id: 'u', title: '', price: null, image: null }, ...items.map((item) => ({ type: 'mercadito_listing', id: item.id, title: item.title, price: item.price, image: item.image }))] },
  'POST /api/mirador/uploads': { ok: true, videoId: 'v1', partBytes: 8388608, parts: 1 },
  'PUT /api/mirador/uploads/v1/parts/1': { ok: true, received: 1, parts: 1 },
  'POST /api/mirador/uploads/v1/complete': { ok: true, videoId: 'v1', detailsError: null },
  '/api/mirador/videos/v1': () => ({ ok: true, video: { status: looks++ ? 'ready' : 'processing' } }),
});
const wait = (page, ms) => page.waitForTimeout(ms);
const open = (screen, ms = 1400) => async (page) => { await page.evaluate((s) => globalThis.driver.show(s), screen); await wait(page, ms); };
const tool = (name, extra = {}, ms = 1400) => open({ kind: 'tool', district: 'mercado', tool: name, ...extra }, ms);
const all = {
  hub: async (page) => { await wait(page, 2600); },
  sell: open({ kind: 'sell', fields: {} }),
  'sell-filled': async (page) => { await page.getByLabel('¿Qué es?').fill('Mesa de madera para seis'); await page.getByRole('textbox', { name: 'Precio' }).fill('4500'); await page.getByRole('button', { name: 'Agregar detalles' }).click(); await page.mouse.move(200, 500); await page.mouse.wheel(0, 420); await wait(page, 500); },
  stall: tool('stall'),
  'stall-2': async (page) => { await page.mouse.move(200, 500); await page.mouse.wheel(0, 520); await wait(page, 500); },
  deal: tool('deal'),
  'deal-code': async (page) => { await page.getByRole('button', { name: 'Mostrar mi código' }).click(); await wait(page, 700); await page.getByRole('button', { name: /Hamaca/ }).click(); await wait(page, 900); },
  wanted: tool('wanted'),
  hour: tool('hour'),
  godparent: tool('godparent'),
  bring: tool('bring'),
  'bring-ready': tool('bring', { with: 'Vendo bicicleta de montaña aro 26\nPoco uso, frenos nuevos. Se entrega en Masaya.\nC$ 3,200' }),
  'bring-ready-2': async (page) => { await page.getByLabel('¿Cómo se llama? Si lo sabés').fill('Marvin'); await page.mouse.move(200, 500); await page.mouse.wheel(0, 700); await wait(page, 500); },
  'sell-ready': open({ kind: 'sell', fields: { from: 'ready', title: 'Bicicleta de montaña aro 26', price: '3200', category: 'sports', condition: 'like_new', description: 'Poco uso, frenos nuevos.' } }),
  alerts: tool('alerts'),
  board: tool('board', { with: 'salud' }),
  post: tool('post', { with: post.id }),
  publish: tool('publishPost', { with: 'salud' }),
  safety: tool('safety'),
  present: tool('present', {}, 1800),
  'present-picked': async (page) => { await page.getByRole('button', { name: 'Hamaca tejida de Masaya, dos plazas. C$ 1,850', exact: true }).click(); await wait(page, 1600); },
  'street-0': tool('street', {}, 900),
  street: async (page) => { await wait(page, 9000); },
  'street-visit': async (page) => { await page.getByRole('button', { name: 'Acercarme' }).click(); await wait(page, 9000); },
  'street-free': async (page) => { await page.getByRole('button', { name: 'Siguiente' }).click(); await wait(page, 500); await page.getByRole('button', { name: 'Siguiente' }).click(); await wait(page, 9000); },
  film: tool('film', { with: '1' }, 1600),
  'film-detail': async (page) => { await page.getByRole('button', { name: 'Empezar a filmar' }).click(); await wait(page, 5400); },
  'film-price': async (page) => { await wait(page, 4600); },
  'film-publish': async (page) => { await page.getByRole('button', { name: 'Parar' }).click(); await wait(page, 1500); },
  'film-publish-low': async (page) => { await page.mouse.move(200, 500); await page.mouse.wheel(0, 900); await wait(page, 500); },
  'film-preparing': async (page) => { await page.getByRole('button', { name: 'Publicar en el Mirador' }).click(); await wait(page, 1200); },
  'film-live': async (page) => { await wait(page, 5200); },
  shop: async (page) => { await page.evaluate(() => { globalThis.driver.close(); globalThis.driver.show({ kind: 'shop', query: '' }); }); await wait(page, 1500); },
  'shop-search': async (page) => { await page.getByPlaceholder('Buscar en el Mercadito').fill('guitarra'); await wait(page, 1500); },
  listing: open({ kind: 'listing', id: '2f8fad5b-d9cb-469f-a165-70867728950e' }, 1400),
  'listing-own': async (page) => { await page.evaluate(() => globalThis.driver.show({ kind: 'listing', id: '3f8fad5b-d9cb-469f-a165-70867728950e' })); await wait(page, 1200); await page.mouse.move(200, 500); await page.mouse.wheel(0, 900); await wait(page, 500); },
  'listing-low': async (page) => { await page.mouse.move(200, 500); await page.mouse.wheel(0, 900); await wait(page, 500); },
};
const only = process.env.ONLY?.split(',');
export const shots = only ? Object.fromEntries(Object.entries(all).filter(([name]) => only.some((start) => name.startsWith(start)))) : all;
