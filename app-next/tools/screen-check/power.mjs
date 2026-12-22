// "¿Qué gasta tanta luz?": a common house, more things in it, one opened, ideas being tried, a bill and the test for a leak.
export const still = process.env.STILL === '1';
export const size = process.env.SIZE ? { width: Number(process.env.SIZE.split('x')[0]), height: Number(process.env.SIZE.split('x')[1]) } : undefined;
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'hogar', tool: 'power' }); }, []); return <HubHost />; }`;
const wait = (page, ms) => page.waitForTimeout(ms);
const have = (page, name) => page.getByRole('switch', { name, exact: true }).click();
const down = (page, by) => page.mouse.move(200, 480).then(() => page.mouse.wheel(0, by)).then(() => wait(page, 700));
export const shots = {
  start: (page) => wait(page, 2400),
  country: async (page) => { await page.getByText('Honduras', { exact: true }).click(); await have(page, 'Aire acondicionado'); await have(page, 'Ducha eléctrica'); await wait(page, 1500); },
  more: async (page) => { await page.getByRole('button', { name: 'Hay más cosas' }).click(); await have(page, 'Cargador'); await down(page, 330); },
  bars: async (page) => { await down(page, 560); await page.getByRole('button', { name: 'Cambiar cuánto se usa: Aire acondicionado' }).click(); await wait(page, 900); },
  ideas: async (page) => { await down(page, 480); await page.getByRole('switch', { name: '¿Y si 3 de esas horas usás abanico?' }).click(); await wait(page, 700); },
  bill: async (page) => { await page.getByRole('button', { name: 'Con tu recibo sale exacto' }).click(); await page.getByRole('button', { name: '¿Hay una fuga?' }).click(); await wait(page, 700); await page.getByPlaceholder('Total del recibo').fill('2480'); await page.getByPlaceholder('Dice «consumo»').fill('380'); await down(page, 620); },
  top: async (page) => { await down(page, -4000); await wait(page, 900); },
};
