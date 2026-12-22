// The tools that look out over the land: lights, cuts, the bridge, gifts.
const picture = (a, b) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/></svg>`)}`;
const town = { id: '0f8fad5b-d9cb-469f-a165-70867728950e', code: 'ca.ni.ms.masaya', name: 'Masaya', context: 'Masaya, Nicaragua', currency: 'NIO' };
const light = (code, name, latitude, longitude, posts, founders = 2) => ({ code, name, latitude, longitude, posts, founders });
export const disk = { 'doc/yavaya-pueblo.json': JSON.stringify(town), 'doc/yavaya-mi-gente.json': JSON.stringify(town), 'doc/yavaya-regalos.json': JSON.stringify([{ id: 'r', item: 'Hamaca tejida, dos plazas', price: 'C$ 1,850', image: picture('#7A3B2E', '#D9A05B'), who: 'Mi mamá, doña Carmen', step: 'paid', contact: 'https://wa.me/505' }]) };
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'comunidad', tool: 'lights' }); }, []); return <HubHost />; }`;
export const api = {
  '/api/mobile/v1/lights': { ok: true, towns: [light('ca.ni.mn.managua', 'Managua', 12.136, -86.251, 60, 10), light('ca.ni.le.leon', 'León', 12.4379, -86.878, 9, 4), light('ca.gt.gua.guatemala-city', 'Ciudad de Guatemala', 14.6349, -90.5069, 25, 9), light('ca.sv.ss', 'San Salvador', 13.6929, -89.2182, 12, 5), light('ca.hn.fm', 'Tegucigalpa', 14.0723, -87.1921, 7), light('ca.cr.sj', 'San José', 9.9281, -84.0907, 18, 7), light('ca.pa.pa', 'Ciudad de Panamá', 8.9824, -79.5199, 16, 6)] },
  '/api/mobile/v1/barrio': (url, body) => ({ ok: true, cuts: [{ service: 'power', placeCode: town.code, town: 'Masaya', out: body ? 3 : 2, back: 0, confirmed: Boolean(body), since: new Date(Date.now() - 52 * 60000).toISOString(), mine: body ? 'out' : null }, { service: 'water', placeCode: 'x', town: 'León', out: 4, back: 0, confirmed: true, since: new Date(Date.now() - 3 * 3600000).toISOString(), mine: null }] }),
  '/api/mobile/v1/feed/mercadito': { ok: true, items: [{ id: '1', title: 'Pastel de tres leches, 12 porciones', detail: 'C$ 650', image: picture('#8A6A33', '#E8D1A0'), place: 'Masaya' }, { id: '2', title: 'Hamaca tejida, dos plazas', detail: 'C$ 1,850', image: picture('#7A3B2E', '#D9A05B'), place: 'Masaya' }], page: 1, hasMore: false },
};
const wait = (page, ms) => page.waitForTimeout(ms);
const tool = (district, name, ms = 2500) => async (page) => { await page.evaluate(([d, t]) => globalThis.driver.show({ kind: 'tool', district: d, tool: t }), [district, name]); await wait(page, ms); };
const all = {
  lights: async (page) => { await wait(page, 4200); },
  'lights-town': async (page) => { await page.evaluate(() => 0); await page.mouse.click(346, 484); await wait(page, 3200); },
  cuts: tool('barrio', 'cuts', 3000),
  'cuts-told': async (page) => { await page.getByRole('button', { name: 'Se fue' }).first().click(); await wait(page, 2600); },
  bridge: tool('diaspora', 'bridge', 3600),
  gift: tool('diaspora', 'gift'),
  'gift-one': async (page) => { await page.getByRole('button', { name: /Pastel/ }).click(); await wait(page, 900); },
};
const only = process.env.ONLY?.split(',');
export const shots = only ? Object.fromEntries(Object.entries(all).filter(([name]) => only.some((start) => name.startsWith(start)))) : all;
