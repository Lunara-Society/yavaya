// "Buenos días": the window before and after, who sees it, the street of loved ones and what to do about each. WITH= opens it at a page or a code.
const now = Date.now();
const HOUR = 3_600_000;
const ago = (hours) => new Date(now - hours * HOUR).toISOString();
const here = 'America/Managua';
const sun = { state: 'waiting', byMinute: 540, timeZone: here, lastAt: ago(25), callAt: null, restUntil: null, spoke: null };
const mine = { ...sun, people: [{ id: 'p1', name: 'Ana Lucía', hugAt: ago(3) }, { id: 'p2', name: 'Luis', hugAt: null }] };
const loved = (id, name, over) => ({ ...sun, id, name, byEmail: false, hugAt: null, ...over });
const theirs = [
  loved('a', 'Rosa Amelia', { state: 'up', lastAt: ago(2) }),
  loved('b', 'Don Chepe', { state: 'late', byEmail: true }),
  loved('c', 'Tía Elena', { state: 'resting', restUntil: '2027-01-04', timeZone: 'Europe/Madrid' }),
  loved('d', 'Marcos', { state: 'up', lastAt: ago(1), callAt: ago(1) }),
];
// GUEST=1 is somebody without an account, ALONE=1 somebody whom nobody sees yet, CALM=1 a day when none of the others needs anything.
const guest = process.env.GUEST === '1';
export const signedIn = !guest;
export const still = process.env.STILL === '1';
const [wide, high] = (process.env.SIZE ?? '412x892').split('x').map(Number);
export const size = { width: wide, height: high };
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
import { writeLocal } from './src/local/store';
globalThis.driver = driver;
writeLocal('sol', { name: 'Rosa', aloud: true, lastAt: null, wakeMinute: 420, friend: { name: '', phone: '' }, phones: { b: { own: '+505 8888 7777', near: '+505 7777 8888', nearName: 'Marta' } }, hugSeen: null, planned: '' });
writeLocal('cuidado', { medicines: [{ id: 'm', name: 'Losartán', dose: '50 mg', times: ['08:00', '20:00'] }], visits: [{ id: 'v', what: 'Cardiología', place: 'el hospital', at: new Date(new Date().setHours(23, 30, 0, 0)).toISOString() }], taken: {} });
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'salud', tool: 'sunrise', with: ${JSON.stringify(process.env.WITH ?? '')} || undefined }); }, []); return <HubHost />; }`;
const state = { ok: true, mine: process.env.ALONE ? null : mine, theirs: process.env.ALONE ? [] : process.env.CALM ? theirs.filter((one) => one.state === 'up' && !one.callAt) : theirs, mail: true };
export const api = {
  '/api/mobile/v1/sunrise': state,
  '/api/mobile/v1/sunrise/a': { ok: true },
  '/api/mobile/v1/sunrise/invites': { ok: true, code: 'K7MT4QXB', url: 'https://yavaya.lat/salud/buenos-dias/K7MT4QXB', expiresAt: ago(-160) },
  '/api/mobile/v1/sunrise/invites/K7MT4QXB': { ok: true, invite: { whose: process.env.WHOSE ?? 'mine', name: 'Doña Rosa', own: false } },
};
const wait = (page, ms) => page.waitForTimeout(ms);
const down = (page, by) => page.mouse.wheel(0, by);
const press = (page, name) => page.getByRole('button', { name }).first().click();
const lift = async (page, from, to, hold = false) => {
  await page.mouse.move(206, from);
  await page.mouse.down();
  const steps = 14;
  for (let i = 1; i <= steps; i += 1) { await page.mouse.move(206, from + ((to - from) * i) / steps); await wait(page, 60); }
  if (!hold) await page.mouse.up();
};
const morning = {
  before: async (page) => { await wait(page, 5200); },
  lifting: async (page) => { await lift(page, high * 0.6, high * 0.42, true); await wait(page, 2600); },
  after: async (page) => { await page.mouse.move(206, high * 0.16); await wait(page, 300); await page.mouse.up(); await wait(page, 6500); },
  day: async (page) => { await page.mouse.move(206, high * 0.8); await down(page, 700); await wait(page, 900); },
};
const pages = {
  people: async (page) => { await wait(page, 1500); },
  'people-down': async (page) => { await page.mouse.move(206, 600); await down(page, 700); await wait(page, 700); },
  'people-end': async (page) => { await down(page, 1400); await wait(page, 700); },
  invite: async (page) => { await down(page, -4000); await wait(page, 300); await press(page, 'Invitar a alguien'); await wait(page, 1200); },
};
const street = {
  street: async (page) => { await wait(page, 4200); },
  'street-down': async (page) => { await page.mouse.move(206, 700); await down(page, 520); await wait(page, 700); },
  late: async (page) => { await down(page, -2000); await wait(page, 300); await press(page, /^Don Chepe/); await wait(page, 900); },
  'late-end': async (page) => { await page.mouse.move(206, 600); await down(page, 900); await wait(page, 700); },
  up: async (page) => { await page.getByRole('button', { name: 'Volver' }).last().click(); await wait(page, 700); await press(page, /^Rosa Amelia/); await wait(page, 1500); },
  hug: async (page) => { await press(page, /abrazo/); await wait(page, 5200); },
  hugged: async (page) => { await wait(page, 9000); },
};
const join = { join: async (page) => { await wait(page, 1500); } };
const PLANS = { gente: pages, 'los-mios': street, codigo: join, K7MT4QXB: join };
const signedOut = { ...morning, theirs: async (page) => { await page.evaluate(() => globalThis.driver.show({ kind: 'tool', district: 'salud', tool: 'sunrise', with: 'los-mios' })); await wait(page, 3500); }, people: async (page) => { await page.evaluate(() => globalThis.driver.show({ kind: 'tool', district: 'salud', tool: 'sunrise', with: 'gente' })); await wait(page, 1200); } };
const all = (guest && !process.env.WITH ? signedOut : PLANS[process.env.WITH ?? '']) ?? (process.env.CALM || process.env.ALONE || guest ? morning : street);
export const shots = process.env.ONLY ? Object.fromEntries(Object.entries(all).filter(([name]) => process.env.ONLY.split(',').includes(name))) : all;
