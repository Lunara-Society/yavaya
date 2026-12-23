// What happens on the app's screens in "Esto es Yavaya" (yavaya.py). The people, papers and things on them are examples.
import { readFileSync } from 'node:fs';
import * as ask from '../../../screen-check/ask.mjs';
import * as atlas from '../../../screen-check/atlas.mjs';
import * as home from '../../../screen-check/home.mjs';
import * as inside from '../../../screen-check/inside.mjs';
import * as last from '../../../screen-check/last.mjs';
import * as letters from '../../../screen-check/letters.mjs';
import * as moto from '../../../screen-check/moto.mjs';
import * as pet from '../../../screen-check/pet.mjs';
import * as read from '../../../screen-check/read.mjs';
import * as salud from '../../../screen-check/salud.mjs';
import * as voice from '../../../screen-check/voice.mjs';
import * as work from '../../../screen-check/work.mjs';

const FPS = 30;
const near = (name) => new URL(name, import.meta.url);
const drawn = (file) => `data:image/jpeg;base64,${readFileSync(near(file)).toString('base64')}`;
const paper = (name) => ({ uri: drawn(`../../../reading/${name}.jpg`), ...JSON.parse(readFileSync(near(`../../../reading/${name}.json`), 'utf8')) });

/** A screen of the app, open from the start. */
const shows = (plan, screen) => ({ ...plan, entry: `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { Shop } from './src/shop/Shop';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show(${JSON.stringify(screen)}); }, []); return <><Shop /><HubHost /></>; }` });
const tool = (plan, district, name, more = {}) => shows(plan, { kind: 'tool', district, tool: name, ...more });

/** Somebody types: one letter after the other, as a thumb does. */
const types = (start, text, pace = 0.075) => [...text].map((_, i) => [start + i * pace + (text[i] === ' ' ? 0.03 : 0), (tab) => tab.getByLabel('¿Qué necesitás?').last().fill(text.slice(0, i + 1))]);
/** A finger on a button: down, and up a moment later. */
const press = (at, find) => {
  let where;
  return [[at, async (tab) => { const box = await find(tab).boundingBox(); where = [box.x + box.width / 2, box.y + box.height / 2]; await tab.mouse.move(...where); await tab.mouse.down(); }], [at + 0.13, async (tab) => { await tab.mouse.up(); }]];
};
const button = (name) => (tab) => tab.getByRole('button', { name }).last();
const tell = (at, name, event) => [at, (tab) => tab.evaluate(([n, e]) => globalThis.SENSES.tell(n, e), [name, event])];
const soft = (part) => part * part * (3 - 2 * part);
/** A finger that goes from one place to another, a little with each picture. */
const drags = (at, seconds, from, to, how = soft) => {
  const steps = Math.round(seconds * FPS);
  const point = (i) => from.map((value, axis) => value + (to[axis] - value) * how(i / steps));
  return [[at, async (tab) => { await tab.mouse.move(...from); await tab.mouse.down(); }], ...Array.from({ length: steps }, (_, i) => [at + (i + 1) / FPS, (tab) => tab.mouse.move(...point(i + 1))]), [at + (steps + 2) / FPS, (tab) => tab.mouse.up()]];
};
/** A page that goes up under a finger. */
const rolls = (at, seconds, far) => {
  const steps = Math.round(seconds * FPS);
  const by = (i) => Math.round(far * soft((i + 1) / steps)) - Math.round(far * soft(i / steps));
  return Array.from({ length: steps }, (_, i) => [at + i / FPS, async (tab) => { if (!i) await tab.mouse.move(206, 560); await tab.mouse.wheel(0, by(i)); }]);
};
/** A finger that writes a letter in the stone. */
const traces = (at, seconds, word) => {
  let way;
  const steps = Math.round(seconds * FPS);
  return Array.from({ length: steps + 1 }, (_, i) => [at + i / FPS, async (tab) => {
    if (!i) {
      const box = await tab.locator('[aria-label^="Una piedra negra"]').last().boundingBox();
      way = (await tab.evaluate(([w, b]) => globalThis.wayOf(w, b), [word, box])).flat();
    }
    const [x, y] = way[Math.min(way.length - 1, Math.round((i / steps) * (way.length - 1)))];
    await tab.mouse.move(x, y);
    if (!i) await tab.mouse.down();
    if (i === steps) await tab.mouse.up();
  }]);
};
const STILL = 1 / FPS;

const goods = [
  ['hammock', 'Hamaca tejida, dos plazas', 'C$ 1,850', 'Rosa'], ['bike', 'Bicicleta de montaña, aro 26', 'C$ 3,200', 'Carlos'], ['bread', 'Pan dulce, recién hecho', 'C$ 12', 'Don Beto'],
  ['pot', 'Vasija de barro pintada a mano', 'C$ 650', 'Doña Julia'], ['guitar', 'Guitarra acústica', 'C$ 2,400', 'Marvin'],
].map(([id, title, detail, name], i) => ({ id, title, detail, place: 'Masaya', image: drawn(`goods/${id}.jpg`), featured: false, seller: { name, yayId: `YAY-${i}` } }));
const market = { api: { '/api/mobile/v1/feed/mercadito': { ok: true, items: goods, page: 1, hasMore: false } }, disk: ask.disk, senses: true };
/** How loud somebody is while they talk. */
const talks = (from, until) => Array.from({ length: Math.round((until - from) * 11) }, (_, i) => tell(from + i / 11, 'level', { level: Math.max(0, 0.42 + 0.4 * Math.sin(i * 1.7) * Math.sin(i * 0.55)) }));
const LEAK = 'la llave de la cocina gotea';

