export const size = [720, 640];
export const entry = `
import { createBlockScene } from './blockScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createBlockScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
`;
export const shots = {
  '1-lit': (run) => run(() => window.play(1.5)),
  '2-some': (run) => run(() => { window.scene.setLight(0.5); window.play(2.5); }),
  '3-dark': (run) => run(() => { window.scene.setLight(0); window.play(3); }),
  '4-turned': (run) => run(() => { window.scene.setLight(1); window.scene.drag(120, -60); window.scene.release(0); window.play(3); }),
};
