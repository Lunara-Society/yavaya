// The health room and its tools, with a made-up server.
const since = '2026-03-02T12:00:00Z';
const lucia = { id: 'l', name: 'Lucía Morales', yayId: 'YAY-3005-2811', since, phoneVerified: true, gender: 'woman', kinds: ['appointment'], skills: ['listening', 'nights'], pay: 'free', priceText: null, about: 'Vivo a dos cuadras del hospital. Cuidé a mi abuela muchos años.', town: 'Managua', times: 4, thanks: 3 };
const soon = new Date(Date.now() + 86_400_000);
// Half past seven in Managua.
soon.setUTCHours(13, 30, 0, 0);
const base = { id: '1', forWhom: 'me', needs: ['company'], town: 'Managua', startsAt: soon.toISOString(), hours: 3, canPay: false, hereAt: null, endedAt: null, update: null, thanked: false, companion: null, offers: [], code: null, follow: null, person: null };
const state = { ok: true, available: true, waiting: 2, me: null, open: [], mine: [{ ...base, role: 'asked', kind: 'appointment', status: 'matched', code: '4827', follow: 'https://yavaya.lat/salud/compania/x', companion: { ...lucia, phone: '50588887777' } }] };
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.go('/salud'); }, []); return <HubHost />; }`;
export const api = {
  '/api/mobile/v1/company': state,
  '/api/mobile/v1/boards/salud': { ok: true, corners: [], items: [{ id: 'a', title: 'Silla de ruedas en préstamo', price: null, town: 'Masaya', subdistrictLabel: 'Equipo médico', photos: [] }, { id: 'b', title: 'Enfermera a domicilio, turnos de noche', price: 'C$ 900', town: 'Managua', subdistrictLabel: 'Cuidado en casa', photos: [] }], hasMore: false, page: 1 },
};
const wait = (page, ms) => page.waitForTimeout(ms);
const tool = (name, extra = {}) => (page) => page.evaluate(([name, extra]) => globalThis.driver.show({ kind: 'tool', district: 'salud', tool: name, ...extra }), [name, extra]);
const down = (page, by) => page.mouse.wheel(0, by);
globalThis.process.env.ONLY ??= '';
const all = {
  hub: async (page) => { await wait(page, 4200); },
  'hub-tools': async (page) => { await page.mouse.move(200, 700); await down(page, 620); await wait(page, 900); },
  company: async (page) => { await page.evaluate(() => globalThis.driver.go('/salud/compania')); await wait(page, 1800); },
  sheet: async (page) => { await tool('sheet')(page); await wait(page, 4200); await page.mouse.click(206, 215); await wait(page, 1500); },
  emergency: async (page) => { await tool('emergency')(page); await wait(page, 1500); },
  speak: async (page) => { await tool('speak')(page); await wait(page, 1500); },
  'speak-large': async (page) => { await page.getByRole('button', { name: 'No puedo hablar, pero sí le escucho.' }).click(); await wait(page, 700); },
  care: async (page) => { await tool('emergency')(page); await wait(page, 300); await tool('care')(page); await wait(page, 1200); },
  'care-new': async (page) => { await page.getByRole('button', { name: 'Agregar una medicina' }).click(); await wait(page, 400); await page.getByLabel('¿Qué medicina es?').fill('Losartán'); await page.getByLabel('¿Cuánto tomás cada vez?').fill('1 pastilla de 50 mg'); await page.getByRole('button', { name: 'Agregar esta hora' }).click(); await wait(page, 400); },
  'care-today': async (page) => { await page.getByRole('button', { name: 'Guardar y recordarme' }).click(); await wait(page, 1300); },
  calm: async (page) => { await tool('calm')(page); await wait(page, 2500); },
  'calm-breath': async (page) => { await page.getByRole('button', { name: 'Empezar' }).click(); await wait(page, 3600); },
};
export const shots = process.env.ONLY ? Object.fromEntries(Object.entries(all).filter(([name]) => name.startsWith(process.env.ONLY))) : all;
