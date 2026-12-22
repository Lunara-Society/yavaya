// The pet's card: a new one, a puppy with its series half done, a grown dog that is late, its tag and its card.
import { existsSync, readFileSync } from 'node:fs';
const put = (name, value) => [`doc/yavaya-${name}.json`, JSON.stringify(value)];
const picture = process.env.PHOTO && existsSync(process.env.PHOTO) ? `data:image/jpeg;base64,${readFileSync(process.env.PHOTO).toString('base64')}` : null;
const day = (ago) => { const date = new Date(Date.now() - ago * 86_400_000); return new Date(date.getTime() - 6 * 3_600_000).toISOString().slice(0, 10); };
const gave = (what, ago) => ({ what, on: day(ago) });
const house = { shown: 'a', country: null, animals: [
  { id: 'a', species: 'dog', name: 'Canela', looks: 'Café, mediana, una oreja caída', phone: '8888 7777', photo: picture, face: picture, born: day(80), given: [gave('core', 25), gave('worms', 20)], before: false, often: 1, tell: true },
  { id: 'b', species: 'cat', name: 'Michi', looks: '', phone: '8888 7777', photo: null, face: null, born: day(1500), given: [gave('core', 300), gave('rabies', 420), gave('worms', 60)], before: true, often: 3, tell: false },
] };
export const still = Boolean(process.env.STILL);
export const senses = process.env.SENSES !== '0';
export const size = process.env.SIZE ? Object.fromEntries(['width', 'height'].map((key, i) => [key, Number(process.env.SIZE.split('x')[i])])) : undefined;
export const disk = Object.fromEntries([put('mascotas', house), put('pueblo', { id: '1', code: 'ca.ni.ms.masaya', name: 'Masaya', context: 'Masaya, Nicaragua', currency: 'NIO' }), [picture ?? 'none', 'photo']]);
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'animales', tool: 'pet' }); }, []); return <HubHost />; }`;
export const api = {};
const wait = (page, ms) => page.waitForTimeout(ms);
const roll = (by) => async (page) => { await page.mouse.move(200, 600); await page.mouse.wheel(0, by); await wait(page, 700); };
const press = (name, ms = 900) => async (page) => { await page.getByRole('button', { name, exact: true }).first().click(); await wait(page, ms); };
const all = {
  card: async (page) => { await wait(page, 4200); },
  back: async (page) => { await page.mouse.click(200, 300); await wait(page, 2200); },
  next: roll(520),
  giving: press('Ya se la pusieron'),
  given: async (page) => { await page.getByText('Hoy', { exact: true }).first().click(); await wait(page, 1500); },
  more: roll(900),
  rest: roll(900),
  // The card as it would be sent: it waits on the page unseen and tiny.
  sent: async (page) => { await page.evaluate(() => { const card = [...document.querySelectorAll('svg')].find((svg) => svg.getAttribute('viewBox') === '0 0 1080 1350').cloneNode(true); Object.assign(card.style, { position: 'fixed', left: 0, top: 0, width: '100vw', height: '125vw', zIndex: 99999 }); card.id = 'sent'; document.body.append(card); }); await wait(page, 300); },
  other: async (page) => { await page.evaluate(() => document.getElementById('sent')?.remove()); await page.mouse.wheel(0, -6000); await wait(page, 500); await page.getByText('Michi', { exact: true }).first().click(); await wait(page, 4000); },
  'other-next': roll(480),
  tag: async (page) => { await page.getByRole('button', { name: 'La placa para su collar' }).click(); await wait(page, 900); },
  new: async (page) => { await page.getByRole('button', { name: 'Volver' }).last().click(); await wait(page, 500); await page.getByRole('button', { name: 'Agregar otra mascota' }).click(); await wait(page, 2600); },
  'new-name': async (page) => { await page.getByRole('textbox').first().fill('Rocky'); await wait(page, 3000); },
  'new-more': roll(700),
};
const only = process.env.ONLY?.split(',');
export const shots = only ? Object.fromEntries(Object.entries(all).filter(([name]) => only.some((start) => name.startsWith(start)))) : all;
