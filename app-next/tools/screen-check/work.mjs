// The calculators and papers: works, measures, price, harvest, quote, CV, trip.
const town = { id: '0f8fad5b-d9cb-469f-a165-70867728950e', code: 'ca.ni.ms.masaya', name: 'Masaya', context: 'Masaya, Nicaragua', currency: 'NIO' };
const put = (name, value) => [`doc/yavaya-${name}.json`, JSON.stringify(value)];
export const disk = Object.fromEntries([
  put('pueblo', town),
  put('precio', { materials: '900', hours: 5, hourly: '60', other: '80', units: 24, gain: 45, rival: '65' }),
  put('siembras', [{ id: 'c', name: 'Frijol de postrera', manzanas: 2, entries: [{ id: '3', kind: 'sold', what: 'Don Chepe, mercado', amount: 31500, quintals: 21, day: '18 dic 2026' }, { id: '2', kind: 'spent', what: 'Jornales', amount: 7200, quintals: 0, day: '2 nov 2026' }, { id: '1', kind: 'spent', what: 'Semilla', amount: 5400, quintals: 0, day: '1 oct 2026' }] }]),
  put('presupuestos', [{ id: 'q', you: 'Electricidad Pérez', trade: 'Electricista', phone: '8888 7777', client: 'Doña Ana', job: 'Cambiar la instalación de dos cuartos', items: [{ what: 'Mano de obra', amount: 3000 }, { what: 'Cable y tomas', amount: 1850 }], days: 2, valid: 15, half: true, notes: '', day: '22 de diciembre de 2026' }]),
  put('hoja-de-vida', { name: 'Rosa Mendoza Solís', want: 'Cocinera o ayudante de cocina', phone: '8888 7777', town: 'Masaya', about: 'Puntual y ordenada. Aprendo rápido.', jobs: [{ what: 'Cocinera', where: 'Comedor El Buen Gusto', when: '2021 a 2024', did: 'Cocinaba para 60 personas y llevaba las cuentas del día.' }], study: 'Tercer año de secundaria. Curso de repostería.', skills: ['Cocinar', 'Cobrar y dar vuelto'], other: '', reference: 'Doña Marta, 8888 1111' }),
  put('viaje', { km: 90, perGallon: 45, gallon: '185', extra: '40', seats: [true, false, true, false], driverPays: true }),
]);
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'hogar', tool: 'works' }); }, []); return <HubHost />; }`;
export const api = { '/api/places': { point: { latitude: 11.974, longitude: -86.094 } } };
const wait = (page, ms) => page.waitForTimeout(ms);
const tool = (district, name, ms = 2600) => async (page) => { await page.evaluate(([d, t]) => globalThis.driver.show({ kind: 'tool', district: d, tool: t }), [district, name]); await wait(page, ms); };
const all = {
  works: async (page) => { await wait(page, 7500); },
  'works-list': async (page) => { await page.mouse.move(200, 600); await page.mouse.wheel(0, 640); await wait(page, 700); },
  measures: tool('campo', 'measures', 3600),
  price: tool('negocios', 'price', 3600),
  harvest: tool('campo', 'harvest', 3600),
  quote: tool('servicios', 'quote', 1200),
  'quote-one': async (page) => { await page.getByRole('button', { name: /Cambiar la instalación/ }).click(); await wait(page, 600); await page.mouse.move(200, 500); await page.mouse.wheel(0, 560); await wait(page, 500); },
  cv: tool('trabajo', 'cv', 1200),
  'cv-sheet': async (page) => { for (const name of ['Seguir', 'Seguir', 'Ver mi hoja']) { await page.getByRole('button', { name }).click(); await wait(page, 500); } await wait(page, 600); },
  trip: tool('movilidad', 'trip', 1200),
  moon: tool('campo', 'moon', 5200),
  'moon-later': async (page) => { await page.mouse.move(330, 300); await page.mouse.down(); for (const x of [300, 260, 220, 170, 120, 80]) { await page.mouse.move(x, 302); await wait(page, 60); } await page.mouse.up(); await wait(page, 2600); },
  'moon-down': async (page) => { await page.mouse.move(200, 700); await page.mouse.wheel(0, 640); await wait(page, 700); },
  'moon-next': async (page) => { await page.mouse.move(200, 500); await page.mouse.wheel(0, 1400); await wait(page, 700); },
};
const only = process.env.ONLY?.split(',');
export const shots = only ? Object.fromEntries(Object.entries(all).filter(([name]) => only.some((start) => name.startsWith(start)))) : all;
