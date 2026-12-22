// The motorcycle: one used every day with its chain late, each kind of page, a new one, and the look before riding.
const put = (name, value) => [`doc/yavaya-${name}.json`, JSON.stringify(value)];
const day = (ago) => { const date = new Date(Date.now() - ago * 86_400_000); return new Date(date.getTime() - 6 * 3_600_000).toISOString().slice(0, 10); };
const did = (part, act, km, ago) => ({ part, act, km, on: day(ago) });
const bike = {
  id: 'a', name: 'La Negra', model: 'ybr', paint: 'black', reading: { km: 23140, on: day(9) }, counts: true, week: 320, own: {}, wrong: [], without: [], tell: true, walked: null,
  done: [did('oil', 'renew', 20600, 65), did('chain', 'look', 22880, 14), did('tyres', 'look', 22400, 26), did('brakes', 'look', 22000, 34), did('plug', 'renew', 18900, 100), did('valves', 'look', 21500, 45)],
  fills: [{ id: '1', on: day(16), km: 22830, paid: 200, volume: 4.1 }, { id: '2', on: day(12), km: 22990, paid: 200, volume: 4.1 }, { id: '3', on: day(9), km: 23140, paid: 150, volume: 3.1 }],
};
const other = { ...bike, id: 'b', name: '', model: 'other', paint: 'red', reading: { km: 640, on: day(0) }, done: [], fills: [], tell: false };
export const still = Boolean(process.env.STILL);
export const senses = process.env.SENSES !== '0';
export const size = process.env.SIZE ? Object.fromEntries(['width', 'height'].map((key, i) => [key, Number(process.env.SIZE.split('x')[i])])) : undefined;
export const disk = Object.fromEntries([...(process.env.EMPTY ? [] : [put('motos', { shown: 'a', bikes: [bike, other] })]), put('pueblo', { id: '1', code: 'ca.ni.ms.masaya', name: 'Masaya', context: 'Masaya, Nicaragua', currency: 'NIO' })]);
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'movilidad', tool: 'moto'${process.env.WITH ? `, with: '${process.env.WITH}'` : ''} }); }, []); return <HubHost />; }`;
export const api = {};
const wait = (page, ms) => page.waitForTimeout(ms);
const roll = (by) => async (page) => { await page.mouse.move(200, 600); await page.mouse.wheel(0, by); await wait(page, 800); };
const press = (name, ms = 1100) => async (page) => { await page.getByRole('button', { name, exact: true }).last().click(); await wait(page, ms); };
const back = press('Volver', 1800);
const all = {
  arriving: async (page) => { await wait(page, 1500); },
  parked: async (page) => { await wait(page, 5200); },
  next: roll(420),
  more: roll(700),
  rest: roll(900),
  chain: async (page) => { await page.mouse.wheel(0, -6000); await wait(page, 400); await roll(420)(page); await page.getByRole('button', { name: /^Cadena/ }).first().click(); await wait(page, 2600); },
  'chain-how': roll(560),
  'chain-own': roll(700),
  oiled: async (page) => { await press('Ya la aceité', 1800)(page); await page.mouse.wheel(0, -6000); await wait(page, 700); },
  'not-today': async (page) => { await press('No fue hoy')(page); },
  tyres: async (page) => { await back(page); await roll(420)(page); await page.getByRole('button', { name: /^Llantas/ }).first().click(); await wait(page, 2600); },
  unknown: async (page) => { await back(page); await roll(420)(page); await page.getByRole('button', { name: /^Líquido/ }).first().click(); await wait(page, 2600); },
  'walk-1': async (page) => { await back(page); await press('Revisarla antes de salir', 2600)(page); },
  'walk-2': press('Está bien', 2600),
  'walk-3': press('Está bien', 2600),
  'walk-5': async (page) => { await press('Está bien', 700)(page); await press('Algo falla', 2600)(page); },
  'walk-6': press('Está bien', 2600),
  'walk-end': press('Está bien', 2600),
  'walk-again': async (page) => { await press('Terminar', 1500)(page); await press('Revisarla antes de salir', 500)(page); for (let i = 0; i < 6; i += 1) await press('Está bien', 400)(page); await wait(page, 1500); },
  km: async (page) => { await press('Terminar', 1500)(page); await press('Poner los que marca hoy')(page); await roll(240)(page); },
  fuel: async (page) => { await press('Dejarlo como estaba')(page); await roll(900)(page); await press('Gasolina', 1500)(page); },
  'fuel-more': roll(700),
  other: async (page) => { await back(page); await page.mouse.wheel(0, -6000); await wait(page, 500); await roll(200)(page); await page.getByText('Mi moto', { exact: true }).first().click(); await wait(page, 6500); await page.mouse.wheel(0, -6000); await wait(page, 400); },
  'other-next': roll(480),
  edit: async (page) => { await roll(3000)(page); await press('Cambiar sus datos', 2500)(page); },
  'edit-blue': async (page) => { await page.getByRole('radio', { name: 'Azul' }).click(); await wait(page, 420); },
  'edit-more': roll(700),
};
// With EMPTY=1: somebody who has never written one down.
const first = {
  new: async (page) => { await wait(page, 3500); },
  'new-model': async (page) => { await page.getByText('Bajaj Boxer', { exact: true }).click(); await page.getByRole('radio', { name: 'Verde' }).click(); await wait(page, 900); },
  'new-more': roll(560),
  'new-wheels': async (page) => {
    const box = async (name) => page.getByRole('slider', { name, exact: true }).or(page.getByLabel(name, { exact: true })).first().boundingBox();
    const at = await box('Miles'); await page.mouse.move(at.x + 20, at.y + 40); await page.mouse.down(); await page.mouse.move(at.x + 20, at.y - 60, { steps: 8 }); await wait(page, 120);
    await page.screenshot({ path: process.env.SCREENS ? `${process.env.SCREENS}/out/moto/new-turning.png` : 'turning.png' });
    await page.mouse.move(at.x + 20, at.y - 170, { steps: 8 }); await page.mouse.up(); await wait(page, 700);
  },
  'new-saved': async (page) => { await press('Listo', 6500)(page); },
  'new-list': roll(470),
  'new-oil': async (page) => { await page.getByRole('button', { name: /^Cadena/ }).first().click(); await wait(page, 2600); },
  'new-never': async (page) => { await page.getByText('No me acuerdo', { exact: true }).click(); await wait(page, 1400); },
};
const only = process.env.ONLY?.split(',');
const plan = process.env.EMPTY ? first : all;
export const shots = only ? Object.fromEntries(Object.entries(plan).filter(([name]) => only.some((start) => name.startsWith(start)))) : plan;
