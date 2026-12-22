// "Aprendé a leer": one's own name, a whole lesson done with a finger, and the signs in the street.
import { pictureOf, stepsOf } from '../../src/letters/lessons.ts';
export const senses = process.env.SENSES !== '0';
export const papers = [];
export const still = process.env.STILL === '1';
export const size = process.env.SIZE ? { width: Number(process.env.SIZE.split('x')[0]), height: Number(process.env.SIZE.split('x')[1]) } : undefined;
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
import { plateOf } from './src/letters/plate';
import { pointAt } from './src/letters/trace';
import { tallOf } from './src/engine/slabScene';
globalThis.driver = driver;
/* Where a hand has to go to fill what is cut, in the page's own points. */
globalThis.wayOf = (word, box) => {
  const EDGE = 0.02;
  const { road } = plateOf(word, tallOf(box.width, box.height));
  const free = 1 - EDGE * 2;
  return road.strokes.map(({ length }, stroke) => Array.from({ length: 26 }, (_, i) => { const [x, y] = pointAt(road, { stroke, at: (i / 25) * length }); return [box.x + (EDGE + x * free) * box.width, box.y + box.height - (EDGE + y * free) * box.width]; }));
};
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'aprender', tool: 'letters', ...(${JSON.stringify(process.env.WITH ?? '')} ? { with: ${JSON.stringify(process.env.WITH ?? '')} } : {}) }); }, []); return <HubHost />; }`;
const wait = (page, ms) => page.waitForTimeout(ms);
const tell = (page, name, event) => page.evaluate(([n, e]) => globalThis.SENSES.tell(n, e), [name, event]);
const button = (page, name) => page.getByRole('button', { name, exact: true }).last();
const press = async (page, name) => { await button(page, name).click(); };
/** The stone's own box on the page. */
const stoneOf = async (page) => page.locator('[aria-label^="Una piedra negra"]').last().boundingBox();
/** A finger that writes a letter; only so much of it, with `share`. */
const trace = async (page, word, share = 1) => {
  const ways = await page.evaluate(([w, box]) => globalThis.wayOf(w, box), [word, await stoneOf(page)]);
  const some = share === 1 ? ways : [ways[0].slice(0, Math.max(2, Math.round(ways[0].length * share)))];
  for (const way of some) {
    await page.mouse.move(way[0][0], way[0][1]);
    await page.mouse.down();
    for (const [x, y] of way) { await page.mouse.move(x, y); await wait(page, 12); }
    if (share === 1) await page.mouse.up();
  }
};
const heard = async (page, label, text) => { await press(page, label); await wait(page, 250); await tell(page, 'heard', { text }); await tell(page, 'ended', { text, why: null }); };
const signs = {
  wall: (page) => wait(page, 900),
  told: async (page) => { await press(page, 'SALIDA'); await wait(page, 350); },
  which: async (page) => { await press(page, '¿Cuál dice…?'); await wait(page, 900); },
};
const name = {
  home: (page) => wait(page, 2600),
  ask: async (page) => { await press(page, 'Empezar con tu nombre'); await wait(page, 2600); },
  check: async (page) => { await heard(page, 'Decir mi nombre', 'rosa'); await wait(page, 3400); },
  letter: async (page) => { await press(page, 'Sí, así es'); await wait(page, 2600); },
  pouring: async (page) => { await trace(page, 'R', 0.7); await wait(page, 60); },
  poured: async (page) => { await page.mouse.up(); await trace(page, 'R'); await wait(page, 1500); },
  whole: async (page) => {
    for (const letter of ['o', 's', 'a']) { await press(page, 'Seguir'); await wait(page, 900); await trace(page, letter); await wait(page, 700); }
    await press(page, 'Seguir'); await wait(page, 1300);
  },
  whole2: async (page) => { await trace(page, 'Rosa'); await wait(page, 1500); },
  alone: async (page) => { await press(page, 'Seguir'); await wait(page, 1200); },
  written: async (page) => {
    // Somebody's own hand: the same letters, not so steady.
    const box = await stoneOf(page);
    const ways = await page.evaluate(([w, b]) => globalThis.wayOf(w, b), ['Rosa', box]);
    for (const way of ways) {
      const shake = (n, i) => n + Math.sin(i * 0.9) * 3.2;
      await page.mouse.move(shake(way[0][0], 0), way[0][1]);
      await page.mouse.down();
      for (const [i, [x, y]] of way.entries()) { await page.mouse.move(shake(x, i) + (y - box.y - box.height / 2) * -0.18, shake(y, i + 2)); await wait(page, 8); }
      await page.mouse.up();
    }
    await wait(page, 500);
  },
  yours: async (page) => { await press(page, 'Ya está'); await wait(page, 1600); await page.evaluate(() => { globalThis.SIGNED = [...document.querySelectorAll('svg')].find((one) => one.getAttribute('width') === '1080').outerHTML; }); },
  home2: async (page) => { await page.getByRole('button', { name: 'Volver' }).last().click(); await wait(page, 2600); },
  /** What is sent to somebody. Last, because it takes the whole page. */
  sent: async (page) => { await page.evaluate(() => { document.body.innerHTML = `<div style="zoom:0.38">${globalThis.SIGNED}</div>`; }); await wait(page, 300); },
};
/** A whole lesson, each step done as it is asked: a picture when it is asked, and one when it is done. */
const spoken = (word) => word.replaceAll('-', '');
const acts = {
  vowel: (page) => wait(page, 2600),
  meet: (page) => wait(page, 5200),
  trace: async (page, { letter }) => { await trace(page, letter); await wait(page, 900); },
  family: async (page) => { await wait(page, 5200); },
  which: async (page, { ask, of }) => { await button(page, spoken(of.find((one) => one !== ask))).click(); await wait(page, 700); await button(page, spoken(ask)).click(); await wait(page, 1500); },
  build: async (page, { word }) => { for (const part of word.split('-')) { await page.getByRole('button', { name: part, exact: true, disabled: false }).first().click(); await wait(page, 700); } await wait(page, 1100); },
  read: async (page, { word }) => { if (senses) await heard(page, 'Decila en voz alta', spoken(word)); else await press(page, 'Oírlo otra vez'); await wait(page, senses ? 1500 : 3000); },
  mean: async (page, { word, of }) => { await button(page, pictureOf(word)).click(); await wait(page, 1500); },
  line: async (page, { line }) => { if (!senses) { await press(page, 'Oírlo otra vez'); await wait(page, 5000); return; } await press(page, 'Decila en voz alta'); await wait(page, 250); await tell(page, 'heard', { text: line.split(' ').slice(0, 3).join(' ') }); await wait(page, 500); },
};
const lessonShots = (id) => {
  const steps = stepsOf(id, Number(process.env.TIME ?? 0));
  const shown = new Set();
  return Object.fromEntries([...steps.flatMap((step, i) => {
    const n = String(i + 1).padStart(2, '0');
    const again = shown.has(step.kind);
    shown.add(step.kind);
    const go = i === 0 ? () => undefined : (page) => press(page, 'Seguir');
    if (again) return [[`${n}-${step.kind}`, async (page) => { await go(page); await wait(page, 700); await acts[step.kind](page, step); }]];
    return [[`${n}-${step.kind}`, async (page) => { await go(page); await wait(page, 1500); }], [`${n}-${step.kind}-done`, (page) => acts[step.kind](page, step)]];
  }), ['zz-end', async (page) => { if (senses) await tell(page, 'ended', { text: steps.at(-1).line ?? '', why: null }); await wait(page, 600); await press(page, 'Seguir'); await wait(page, 2300); }]]);
};
export const shots = ({ letreros: signs, nombre: name })[process.env.WITH] ?? (process.env.WITH ? lessonShots(process.env.WITH) : name);
