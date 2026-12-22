// Talking instead of writing, and light that follows how the phone is held.
const town = { id: '0f8fad5b-d9cb-469f-a165-70867728950e', code: 'ca.ni.ms.masaya', name: 'Masaya', context: 'Masaya, Nicaragua', currency: 'NIO' };
export const disk = { 'doc/yavaya-pueblo.json': JSON.stringify(town) };
export const api = { '/api/places': { point: { latitude: 11.974, longitude: -86.094 } } };
export const senses = true;
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'mercado', tool: 'ask' }); }, []); return <HubHost />; }`;
const wait = (page, ms) => page.waitForTimeout(ms);
const tell = (page, name, event) => page.evaluate(([n, e]) => globalThis.SENSES.tell(n, e), [name, event]);
const open = (page, screen) => page.evaluate((s) => globalThis.driver.show(s), screen);
export const shots = {
  ready: (page) => wait(page, 2600),
  listening: async (page) => { await page.getByRole('button', { name: 'Decirlo con tu voz' }).last().click(); await wait(page, 300); await tell(page, 'level', { level: 0.62 }); await wait(page, 900); },
  hearing: async (page) => { await tell(page, 'heard', { text: 'me duele la' }); await tell(page, 'level', { level: 0.35 }); await wait(page, 900); },
  heard: async (page) => { await tell(page, 'ended', { text: 'me duele la rodilla izquierda', why: null }); await wait(page, 2400); },
  tipped: async (page) => { await tell(page, 'tilt', { x: 0.9, y: 0.6 }); await wait(page, 900); },
  silence: async (page) => { await tell(page, 'tilt', { x: 0, y: 0 }); await page.getByRole('button', { name: 'Borrar' }).click(); await page.getByRole('button', { name: 'Decirlo con tu voz' }).last().click(); await wait(page, 200); await tell(page, 'ended', { text: '', why: 'silence' }); await wait(page, 1200); },
  fields: async (page) => { await open(page, { kind: 'tool', district: 'trabajo', tool: 'cv' }); await wait(page, 2600); await page.mouse.wheel(0, 420); await wait(page, 900); },
  speaking: async (page) => { await page.getByRole('button', { name: /^Decirlo con tu voz/ }).nth(3).click(); await wait(page, 200); await tell(page, 'level', { level: 0.7 }); await tell(page, 'heard', { text: 'trabajé cinco años en una panadería' }); await wait(page, 900); },
};
