// The machines of the house: whole, cut open, taken apart, close to each part, and with what can go wrong with them.
// WHAT=toilet|tap|gas chooses one; without it, the toilet.
export const size = [880, 760];
const what = process.env.WHAT ?? 'toilet';
const file = { toilet: 'insideToilet', tap: 'insideTap', gas: 'insideGas' }[what];
export const entry = `
import { createInsideScene } from './insideScene.ts';
import { ${what} } from './${file}.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createInsideScene(${what})(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
`;
const at = (step) => (run) => run((s) => {
  if (s.pose) window.scene.pose(s.pose);
  if (s.choose !== undefined) window.scene.choose(s.choose);
  if (s.glow) window.scene.glow(s.glow);
  if (s.turn || s.lift) window.scene.drag(s.turn ?? 0, s.lift ?? 0);
  if (s.run) window.scene.run(s.run);
  window.play(s.seconds ?? 2.4);
}, step);
const close = (part, more = {}) => at({ choose: part, glow: {}, seconds: 2.6, ...more });
const PLANS = {
  toilet: {
    '01-whole': at({ seconds: 1 }),
    '02-cutting': at({ pose: { open: 1 }, seconds: 0.3 }),
    '03-open': at({ pose: { open: 1 } }),
    '04-flush': at({ run: 0.5, seconds: 0.8 }),
    '05-empties': at({ seconds: 0.9 }),
    '06-fills': at({ seconds: 3 }),
    '07-side': at({ turn: -60, lift: 60 }),
    '08-back': at({ turn: 220, lift: -30 }),
    '09-apart': at({ pose: { open: 1, apart: 1 }, seconds: 3 }),
    '10-together': at({ pose: { open: 1 }, seconds: 3 }),
    '11-flapper': close('flapper', { glow: { flapper: 'wrong' }, pose: { open: 1, leaks: 1, lid: 1 } }),
    '12-gone': close('flapper', { glow: { flapper: 'wrong' }, pose: { open: 1, gone: 1, lid: 1, supply: 0 } }),
    '13-seat': close('seat', { pose: { open: 1, gone: 1, lid: 1, supply: 0 } }),
    '14-shut': close('shut', { pose: { open: 1, supply: 0, lid: 1 } }),
    '15-over': close('tube', { glow: { float: 'wrong' }, pose: { open: 1, high: 1, lid: 1 }, seconds: 6 }),
    '16-float': close('float', { pose: { open: 1, lid: 1 }, seconds: 3 }),
    '17-dye': close('chain', { pose: { open: 1, lid: 1, dye: 1 }, seconds: 1.1 }),
    '18-dyed': at({ choose: null, pose: { open: 1, lid: 1, dye: 1, bowl: 1 }, lift: 60, seconds: 4 }),
    '19-held': close('chain', { glow: { chain: 'wrong' }, pose: { open: 1, lid: 1, held: 1 }, seconds: 3 }),
    '20-handle': close('handle', { pose: { open: 1, lid: 1, press: 1 } }),
    '21-bowl': close('bowl', { pose: { open: 1, lid: 1, dye: 1, bowl: 1 }, seconds: 4 }),
    '22-swirls': close('bowl', { pose: { open: 1 }, run: 0.6, seconds: 1.2 }),
  },
  tap: {
    '01-whole': at({ seconds: 1 }),
    '02-cutting': at({ pose: { open: 1 }, seconds: 0.35 }),
    '03-open': at({ pose: { open: 1 } }),
    '04-runs': at({ run: 3, seconds: 2 }),
    '05-side': at({ turn: -70, lift: 60, seconds: 2.5 }),
    '06-apart': at({ pose: { open: 1, apart: 1 }, seconds: 3 }),
    '07-drips': close('washer', { glow: { washer: 'wrong' }, pose: { open: 1, worn: 1 }, seconds: 3.05 }),
    '08-drop': close('spout', { pose: { open: 1, worn: 1 }, seconds: 2.7 }),
    '09-falls': at({ choose: null, pose: { open: 1, worn: 1 }, seconds: 3.36 }),
    '10-shut': close('shut', { pose: { open: 1, supply: 0 } }),
    '11-cap': close('grip', { pose: { open: 1, supply: 0, cap: 1 } }),
    '12-grip': close('nut', { pose: { open: 1, supply: 0, cap: 1, grip: 1 } }),
    '13-nut': close('nut', { pose: { open: 1, supply: 0, cap: 1, grip: 1, nut: 1 } }),
    '14-stem': close('stem', { pose: { open: 1, supply: 0, cap: 1, grip: 1, nut: 1, stem: 1 } }),
    '15-washer': close('washer', { glow: { washer: 'wrong' }, pose: { open: 1, supply: 0, cap: 1, grip: 1, nut: 1, stem: 1, washer: 1 } }),
    '16-seat': close('seat', { pose: { open: 1, supply: 0, cap: 1, grip: 1, nut: 1, stem: 1 } }),
  },
  gas: {
    '01-whole': at({ seconds: 1 }),
    '02-cutting': at({ pose: { open: 1 }, seconds: 0.45 }),
    '03-open': at({ pose: { open: 1 } }),
    '04-side': at({ turn: -80, lift: 90, seconds: 2.5 }),
    '05-back': at({ turn: 200, seconds: 2.5 }),
    '06-apart': at({ pose: { open: 1, apart: 1 }, seconds: 3 }),
    '07-low': at({ pose: { open: 1, fill: 0.12 }, seconds: 3 }),
    '08-regulator': close('regulator', { pose: { open: 1 } }),
    '09-lever': close('lever', { pose: { open: 1, flows: 0 } }),
    '10-soap': close('regulator', { pose: { open: 1, soap: 1 }, seconds: 3 }),
    '11-leak': close('seal', { glow: { seal: 'wrong' }, pose: { open: 1, soap: 1, leak: 1 }, seconds: 3 }),
    '12-off': close('seal', { pose: { open: 1, off: 1, flows: 0 } }),
    '13-band': close('valve', { pose: { open: 1, off: 1, flows: 0, band: 1, fill: 1 } }),
    '14-tare': close('tare', { pose: { open: 1 } }),
    '15-clamp': close('clamp', { pose: { open: 1 } }),
    '16-hose': close('hose', { pose: { open: 1 } }),
  },
};
export const shots = PLANS[what];
