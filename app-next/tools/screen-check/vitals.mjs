// "Presión y azúcar": at rest, hearing a reading, asked back, what it means; typed; step by step; the past, the people, the week and the sheet.
// WITH= opens it with a reading. EMPTY=1 has nothing yet, DEAF=1 is a phone that cannot hear, FLAT=1 one that cannot draw in 3D.
const [wide, high] = (process.env.SIZE ?? '412x892').split('x').map(Number);
export const size = { width: wide, height: high };
export const signedIn = true;
export const still = process.env.STILL === '1';
export const senses = !process.env.DEAF;
export const speaks = process.env.PART === 'talk';
export const flat = process.env.FLAT === '1';
const DAY = 86_400_000;
// The page is drawn with Managua's clock, six hours behind this one's.
const MANAGUA = 6;
const at = (daysAgo, hour, minute = 0) => { const date = new Date(Date.now() - daysAgo * DAY - MANAGUA * 3_600_000); date.setUTCHours(hour + MANAGUA, minute, 0, 0); return date.getTime(); };
let count = 0;
const one = (kind, when, upper, more = {}) => ({ id: `r${(count += 1)}`, person: 'yo', kind, at: when, upper, ...more });
const pressures = [[0, 7, 134, 85], [1, 20, 129, 82], [1, 7, 138, 88], [2, 21, 131, 84], [2, 7, 142, 91], [3, 20, 136, 86], [3, 6, 145, 92], [4, 20, 133, 85], [5, 7, 139, 88], [6, 21, 128, 80], [9, 7, 148, 94], [12, 7, 150, 95], [16, 8, 146, 92], [21, 7, 152, 96], [40, 8, 158, 98]];
const readings = process.env.EMPTY ? [] : [
  ...pressures.map(([day, hour, upper, lower]) => one('pressure', at(day, hour, 10), upper, { lower, of: 2, pulse: 72 })),
  ...[[0, 6, 118, 'before'], [1, 9, 171, 'after'], [1, 6, 112, 'before'], [2, 14, 196, 'after'], [3, 6, 124, 'before'], [4, 21, 152, 'other'], [5, 6, 109, 'before']].map(([day, hour, upper, when]) => one('sugar', at(day, hour, 30), upper, { when })),
  { ...one('heat', at(0, 5), 38.4, { place: 'armpit' }), person: 'lucia' }, { ...one('heat', at(1, 22), 39.1, { place: 'armpit' }), person: 'lucia' },
].sort((a, b) => b.at - a.at);
const people = process.env.EMPTY ? [{ id: 'yo', name: '', who: 'adult', has: [] }] : [{ id: 'yo', name: 'Rosa', who: 'adult', has: ['diabetes'], known: true }, { id: 'don', name: 'Don Julio', who: 'adult', has: [], known: true }, { id: 'lucia', name: 'Lucía', who: 'child', has: [], known: true }];
const dayKey = (daysAgo) => { const date = new Date(Date.now() - daysAgo * DAY); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
import { writeLocal } from './src/local/store';
globalThis.driver = driver;
writeLocal('medidas', ${JSON.stringify({ people, readings })});
writeLocal('medidas-quien', ${JSON.stringify(process.env.WHO ?? 'yo')});
${process.env.EMPTY ? '' : `writeLocal('medidas-semana', ${JSON.stringify({ person: 'yo', from: dayKey(4) })});`}
writeLocal('cuidado', { medicines: [{ id: 'm', name: 'Losartán', dose: '50 mg', times: ['08:00', '20:00'] }, { id: 'n', name: 'Metformina', dose: '850 mg', times: ['07:00'] }], visits: [], taken: {} });
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'salud', tool: 'vitals', with: ${JSON.stringify(process.env.WITH ?? '')} || undefined }); }, []); return <HubHost />; }`;
export const api = {};
const wait = (page, ms) => page.waitForTimeout(ms);
const press = (page, name, nth = 0) => page.getByRole('button', { name }).nth(nth).click();
const choose = (page, name) => page.getByRole('radio', { name }).first().click();
const tell = (page, name, event) => page.evaluate(([what, told]) => globalThis.SENSES.tell(what, told), [name, event]);
const down = async (page, by) => { await page.mouse.move(wide / 2, high * 0.62); await page.mouse.wheel(0, by); await wait(page, 700); };
const SWING = 5200;
const speak = async (page, text) => { await press(page, 'Decir el número'); await wait(page, 300); await tell(page, 'level', { level: 0.6 }); await tell(page, 'heard', { text }); };
const hear = async (page, text) => { await speak(page, text); await tell(page, 'ended', { text, why: null }); };
const keep = async (page) => { await press(page, 'Sí, guardar'); await wait(page, SWING); };
const leave = async (page) => { await page.getByRole('button', { name: 'Volver' }).last().click(); await wait(page, 900); };
const first = { rest: (page) => wait(page, SWING), 'rest-down': (page) => down(page, 900) };
const all = {
  ...first,
  hearing: async (page) => { await down(page, -4000); await press(page, 'Decir el número'); await wait(page, 500); await tell(page, 'level', { level: 0.6 }); await tell(page, 'heard', { text: 'ciento veintiocho' }); await wait(page, 3200); },
  asked: async (page) => { await tell(page, 'ended', { text: 'ciento veintiocho sobre ochenta y dos', why: null }); await wait(page, SWING); },
  told: keep,
  half: async (page) => { await press(page, 'Listo'); await wait(page, 600); await hear(page, 'ciento noventa'); await wait(page, 2600); },
  danger: async (page) => { await press(page, 'Decir el número'); await wait(page, 400); await tell(page, 'ended', { text: 'ciento doce', why: null }); await wait(page, 2500); await keep(page); },
  'danger-down': (page) => down(page, 900),
  minute: async (page) => { await press(page, /Medir otra vez en 1 minuto/); await wait(page, 9000); },
  still: async (page) => { await press(page, 'Medir ya'); await wait(page, 1500); await hear(page, '186 sobre 110'); await wait(page, 1500); await keep(page); },
};
const more = {
  sugar: async (page) => { await wait(page, 1500); await choose(page, 'Azúcar'); await wait(page, SWING); },
  'sugar-asked': async (page) => { await hear(page, 'sesenta y dos'); await wait(page, SWING); },
  'sugar-low': keep,
  'sugar-wait': async (page) => { await press(page, /Ya comió algo dulce/); await wait(page, 4000); },
  pad: async (page) => { await press(page, 'Dejarlo'); await wait(page, 500); await choose(page, 'Presión'); await wait(page, 300); await press(page, 'Escribirlo'); await wait(page, 300); for (const digit of ['1', '4', '6', '9', '4']) { await page.getByRole('button', { name: digit, exact: true }).click(); await wait(page, 120); } await wait(page, SWING); },
  typed: async (page) => { await page.getByRole('button', { name: 'Listo', exact: true }).click(); await wait(page, SWING); },
  steps: async (page) => { await press(page, 'Listo'); await wait(page, 500); await press(page, 'Medirla paso a paso'); await wait(page, 1500); },
  resting: async (page) => { for (let i = 0; i < 3; i += 1) { await press(page, 'Ya está'); await wait(page, 500); } await wait(page, 5000); },
  ready: async (page) => { await press(page, 'Ya descansé'); await wait(page, 1500); },
  between: async (page) => { await hear(page, '138 sobre 86'); await wait(page, 1200); await press(page, 'Sí, guardar'); await wait(page, 5000); },
  average: async (page) => { await press(page, 'Medir ya'); await wait(page, 600); await hear(page, '132 sobre 84'); await wait(page, 1200); await keep(page); },
};
const pages = {
  past: async (page) => { await wait(page, 2500); await press(page, 'Cómo va'); await wait(page, 1600); },
  'past-touch': async (page) => { const box = await page.evaluate(() => { const [chart] = [...document.querySelectorAll('svg')].filter((one) => one.getBoundingClientRect().width > 200 && one.getBoundingClientRect().height > 150).slice(-1); const { x, y, width, height } = chart.getBoundingClientRect(); return { x, y, width, height }; }); await page.mouse.click(box.x + box.width * 0.35, box.y + box.height * 0.5); await wait(page, 600); },
  'past-down': (page) => down(page, 700),
  'past-month': async (page) => { await down(page, -4000); await choose(page, '30 días'); await wait(page, 900); },
  'past-sugar': async (page) => { await choose(page, 'Azúcar'); await choose(page, '7 días'); await wait(page, 900); },
  paper: async (page) => { await page.getByRole('button', { name: 'Hoja de medidas' }).last().click(); await wait(page, 1300); },
  'paper-down': (page) => down(page, 900),
  people: async (page) => { await leave(page); await press(page, /^De quién es/); await wait(page, 1200); },
  person: async (page) => { await press(page, 'Cambiar: Don Julio'); await wait(page, 900); },
  child: async (page) => { await leave(page); await press(page, /^Lucía/); await wait(page, 1200); await choose(page, 'Fiebre'); await wait(page, SWING); },
  fever: async (page) => { await hear(page, 'treinta y nueve y medio en la axila'); await wait(page, 1500); await keep(page); },
  'fever-down': (page) => down(page, 900),
};
// The first reading of all, by somebody who is expecting: whose it is changes everything.
const nobody = {
  empty: (page) => wait(page, SWING),
  whose: async (page) => { await hear(page, 'ciento cuarenta y seis sobre noventa y dos'); await wait(page, SWING); },
  expecting: async (page) => { await choose(page, /^Embarazada/); await wait(page, 700); await keep(page); },
};
// Said out loud to the end: the phone asks, and "no" and "sí" are answers. Its own voice has to end before it listens.
const answers = async (page, text) => { await tell(page, 'heard', { text }); await tell(page, 'ended', { text, why: null }); };
const talk = {
  heard: async (page) => { await wait(page, 1500); await hear(page, 'ciento veintiocho sobre ochenta y dos'); await wait(page, 6500); },
  no: async (page) => { await answers(page, 'no'); await wait(page, 4000); },
  again: async (page) => { await tell(page, 'level', { level: 0.6 }); await answers(page, 'ciento cuarenta y ocho sobre noventa y dos'); await wait(page, 6500); },
  yes: async (page) => { await answers(page, 'sí, está bien'); await wait(page, SWING); },
  silence: async (page) => { await press(page, 'Listo'); await wait(page, 600); await press(page, 'Decir el número'); await wait(page, 12500); },
};
const beyond = {
  keys: async (page) => { await wait(page, 1500); await choose(page, 'Azúcar'); await wait(page, 600); await press(page, 'Escribirlo'); await wait(page, SWING); },
  hi: async (page) => { await press(page, 'Dice «HI»'); await wait(page, SWING); },
};
const week = {
  week: async (page) => { await wait(page, 2500); await press(page, /^Una semana para el doctor/); await wait(page, 1200); },
  'week-new': async (page) => { await press(page, 'Dejar la semana'); await wait(page, 300); await press(page, 'Sí'); await wait(page, 900); },
};
const PLANS = { all, more, pages, week, first, nobody, beyond, talk };
const plan = PLANS[process.env.PART ?? 'all'];
export const shots = process.env.ONLY ? Object.fromEntries(Object.entries(plan).filter(([name]) => process.env.ONLY.split(',').includes(name))) : plan;
