// What hands do on the app's screens in the told films (films/*.clips.mjs), and the goods that are sold on them. Everything is an example.
import { readFileSync } from 'node:fs';
import * as ask from '../../screen-check/ask.mjs';

export const FPS = 30;
const near = (name) => new URL(name, import.meta.url);
/** A picture of this folder, as a page can hold it. */
export const drawn = (file) => `data:image/jpeg;base64,${readFileSync(near(file)).toString('base64')}`;
export const paper = (name) => ({ uri: drawn(`../../reading/${name}.jpg`), ...JSON.parse(readFileSync(near(`../../reading/${name}.json`), 'utf8')) });

/** A screen of the app, open from the start. */
export const shows = (plan, screen) => ({ ...plan, entry: `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { Shop } from './src/shop/Shop';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show(${JSON.stringify(screen)}); }, []); return <><Shop /><HubHost /></>; }` });
export const tool = (plan, district, name, more = {}) => shows(plan, { kind: 'tool', district, tool: name, ...more });

/** Somebody types in a field: one letter after the other, as a thumb does. */
export const writes = (start, find, text, pace = 0.075) => [...text].map((letter, i) => [start + i * pace + (letter === ' ' ? 0.03 : 0), (tab) => find(tab).fill(text.slice(0, i + 1))]);
export const types = (start, text, pace) => writes(start, (tab) => tab.getByLabel('¿Qué necesitás?').last(), text, pace);
export const field = (name) => (tab) => tab.getByRole('textbox', { name, exact: true }).last();
/** A finger on a button: down, and up a moment later. */
export const press = (at, find) => {
  let where;
  return [[at, async (tab) => { const box = await find(tab).boundingBox(); where = [box.x + box.width / 2, box.y + box.height / 2]; await tab.mouse.move(...where); await tab.mouse.down(); }], [at + 0.13, async (tab) => { await tab.mouse.up(); }]];
};
export const button = (name) => (tab) => tab.getByRole('button', { name }).last();
export const tell = (at, name, event) => [at, (tab) => tab.evaluate(([n, e]) => globalThis.SENSES.tell(n, e), [name, event])];
export const soft = (part) => part * part * (3 - 2 * part);
/** A finger that goes from one place to another, a little with each picture. */
export const drags = (at, seconds, from, to, how = soft) => {
  const steps = Math.round(seconds * FPS);
  const point = (i) => from.map((value, axis) => value + (to[axis] - value) * how(i / steps));
  return [[at, async (tab) => { await tab.mouse.move(...from); await tab.mouse.down(); }], ...Array.from({ length: steps }, (_, i) => [at + (i + 1) / FPS, (tab) => tab.mouse.move(...point(i + 1))]), [at + (steps + 2) / FPS, (tab) => tab.mouse.up()]];
};
/** A page that goes up under a finger. */
export const rolls = (at, seconds, far) => {
  const steps = Math.round(seconds * FPS);
  const by = (i) => Math.round(far * soft((i + 1) / steps)) - Math.round(far * soft(i / steps));
  return Array.from({ length: steps }, (_, i) => [at + i / FPS, async (tab) => { if (!i) await tab.mouse.move(206, 560); await tab.mouse.wheel(0, by(i)); }]);
};
/** A finger that writes a letter in the stone. */
export const traces = (at, seconds, word) => {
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
export const STILL = 1 / FPS;
/** How loud somebody is while they talk. */
export const talks = (from, until) => Array.from({ length: Math.round((until - from) * 11) }, (_, i) => tell(from + i / 11, 'level', { level: Math.max(0, 0.42 + 0.4 * Math.sin(i * 1.7) * Math.sin(i * 0.55)) }));

export const goods = [
  ['hammock', 'Hamaca tejida, dos plazas', 'C$ 1,850', 'Rosa'], ['bike', 'Bicicleta de montaña, aro 26', 'C$ 3,200', 'Carlos'], ['bread', 'Pan dulce, recién hecho', 'C$ 12', 'Don Beto'],
  ['pot', 'Vasija de barro pintada a mano', 'C$ 650', 'Doña Julia'], ['guitar', 'Guitarra acústica', 'C$ 2,400', 'Marvin'],
].map(([id, title, detail, name], i) => ({ id, title, detail, place: 'Masaya', image: drawn(`films/goods/${id}.jpg`), featured: false, seller: { name, yayId: `YAY-${i}` } }));
export const market = { api: { '/api/mobile/v1/feed/mercadito': { ok: true, items: goods, page: 1, hasMore: false } }, disk: ask.disk, senses: true };
