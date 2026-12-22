// "Practicá la entrevista": the start, a question, an answer in two breaths, what was seen in it, and the end.
export const senses = true;
export const spanish = true;
export const still = process.env.STILL === '1';
export const size = process.env.SIZE ? { width: Number(process.env.SIZE.split('x')[0]), height: Number(process.env.SIZE.split('x')[1]) } : undefined;
export const entry = `
import { useEffect } from 'react';
import { HubHost } from './src/hub/HubHost';
import { driver } from './src/roxi/driver';
globalThis.driver = driver;
export default function Root() { useEffect(() => { driver.show({ kind: 'tool', district: 'trabajo', tool: 'interview' }); }, []); return <HubHost />; }`;
const wait = (page, ms) => page.waitForTimeout(ms);
const tell = (page, name, event) => page.evaluate(([n, e]) => globalThis.SENSES.tell(n, e), [name, event]);
const press = (name) => (page) => page.getByRole('button', { name, exact: true }).last().click();
const breath = async (page, parts, level = 0.7) => {
  await tell(page, 'level', { level });
  for (const text of parts) { await tell(page, 'heard', { text }); await wait(page, 260); }
};
const down = (page, by) => page.mouse.move(200, 480).then(() => page.mouse.wheel(0, by)).then(() => wait(page, 700));
export const shots = {
  start: (page) => wait(page, 2200),
  before: async (page) => { await press('Antes de ir')(page); await press('Lo que no te pueden pedir')(page); await page.getByText('Honduras', { exact: true }).click(); await wait(page, 700); await down(page, 420); },
  rights: (page) => down(page, 900),
  question: async (page) => { await press('Empezar la entrevista')(page); await wait(page, 1500); },
  help: async (page) => { await press('Ayudame a contestar')(page); await wait(page, 800); await down(page, 300); },
  talking: async (page) => { await press('Contestar en voz alta')(page); await wait(page, 200); await breath(page, ['me llamo', 'me llamo ana y o sea trabajé', 'me llamo ana y o sea trabajé dos años en la pulpería de mi tía']); await wait(page, 500); },
  answered: async (page) => {
    await tell(page, 'ended', { text: 'me llamo ana y o sea trabajé dos años en la pulpería de mi tía', why: null });
    await wait(page, 300);
    await breath(page, ['o sea', 'o sea atendiendo y cobrando', 'o sea atendiendo y cobrando pues al final yo llevaba las cuentas y me felicitaron'], 0.5);
    await press('Ya terminé')(page);
    await tell(page, 'ended', { text: 'o sea atendiendo y cobrando pues al final yo llevaba las cuentas y me felicitaron', why: null });
    await wait(page, 1500);
  },
  ticks: async (page) => { await down(page, 420); await page.getByRole('checkbox').nth(0).click(); await page.getByRole('checkbox').nth(1).click(); await wait(page, 400); },
  end: async (page) => { for (let i = 0; i < 5; i += 1) { await press('La que sigue')(page); await wait(page, 250); } await press('Terminar')(page); await wait(page, 1400); },
};
