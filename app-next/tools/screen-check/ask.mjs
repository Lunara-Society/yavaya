// "¿Qué necesitás?": the compass, what it understands and what it answers.
const town = { id: '0f8fad5b-d9cb-469f-a165-70867728950e', code: 'ca.ni.ms.masaya', name: 'Masaya', context: 'Masaya, Nicaragua', currency: 'NIO' };
export const disk = { 'doc/yavaya-pueblo.json': JSON.stringify(town) };
export const api = { '/api/places': { point: { latitude: 11.974, longitude: -86.094 } } };
export const still = process.env.STILL === '1';
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'mercado', tool: 'ask' }); }, []); return <HubHost />; }`;
const wait = (page, ms) => page.waitForTimeout(ms);
const say = (text, ms = 2600) => async (page) => { await page.getByLabel('¿Qué necesitás?').last().fill(text); await wait(page, ms); };
const all = {
  empty: (page) => wait(page, 3200),
  knee: say('me duele la rodilla izquierda'),
  bike: say('vendo mi bici a 1500'),
  moon: say('¿cuándo hay luna llena?'),
  danger: say('mi papá se desmayó'),
  snake: say('lo picó una culebra'),
  burn: say('me quemé con aceite'),
  meanwhile: async (page) => { await say('mi papá se desmayó')(page); await page.getByRole('button', { name: 'Qué hacer ya' }).last().click(); await wait(page, 4200); },
  wall: say('cuántos bloques lleva una pared de 3 por 4'),
  lost: say('zanfoña tubular'),
  // What is left of the screen when the keyboard is open.
  keyboard: async (page) => { await page.setViewportSize({ width: 412, height: 560 }); await say('no quiero ir sola al ospital', 3000)(page); },
  opened: async (page) => { await page.setViewportSize({ width: 412, height: 892 }); await say('me duele la rodilla izquierda', 600)(page); await page.getByRole('button', { name: /Hoja para el doctor/ }).click(); await wait(page, 4500); },
  back: async (page) => { await page.getByRole('button', { name: 'Volver' }).last().click(); await wait(page, 1500); },
};
const only = process.env.ONLY?.split(',');
export const shots = only ? Object.fromEntries(Object.entries(all).filter(([name]) => only.some((start) => name.startsWith(start)))) : all;
