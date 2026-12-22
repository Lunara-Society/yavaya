// "Hablá inglés": a phrase, somebody saying it, and what was understood.
export const senses = true;
export const papers = [];
export const still = process.env.STILL === '1';
export const size = process.env.SIZE ? { width: Number(process.env.SIZE.split('x')[0]), height: Number(process.env.SIZE.split('x')[1]) } : undefined;
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'aprender', tool: 'english' }); }, []); return <HubHost />; }`;
const wait = (page, ms) => page.waitForTimeout(ms);
const tell = (page, name, event) => page.evaluate(([n, e]) => globalThis.SENSES.tell(n, e), [name, event]);
const press = (name) => (page) => page.getByRole('button', { name, exact: true }).last().click();
const speak = async (page, text, level) => { await press('Decila vos')(page); await wait(page, 200); await tell(page, 'level', { level }); await tell(page, 'heard', { text }); };
export const shots = {
  ready: (page) => wait(page, 2200),
  saying: async (page) => { await speak(page, 'how can i', 0.8); await wait(page, 500); },
  partly: async (page) => { await tell(page, 'ended', { text: 'how can i hell you', why: null }); await wait(page, 1600); },
  all: async (page) => { await speak(page, 'how can i help you', 0.4); await tell(page, 'ended', { text: 'how can I help you', why: null }); await wait(page, 520); },
  next: async (page) => { await press('La que sigue')(page); await wait(page, 700); },
  below: async (page) => { await page.mouse.move(200, 500); await page.mouse.wheel(0, 500); await wait(page, 900); },
};
