export const size = [540, 1140];
export const entry = `
import { createLakeScene } from './lakeScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createLakeScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
`;
export const shots = {
  '1-rest': (run) => run(() => window.play(3)),
  '2-in': (run) => run(() => { window.scene.begin(); window.play(4.5); console.log(JSON.stringify(window.scene.now())); }),
  '3-out': (run) => run(() => { window.play(6.6); console.log(JSON.stringify(window.scene.now())); }),
  '4-touch': (run) => run(() => { window.scene.touch(0.4, 0.8); window.play(1.3); }),
};
