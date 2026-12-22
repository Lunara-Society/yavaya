export const size = [820, 560];
export const entry = `
import { createHousesScene } from './housesScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createHousesScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
window.show = (...lights) => { window.scene.show(lights.map((light) => ({ light: Math.max(0, light), shut: light < 0 }))); window.play(6); };
`;
export const shots = {
  '1-alone-dark': (run) => run(() => window.show(0)),
  '2-alone-lit': (run) => run(() => window.show(1)),
  '3-two': (run) => run(() => window.show(1, 0)),
  '4-three': (run) => run(() => window.show(0, 1, -1)),
  '5-all-lit': (run) => run(() => window.show(1, 1, 1)),
  '6-five': (run) => run(() => window.show(1, 0, 1, 0.5, -1)),
  '7-hug': (run) => run(() => { window.show(1); window.scene.send(0); window.play(0.7); }),
  '8-nearer': (run) => run(() => window.play(1.3)),
  '9-there': (run) => run(() => window.play(3)),
};
