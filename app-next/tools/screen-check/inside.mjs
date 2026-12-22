// "Por dentro": the toilet cut open and taken apart, a piece, a guide step by step, the test of the colour, the tap and its drops, the gas and its weight.
export const still = process.env.STILL === '1';
export const size = process.env.SIZE ? { width: Number(process.env.SIZE.split('x')[0]), height: Number(process.env.SIZE.split('x')[1]) } : undefined;
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'hogar', tool: 'inside' }); }, []); return <HubHost />; }`;
const wait = (page, ms) => page.waitForTimeout(ms);
const down = (page, by) => page.mouse.move(200, 640).then(() => page.mouse.wheel(0, by)).then(() => wait(page, 700));
const tap = (page, name, exact = true) => page.getByRole('button', { name, exact }).last().click();
const choose = (page, name) => page.getByRole('radio', { name, exact: true }).click();
const open = (page, start) => page.evaluate((to) => { globalThis.driver.close?.(); globalThis.driver.show({ kind: 'tool', district: 'hogar', tool: 'inside', with: to }); }, start).then(() => wait(page, 2600));
const next = (page) => tap(page, 'Siguiente').then(() => wait(page, 1900));
export const shots = {
  start: (page) => wait(page, 3600),
  apart: async (page) => { await choose(page, 'Desarmado'); await wait(page, 3600); },
  piece: async (page) => { await page.getByRole('button', { name: 'sapito', exact: true }).click(); await wait(page, 2400); },
  troubles: async (page) => { await tap(page, 'Volver'); await choose(page, 'Por dentro'); await wait(page, 1500); await down(page, 420); },
  runs: async (page) => { await tap(page, 'Se oye correr el agua todo el tiempo'); await wait(page, 2200); await next(page); },
  fault: async (page) => { await tap(page, 'No'); await wait(page, 2200); },
  shut: async (page) => { await tap(page, 'Empezar'); await wait(page, 2200); },
  gone: async (page) => { await next(page); await next(page); await next(page); },
  wait: async (page) => { await open(page, 'dye.2'); },
  colour: async (page) => { await tap(page, 'Seguir sin esperar'); await wait(page, 4200); },
  tap: async (page) => { await open(page, 'tap'); },
  runsWater: async (page) => { await tap(page, 'Abrir la llave'); await wait(page, 1500); },
  tapApart: async (page) => { await choose(page, 'Desarmado'); await wait(page, 3600); },
  washer: async (page) => { await open(page, 'washer'); },
  washerOut: async (page) => { await open(page, 'washer.6'); },
  drops: async (page) => { await open(page, 'drops'); for (let i = 0; i < 6; i += 1) { await tap(page, 'Cayó una gota', false); await wait(page, 900); } await wait(page, 700); },
  gas: async (page) => { await open(page, 'gas'); },
  gasApart: async (page) => { await choose(page, 'Desarmado'); await wait(page, 3600); },
  soap: async (page) => { await open(page, 'soap.2'); await wait(page, 1500); },
  weigh: async (page) => { await open(page, 'weigh'); const boxes = page.getByRole('textbox'); await boxes.nth(0).fill('41.5'); await boxes.nth(1).fill('20.5'); await boxes.nth(1).blur(); await wait(page, 1200); await down(page, 480); },
  smell: async (page) => { await open(page, 'smell'); },
  help: async (page) => { await open(page, 'flapper.8'); await tap(page, 'No'); await wait(page, 1500); await down(page, 300); },
};
