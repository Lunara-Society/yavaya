// "Leeme este papel": a prescription in Spanish, then a letter in English.
import { readFileSync } from 'node:fs';
const near = (name) => new URL(`../reading/${name}`, import.meta.url);
const paper = (name) => ({ uri: `data:image/jpeg;base64,${readFileSync(near(`${name}.jpg`)).toString('base64')}`, ...JSON.parse(readFileSync(near(`${name}.json`), 'utf8')) });
export const papers = process.env.PAPER === 'carta' ? [paper('carta')] : [paper('receta'), paper('carta')];
export const spanish = ['AVISO DE CITA Carta de ejemplo', 'Estimado señor López:', 'Su cita es el 15 de enero a las 9:00 a. m. Traiga su pasaporte, dos fotos y un comprobante de domicilio. Si no puede venir, llámenos al menos un día antes.', 'Llegue 15 minutos antes. No se permiten alimentos ni bebidas dentro del edificio.', 'Atentamente, La oficina'];
export const senses = true;
export const still = process.env.STILL === '1';
export const size = process.env.SIZE ? { width: Number(process.env.SIZE.split('x')[0]), height: Number(process.env.SIZE.split('x')[1]) } : undefined;
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'salud', tool: 'read' }); }, []); return <HubHost />; }`;
const wait = (page, ms) => page.waitForTimeout(ms);
const press = (name) => async (page) => { await page.getByRole('button', { name }).last().click(); };
export const shots = {
  camera: (page) => wait(page, 1800),
  looking: async (page) => { await press('Elegir una foto')(page); await wait(page, 700); },
  title: async (page) => { await wait(page, 1300); },
  dose: async (page) => { await press('Lo que sigue')(page); await wait(page, 150); await press('Lo que sigue')(page); await wait(page, 2300); },
  finds: async (page) => { await press('Parar')(page); await page.mouse.move(200, 600); await page.mouse.wheel(0, 460); await wait(page, 900); },
  remind: async (page) => { await press('Que me lo recuerde')(page); await wait(page, 2200); },
  foreign: async (page) => { await press('Volver')(page); await wait(page, 500); await page.evaluate(() => globalThis.driver.show({ kind: 'tool', district: 'salud', tool: 'read' })); await wait(page, 1500); await press('Elegir una foto')(page); await wait(page, 2600); },
  spanish: async (page) => { await press('Pasarlo al español')(page); await wait(page, 4200); },
};
