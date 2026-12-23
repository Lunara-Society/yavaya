// "Hacé tu mueble": a bench, its pieces, a table, a shelf with too much on it and with a wall, what to buy, how to cut it, and the steps.
export const still = process.env.STILL === '1';
export const size = process.env.SIZE ? { width: Number(process.env.SIZE.split('x')[0]), height: Number(process.env.SIZE.split('x')[1]) } : undefined;
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'hogar', tool: 'furniture' }); }, []); return <HubHost />; }`;
const wait = (page, ms) => page.waitForTimeout(ms);
const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const down = (page, by) => page.mouse.move(200, 640).then(() => page.mouse.wheel(0, by)).then(() => wait(page, 700));
const kind = (page, name) => page.getByText(name, { exact: true }).first().click();
const show = (page, start) => page.evaluate((s) => globalThis.driver.show({ kind: 'tool', district: 'hogar', tool: 'furniture', with: s }), start);
export const shots = {
  start: (page) => wait(page, 3000),
  apart: async (page) => { await press(page, 'Ver las piezas'); await wait(page, 2200); },
  touched: async (page) => { await press(page, 'Verlo armado'); await wait(page, 1500); await page.mouse.click(210, 275); await wait(page, 1200); },
  table: async (page) => { await kind(page, 'Mesa'); await wait(page, 2200); },
  shelf: async (page) => { await show(page, 'shelf.120x150'); await wait(page, 2400); },
  heavy: async (page) => { await down(page, 560); await page.evaluate(() => { const [dial] = [...document.querySelectorAll('[aria-label^="Peso en cada repisa"]')]; const roll = dial && [dial, ...dial.querySelectorAll('*')].find((node) => node.scrollWidth > node.clientWidth + 20); if (roll) roll.scrollLeft += 45; }); await wait(page, 2600); },
  buy: (page) => down(page, 560),
  cuts: async (page) => { await press(page, 'Cómo se corta'); await down(page, 620); },
  step1: async (page) => { await press(page, 'Armarlo paso a paso'); await wait(page, 2200); },
  step2: async (page) => { await press(page, 'Listo, sigue'); await wait(page, 2200); },
  step4: async (page) => { await press(page, 'Listo, sigue'); await wait(page, 900); await press(page, 'Listo, sigue'); await wait(page, 2200); },
};
