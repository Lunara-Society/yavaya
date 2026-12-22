// The stone a letter is cut into, and the gold that follows the finger: a letter, half of it, all of it, a word under what
// it means, and somebody's own hand on a stone where nothing is cut.
export const size = [820, 700];
export const entry = `
import { createSlabScene, tallOf } from './slabScene.ts';
import { advance, hand } from './kit.ts';
import { plateOf } from '../letters/plate.ts';
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.hand = hand;
window.scene = createSlabScene(gl, ${size[0]}, ${size[1]});
window.cut = (word, picture) => { window.plate = plateOf(word, tallOf(${size[0]}, ${size[1]}), picture); window.scene.cut(window.plate); };
window.play = (seconds) => advance(window.scene, seconds);
`;
const at = (step) => (run) => run((s) => {
  if (s.cut) window.cut(...s.cut);
  if (s.tilt) { window.hand.x = s.tilt[0]; window.hand.y = s.tilt[1]; }
  if (s.guide !== undefined) window.scene.guide(s.guide);
  if (s.pour) window.scene.pour({ stroke: s.pour[0], at: s.pour[1] }, s.in);
  if (s.end !== undefined) window.scene.pour(window.plate.ends[s.end], s.in);
  if (s.touch !== undefined) window.scene.touch(s.touch);
  if (s.shine) window.scene.shine();
  if (s.ink) window.scene.ink(s.ink, 0.017);
  window.play(s.seconds ?? 1);
}, step);
/** A hand that writes: loops that go on to the right. */
const loops = (x, n) => Array.from({ length: n }, (_, i) => [x + i * 0.0062 + Math.sin(i / 6) * 0.045, 0.42 + Math.cos(i / 6) * 0.11]);
export const shots = {
  '1-cut': at({ cut: ['a'], guide: true, seconds: 3.1 }),
  '2-half': at({ pour: [0, 0.55], touch: [0.3, 0.5], seconds: 0.34 }),
  '3-done': at({ pour: [2, 0], touch: null, seconds: 3.5 }),
  '4-picture': at({ guide: false, cut: ['ca-sa', 'casa'], end: 0, in: 0.9, seconds: 0.9 }),
  '5-first': at({ seconds: 1 }),
  '6-half-word': at({ end: 1, in: 0.6, seconds: 0.5 }),
  '7-word': at({ end: 2, in: 0.6, seconds: 1.6 }),
  '8-vaca': at({ cut: ['va-ca', 'vaca'], end: 2, in: 0.5, seconds: 2.4 }),
  '9-hospital': at({ cut: ['hos-pi-tal', 'hospital'], end: 3, in: 0.5, seconds: 2.4 }),
  'a-ink': at({ cut: [''], seconds: 1.2, ink: [loops(0.12, 60), loops(0.56, 40)] }),
};
