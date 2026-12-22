// The last four tools: study cards, the lost-pet poster, the candle, the rescue call.
import { existsSync, readFileSync } from 'node:fs';
const put = (name, value) => [`doc/yavaya-${name}.json`, JSON.stringify(value)];
const picture = process.env.PHOTO && existsSync(process.env.PHOTO) ? `data:image/jpeg;base64,${readFileSync(process.env.PHOTO).toString('base64')}` : null;
export const disk = Object.fromEntries([
  put('cartel', { kind: 'lost', photo: picture ? { uri: picture, name: 'a.jpg', type: 'image/jpeg' } : null, name: 'Canela', looks: 'Perrita café, mediana, con collar rojo. Cojea un poquito de la pata de atrás.', where: 'Barrio Monimbó, por el parque', when: 'Domingo 20 por la tarde', phone: '8888 7777', reward: 'C$ 1,000' }),
  put('tarjetas-propias', [{ id: 'mine-1', front: 'Capital de Honduras', back: 'Tegucigalpa' }]),
  [picture ?? 'none', 'photo'],
]);
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'aprender', tool: 'cards' }); }, []); return <HubHost />; }`;
export const api = {};
const wait = (page, ms) => page.waitForTimeout(ms);
const tool = (district, name, ms = 1400) => async (page) => { await page.evaluate(([d, t]) => globalThis.driver.show({ kind: 'tool', district: d, tool: t }), [district, name]); await wait(page, ms); };
const all = {
  cards: async (page) => { await wait(page, 1600); },
  'cards-turning': async (page) => { await page.getByRole('button', { name: /How can I help/ }).click(); await wait(page, 170); },
  'cards-back': async (page) => { await wait(page, 1300); },
  'cards-next': async (page) => { await page.getByRole('button', { name: 'La sé' }).click(); await wait(page, 1100); },
  poster: tool('animales', 'poster'),
  'poster-form': async (page) => { await page.mouse.move(200, 500); await page.mouse.wheel(0, 700); await wait(page, 500); },
  candle: tool('santuario', 'candle', 3500),
  'candle-lit': async (page) => { await page.getByRole('textbox').fill('mi abuela Rosa'); await page.getByRole('button', { name: 'Encender la vela' }).click(); await wait(page, 5500); },
  rescue: tool('violeta', 'rescue'),
  'rescue-ringing': async (page) => { await page.getByText('Ahora', { exact: true }).last().click(); await page.getByRole('button', { name: 'Que me llame', exact: true }).click(); await wait(page, 900); },
  'rescue-talking': async (page) => { await page.getByRole('button', { name: 'Contestar' }).click(); await wait(page, 2300); },
  'rescue-after': async (page) => { await page.getByRole('button', { name: 'Colgar' }).click(); await wait(page, 700); },
};
const only = process.env.ONLY?.split(',');
export const shots = only ? Object.fromEntries(Object.entries(all).filter(([name]) => only.some((start) => name.startsWith(start)))) : all;
