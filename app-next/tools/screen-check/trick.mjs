// "¿Será verdad?": a prize, a relative with a new number, a threat, a key and an ordinary message.
const town = { id: '0f8fad5b-d9cb-469f-a165-70867728950e', code: 'ca.hn.fm.tegucigalpa', name: 'Tegucigalpa', context: 'Tegucigalpa, Honduras', currency: 'HNL' };
export const disk = { 'doc/yavaya-pueblo.json': JSON.stringify(town) };
export const senses = true;
export const papers = [];
export const still = process.env.STILL === '1';
export const size = process.env.SIZE ? { width: Number(process.env.SIZE.split('x')[0]), height: Number(process.env.SIZE.split('x')[1]) } : undefined;
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'barrio', tool: 'trick' }); }, []); return <HubHost />; }`;
const wait = (page, ms) => page.waitForTimeout(ms);
const say = (text) => async (page) => { const again = page.getByRole('button', { name: 'Probar con otro' }); if (await again.count()) { await again.click(); await wait(page, 300); } await page.getByRole('textbox').last().fill(text); await page.mouse.move(200, 500); await page.mouse.wheel(0, -4000); await wait(page, 2200); };
export const shots = {
  empty: (page) => wait(page, 1800),
  prize: say('¡Felicidades! Su número fue seleccionado como ganador de un iPhone 17. Reclame su premio hoy mismo aquí: https://bit.ly/3xYz y deposite L 500 de gastos de trámite.'),
  why: async (page) => { await page.mouse.wheel(0, 520); await wait(page, 900); },
  relative: say('Hola mamá, cambié de número. Se me dañó el celular. ¿Me podés prestar 2000?'),
  threat: say('Sabemos dónde vive y a qué escuela van sus hijos. Si llama a la policía aténgase a las consecuencias.'),
  police: async (page) => { await page.mouse.wheel(0, 600); await wait(page, 900); },
  key: say('Su código de verificación es 482913. No lo comparta con nadie.'),
  honest: say('Hola mamá, llego a las 8. ¿Compro pan?'),
};
