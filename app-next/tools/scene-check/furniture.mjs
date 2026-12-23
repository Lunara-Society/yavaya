// "Hacé tu mueble": a bench, a table and a shelf; apart, step by step, one piece lit, and under weight.
export const size = [820, 760];
export const entry = `
import { createFurnitureScene } from './furnitureScene.ts';
import { build } from '../furniture/build.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createFurnitureScene(gl, ${size[0]}, ${size[1]});
window.build = build;
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
`;
const BENCH = { long: 120, high: 45, boards: 2, levels: 4, middle: false };
const TABLE = { long: 150, high: 75, boards: 3, levels: 4, middle: false };
const SHELF = { long: 80, high: 150, boards: 1, levels: 5, middle: false };
const at = (what) => (run) => run((s) => {
  window.scene.build(window.build(s.kind, s.measures));
  window.scene.step(s.step ?? null);
  window.scene.apart(s.apart ?? false);
  window.scene.load(s.load ?? null);
  window.scene.choose(s.choose ?? null);
  if (s.turn || s.lift) window.scene.drag(s.turn ?? 0, s.lift ?? 0);
  window.play(s.seconds ?? 3);
}, what);
export const shots = {
  '01-bench': at({ kind: 'bench', measures: BENCH }),
  '02-bench-apart': at({ kind: 'bench', measures: BENCH, apart: true }),
  '03-table': at({ kind: 'table', measures: TABLE }),
  '04-table-step': at({ kind: 'table', measures: TABLE, step: 2 }),
  '05-shelf': at({ kind: 'shelf', measures: SHELF }),
  '06-shelf-apart': at({ kind: 'shelf', measures: SHELF, apart: true }),
  '07-shelf-loaded': at({ kind: 'shelf', measures: SHELF, load: { kilos: 25, sinks: 0.003, over: false } }),
  '08-shelf-over': at({ kind: 'shelf', measures: { ...SHELF, long: 120 }, load: { kilos: 40, sinks: 0.016, over: true } }),
  '09-shelf-wall': at({ kind: 'shelf', measures: { ...SHELF, long: 120, middle: true }, load: { kilos: 40, sinks: 0.0006, over: false } }),
  '10-shelf-behind': at({ kind: 'shelf', measures: SHELF, turn: 420 }),
  '11-chosen': at({ kind: 'table', measures: TABLE, choose: [6, 7], turn: -420 }),
};