export const clips = {
  home: { plan: home, seconds: 6, warm: 400 },
  // The question stands on the home for three seconds, and again after each example: from the seventh to the tenth.
  question: { plan: home, seconds: 7, warm: 7100, acts: press(2.9, (tab) => tab.getByRole('button', { name: '¿Qué necesitás?' }).first()) },
  // The districts, as the camera meets them.
  mercado: { plan: tool(market, 'mercado', 'street'), seconds: 7, warm: 4200, acts: [...drags(0.1, 2.6, [206, 640], [206, 420]), ...press(3.1, button('Acercarme'))] },
  trabajo: { plan: tool(work, 'trabajo', 'cv'), seconds: 6, warm: 1500, before: async (tab, go) => { for (const name of ['Seguir', 'Seguir']) { await button(name)(tab).click(); await go(700); } await go(300); }, acts: press(1.3, button('Ver mi hoja')) },
  servicios: { plan: tool(work, 'servicios', 'quote'), seconds: 6, warm: 1500, before: async (tab, go) => { await button(/Cambiar la instalación/)(tab).click(); await go(900); }, acts: rolls(0.6, 3.6, 560) },
  hogar: { plan: tool(inside, 'hogar', 'inside', { with: 'tap' }), seconds: 6, warm: 3600, acts: [[1.0, (tab) => tab.getByRole('radio', { name: 'Desarmado', exact: true }).click()]] },
  campo: { plan: tool(work, 'campo', 'moon'), seconds: 6, warm: 5200, acts: drags(1.0, 3.6, [336, 300], [96, 304]) },
  movilidad: { plan: moto, seconds: 7, warm: 700, acts: drags(1.3, 4.6, [130, 230], [206, 234]) },
  animales: { plan: pet, seconds: 6, warm: 4200, acts: [[1.6, (tab) => tab.mouse.click(200, 300)]] },
  santuario: { plan: tool(last, 'santuario', 'candle'), seconds: 7, warm: 3500, before: async (tab, go) => { await tab.getByRole('textbox').fill('mi abuela Rosa'); await go(500); }, acts: press(1.2, button('Encender la vela')) },
  diaspora: { plan: { ...tool(atlas, 'diaspora', 'bridge'), zone: 'America/New_York' }, seconds: 6, warm: 1500 },
  barrio: { plan: tool(atlas, 'barrio', 'cuts'), seconds: STILL, warm: 3000 },
  comunidad: { plan: tool(atlas, 'comunidad', 'lights'), seconds: STILL, warm: 4200 },
  yavayago: { plan: shows(market, { kind: 'hub', district: 'yavayago' }), seconds: STILL, warm: 3000 },
  violeta: { plan: tool(last, 'violeta', 'rescue'), seconds: STILL, warm: 1500 },
  salud: { plan: tool(salud, 'salud', 'company'), seconds: STILL, warm: 2500 },
  negocios: { plan: tool(work, 'negocios', 'price'), seconds: STILL, warm: 3600 },
  aprender: { plan: tool(letters, 'aprender', 'letters'), seconds: STILL, warm: 2600 },
  // "Contestala como hablás."
  light: { plan: { ...tool(ask, 'mercado', 'ask'), senses: true }, seconds: 4, warm: 3200, acts: types(0.2, 'se fue la luz') },
  bike: { plan: { ...tool(ask, 'mercado', 'ask'), senses: true }, seconds: 11, warm: 3200, acts: [...types(0.2, 'vendo mi bici a 1500'), ...press(6.0, button(/Vender: Bici/))] },
  // From one thing to another: the needle crosses half of the compass, and then the page it points to opens with what was said.
  swing: { plan: { ...tool(ask, 'mercado', 'ask'), senses: true }, seconds: 9, warm: 3200, before: async (tab, go) => { await tab.getByLabel('¿Qué necesitás?').last().fill('se fue la luz'); await go(3000); }, acts: [[0.3, (tab) => tab.getByLabel('¿Qué necesitás?').last().fill('vendo mi bici a 1500')], ...press(1.95, button(/Vender: Bici/))] },
  english: { plan: { ...tool(ask, 'mercado', 'ask'), senses: true }, seconds: 4, warm: 3200, acts: types(0.2, 'quiero aprender inglés', 0.06) },
  // "¿Te cuesta escribir? Hablale. ¿Te cuesta leer?"
  spoken: { plan: voice, seconds: 7, warm: 2600, acts: [...press(0.3, button('Decirlo con tu voz')), ...talks(0.6, 3.2), ...LEAK.split(' ').map((_, i, all) => tell(1.0 + i * 0.34, 'heard', { text: all.slice(0, i + 1).join(' ') })), tell(3.5, 'ended', { text: LEAK, why: null })] },
  read: { plan: { ...read, papers: [paper('escuela')] }, seconds: 8, warm: 1800, acts: press(0.3, button('Elegir una foto')) },
  letters: { plan: { ...letters, entry: letters.entry.replace("tool: 'letters', ...(", "tool: 'letters', with: 'nombre', ...(") }, seconds: 6, warm: 2600, before: async (tab, go) => {
    await button('Decir mi nombre')(tab).click(); await go(300);
    await tell(0, 'heard', { text: 'rosa' })[1](tab); await tell(0, 'ended', { text: 'rosa', why: null })[1](tab); await go(3000);
    await button('Sí, así es')(tab).click(); await go(2600);
  }, acts: traces(0.5, 3.4, 'R') },
};
