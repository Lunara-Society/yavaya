// "Primeros auxilios": the list, one emergency from its first step to its end, the beat, a baby, a birth and practising.
const put = (name, value) => [`doc/yavaya-${name}.json`, JSON.stringify(value)];
export const still = Boolean(process.env.STILL);
export const senses = process.env.SENSES !== '0';
export const size = process.env.SIZE ? Object.fromEntries(['width', 'height'].map((key, i) => [key, Number(process.env.SIZE.split('x')[i])])) : undefined;
export const disk = Object.fromEntries([put('pueblo', { id: '1', code: 'ca.ni.ms.masaya', name: 'Masaya', context: 'Masaya, Nicaragua' }), ...(process.env.ALONE ? [] : [put('confianza', { name: 'Marta', phone: '50588887777' })]), ...(process.env.QUIET ? [put('auxilios-voz', false)] : [])]);
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'salud', tool: 'aid'${process.env.WITH ? `, with: '${process.env.WITH}'` : ''} }); }, []); return <HubHost />; }`;
export const api = {};
const wait = (page, ms) => page.waitForTimeout(ms);
const roll = (by) => async (page) => { await page.mouse.move(200, 500); await page.mouse.wheel(0, by); await wait(page, 900); };
const press = (name, ms = 2600) => async (page) => { await page.getByRole('button', { name, exact: true }).last().click(); await wait(page, ms); };
const pick = (name, ms = 900) => async (page) => { await page.getByText(name, { exact: true }).last().click(); await wait(page, ms); };
const go = (topic, ms = 4200) => async (page) => { await page.evaluate((where) => globalThis.driver.show({ kind: 'tool', district: 'salud', tool: 'aid', with: where }), topic); await wait(page, ms); };
const all = {
  list: async (page) => { await wait(page, 2200); },
  'list-2': roll(560),
  'list-3': roll(620),
  'list-end': roll(2400),
  look: async (page) => { await page.mouse.wheel(0, -9000); await wait(page, 500); await page.getByRole('button', { name: /^No respira/ }).first().click(); await wait(page, 4200); },
  open: press('No responde', 3200),
  'open-late': async (page) => { await wait(page, 8500); },
  call: press('No respira'),
  push: press('Siguiente', 4200),
  'push-30': async (page) => { await pick('Sí: 30 y 2', 5200)(page); },
  'push-more': roll(500),
  breathes: async (page) => { await page.mouse.wheel(0, -4000); await wait(page, 12600); },
  recovered: press('Ya respira'),
  'side-call': press('Siguiente'),
  over: press('Sigue respirando'),
  baby: go('respira:baby'),
  'baby-push': async (page) => { await press('No responde', 700)(page); await press('No respira', 700)(page); await press('Siguiente', 4000)(page); },
  choking: async (page) => { await go('ahoga')(page); await press('No puede', 4300)(page); },
  pulls: press('Siguiente', 4300),
  burn: async (page) => { await go('quema')(page); },
  counting: press('Contar 20 minutos', 2600),
  'burn-dont': async (page) => { await press('Siguiente', 700)(page); await press('Siguiente')(page); },
  fit: async (page) => { await go('convulsion', 5200)(page); },
  'fit-dont': async (page) => { await press('Siguiente', 700)(page); await press('Siguiente')(page); },
  'fit-over': async (page) => { await press('Ya terminó', 700)(page); await press('Siguiente', 700)(page); await press('Siguiente', 2600)(page); },
  birth: go('parto'),
  'birth-head': async (page) => { for (const _ of [1, 2, 3]) await press('Siguiente', 700)(page); await wait(page, 2000); },
  born: async (page) => { await press('Anotar la hora: nació el bebé', 700)(page); await press('Siguiente', 4000)(page); },
  poison: go('veneno'),
  serum: go('suero', 7600),
  heart: go('pecho'),
  practise: go('ritmo', 3200),
  tapping: async (page) => { const box = await page.locator('canvas').last().boundingBox(); for (let i = 0; i < 9; i += 1) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await wait(page, 470); } },
};
const only = process.env.ONLY?.split(',');
export const shots = Object.fromEntries(Object.entries(all).filter(([name]) => !only || only.includes(name)));
