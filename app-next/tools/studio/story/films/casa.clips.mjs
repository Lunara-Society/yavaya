// What happens on the app's screens in "La vida no viene con instrucciones" (casa.py). The people, papers and messages are examples.
import * as english from '../../../screen-check/english.mjs';
import * as furniture from '../../../screen-check/furniture.mjs';
import * as inside from '../../../screen-check/inside.mjs';
import * as interview from '../../../screen-check/interview.mjs';
import * as letters from '../../../screen-check/letters.mjs';
import * as moto from '../../../screen-check/moto.mjs';
import * as power from '../../../screen-check/power.mjs';
import * as read from '../../../screen-check/read.mjs';
import * as salud from '../../../screen-check/salud.mjs';
import * as sunrise from '../../../screen-check/sunrise.mjs';
import * as trick from '../../../screen-check/trick.mjs';
import { button, drags, paper, press, rolls, talks, tell, tool, traces } from '../hands.mjs';

/** The motorcycle of the house: red, and its chain is late. */
const MOTOS = 'doc/yavaya-motos.json';
const kept = JSON.parse(moto.disk[MOTOS]);
const red = { ...moto, disk: { ...moto.disk, [MOTOS]: JSON.stringify({ ...kept, bikes: kept.bikes.map((bike) => (bike.id === 'a' ? { ...bike, name: 'La Roja', paint: 'red' } : bike)) }) } };
/** The same that arrived on the other phone (drawn.mjs, "message"). */
const MESSAGE = '¡Felicidades! Su número fue seleccionado como ganador. Mande hoy el código que le llegó para recibir su premio.';
const PHRASE = 'how can i help you';
const ANSWER = 'trabajé dos años en la pulpería de mi tía atendiendo y cobrando y al final yo llevaba las cuentas';
const radio = (name) => (tab) => tab.getByRole('radio', { name, exact: true });
const have = (name) => (tab) => tab.getByRole('switch', { name, exact: true });
/** What somebody says, as the phone hears it: a word more each time. */
const hears = (at, text, pace) => text.split(' ').map((_, i, all) => tell(at + i * pace, 'heard', { text: all.slice(0, i + 1).join(' ') }));
/** The quiet day of whoever lives alone: nobody of theirs needs anything. */
const calm = Object.fromEntries(Object.entries(sunrise.api).map(([way, answer]) => [way, way.endsWith('/sunrise') ? { ...answer, theirs: answer.theirs.filter((one) => one.state === 'up' && !one.callAt) } : answer]));
/** Somebody asks for company, and somebody says yes. */
const company = { ...salud, entry: salud.entry.replace("driver.go('/salud')", "driver.go('/salud/compania')") };

export const clips = {
  // The tap, whole, and then piece by piece; and one step of its guide after another.
  open: { plan: tool(inside, 'hogar', 'inside', { with: 'tap' }), seconds: 5, warm: 3600, acts: press(1.0, radio('Desarmado')) },
  mend: { plan: tool(inside, 'hogar', 'inside', { with: 'washer.3' }), seconds: 6, warm: 3600, acts: [...press(1.6, button('Siguiente')), ...press(3.6, button('Siguiente'))] },
  // A table: how long, what to buy, how to cut it; and later how much it holds.
  table: { plan: tool(furniture, 'hogar', 'furniture', { with: 'table.120' }), seconds: 7, warm: 3000, before: async (tab, go) => { await button('Cómo se corta')(tab).click(); await go(600); await tab.mouse.move(206, 560); await tab.mouse.wheel(0, -4000); await go(600); }, acts: [...rolls(1.1, 1.3, 560), ...rolls(3.4, 1.5, 700)] },
  holds: { plan: tool(furniture, 'hogar', 'furniture', { with: 'shelf.120x150' }), seconds: 5, warm: 3000, acts: rolls(0.8, 1.2, 560) },
  power: { plan: tool(power, 'hogar', 'power'), seconds: 7, warm: 2400, before: async (tab, go) => { await tab.getByText('Nicaragua', { exact: true }).click(); await go(900); await tab.mouse.move(206, 560); await tab.mouse.wheel(0, -4000); await go(500); }, acts: [...press(0.6, have('Aire acondicionado')), ...press(1.6, have('Ducha eléctrica')), ...rolls(2.8, 1.8, 620)] },
  moto: { plan: red, seconds: 8, warm: 3400, acts: rolls(2.6, 1.6, 430) },
  trick: { plan: trick, seconds: 6, warm: 1800, acts: [[0.8, (tab) => tab.getByRole('textbox').last().fill(MESSAGE)], ...rolls(3.4, 1.4, 420)] },
  paper: { plan: { ...read, papers: [paper('escuela')], view: paper('escuela').uri }, seconds: 6, warm: 1800, acts: press(0.5, button('Elegir una foto')) },
  foreign: { plan: { ...read, papers: [paper('carta')], view: paper('carta').uri }, seconds: 7, warm: 1800, before: async (tab, go) => { await button('Elegir una foto')(tab).click(); await go(2600); }, acts: press(0.8, button('Pasarlo al español')) },
  interview: { plan: interview, seconds: 9, warm: 2200, before: async (tab, go) => { await button('Empezar la entrevista')(tab).click(); await go(1500); }, acts: [
    ...press(1.6, button('Contestar en voz alta')), ...talks(1.9, 2.6), ...hears(2.0, ANSWER, 0.14), ...press(4.7, button('Ya terminé')), tell(4.9, 'ended', { text: ANSWER, why: null }), ...rolls(6.0, 1.4, 420),
  ] },
  english: { plan: english, seconds: 6, warm: 2200, acts: [...press(0.7, button('Decila vos')), ...talks(1.0, 1.9), ...hears(1.2, PHRASE, 0.3), tell(3.0, 'ended', { text: PHRASE, why: null })] },
  name: { plan: { ...letters, entry: letters.entry.replace("tool: 'letters', ...(", "tool: 'letters', with: 'nombre', ...(") }, seconds: 7, warm: 2600, before: async (tab, go) => {
    await button('Decir mi nombre')(tab).click(); await go(300);
    await tell(0, 'heard', { text: 'rosa' })[1](tab); await tell(0, 'ended', { text: 'rosa', why: null })[1](tab); await go(3000);
    await button('Sí, así es')(tab).click(); await go(2600);
  }, acts: traces(0.5, 3.6, 'R') },
  sunrise: { plan: { ...sunrise, api: calm }, seconds: 6, warm: 5200, acts: drags(0.7, 1.7, [206, 560], [206, 143]) },
  company: { plan: company, seconds: 6, warm: 2600, acts: rolls(2.0, 1.6, 380) },
};
