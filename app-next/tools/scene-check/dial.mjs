// The instrument of "Presión y azúcar": resting, with two hands, with one, and in its dangerous part.
export const size = [820, 740];
export const entry = `
import { createDialScene } from './dialScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createDialScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) window.scene.frame(1 / 60); };
const part = (n) => (n - 40) / 180;
window.part = part;
window.scene.face({ marks: 9, between: 4, outer: [{ to: part(90), tone: -1 }, { to: part(120), tone: 0 }, { to: part(140), tone: 1 }, { to: part(180), tone: 2 }, { to: 1, tone: 3 }], inner: [{ to: part(60), tone: -1 }, { to: part(80), tone: 0 }, { to: part(90), tone: 1 }, { to: part(120), tone: 2 }, { to: 1, tone: 3 }] });
`;
export const shots = {
  '1-rest': (run) => run(() => window.play(1)),
  '2-swinging': (run) => run(() => { window.scene.point(window.part(118), window.part(76)); window.play(0.22); }),
  '3-well': (run) => run(() => window.play(3)),
  '4-high': (run) => run(() => { window.scene.point(window.part(152), window.part(96)); window.play(3); }),
  '5-danger': (run) => run(() => { window.scene.point(window.part(196), window.part(124)); window.play(3); }),
  '6-one': (run) => run(() => { window.scene.face({ marks: 8, between: 4, outer: [{ to: 0.12, tone: -1 }, { to: 0.4, tone: 0 }, { to: 0.6, tone: 2 }, { to: 1, tone: 3 }] }); window.scene.point(0.3); window.play(3); }),
};
