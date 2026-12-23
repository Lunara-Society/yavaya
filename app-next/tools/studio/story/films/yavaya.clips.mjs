// What happens on the app's screens in "Esto es Yavaya" (yavaya.py). The people, papers and things on them are examples.
import * as ask from '../../../screen-check/ask.mjs';
import * as home from '../../../screen-check/home.mjs';
import * as inside from '../../../screen-check/inside.mjs';
import * as last from '../../../screen-check/last.mjs';
import * as moto from '../../../screen-check/moto.mjs';
import * as pet from '../../../screen-check/pet.mjs';
import * as voice from '../../../screen-check/voice.mjs';
import * as work from '../../../screen-check/work.mjs';

/** A tool, open from the start. */
const tool = (plan, district, name, more = '') => ({ ...plan, entry: `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: '${district}', tool: '${name}'${more} }); }, []); return <HubHost />; }` });
/** Somebody types: one letter after the other, as a thumb does. */
const types = (start, text, pace = 0.075) => [...text].map((_, i) => [start + i * pace + (text[i] === ' ' ? 0.03 : 0), (tab) => tab.getByLabel('¿Qué necesitás?').last().fill(text.slice(0, i + 1))]);
/** A finger on a button: down, and up a moment later. */
const press = (at, find) => {
  let where;
  return [[at, async (tab) => { const box = await find(tab).boundingBox(); where = [box.x + box.width / 2, box.y + box.height / 2]; await tab.mouse.move(...where); await tab.mouse.down(); }], [at + 0.13, async (tab) => { await tab.mouse.up(); }]];
};
const button = (name) => (tab) => tab.getByRole('button', { name }).last();
const tell = (at, name, event) => [at, (tab) => tab.evaluate(([n, e]) => globalThis.SENSES.tell(n, e), [name, event])];

export const clips = {
  home: { plan: home, seconds: 7, warm: 2500, acts: press(3.4, (tab) => tab.getByRole('button', { name: '¿Qué necesitás?' }).first()) },
  light: { plan: ask, seconds: 5, warm: 3200, acts: types(0.3, 'se fue la luz') },
  bike: { plan: ask, seconds: 9, warm: 3200, acts: [...types(0.3, 'vendo mi bici a 1500'), ...press(4.4, button(/Vender: Bici/))] },
  english: { plan: ask, seconds: 5, warm: 3200, acts: types(0.3, 'quiero aprender inglés') },
  spoken: { plan: voice, seconds: 7, warm: 2600, acts: [...press(0.4, button('Decirlo con tu voz')), ...Array.from({ length: 34 }, (_, i) => tell(0.8 + i * 0.09, 'level', { level: Math.max(0, 0.42 + 0.4 * Math.sin(i * 1.7) * Math.sin(i * 0.55)) })), tell(1.3, 'heard', { text: 'necesito' }), tell(1.8, 'heard', { text: 'necesito alguien' }), tell(2.3, 'heard', { text: 'necesito alguien que me' }), tell(2.9, 'heard', { text: 'necesito alguien que me arregle la moto' }), tell(3.9, 'ended', { text: 'necesito alguien que me arregle la moto', why: null })] },
  tap: { plan: tool(inside, 'hogar', 'inside', ", with: 'tap'"), seconds: 6, warm: 3600, acts: [[0.6, (tab) => tab.getByRole('radio', { name: 'Desarmado', exact: true }).click()]] },
  moto: { plan: moto, seconds: 6, warm: 300 },
  candle: { plan: tool(last, 'santuario', 'candle'), seconds: 6, warm: 1500 },
  moon: { plan: tool(work, 'campo', 'moon'), seconds: 5, warm: 1500 },
  cv: { plan: tool(work, 'trabajo', 'cv'), seconds: 5, warm: 1500, acts: [[0.8, async (tab) => { await tab.mouse.move(200, 600); await tab.mouse.wheel(0, 260); }]] },
  quote: { plan: tool(work, 'servicios', 'quote'), seconds: 5, warm: 1500 },
  bridge: { plan: tool(work, 'diaspora', 'bridge'), seconds: 5, warm: 1500 },
  pet: { plan: pet, seconds: 5, warm: 1500 },
};
