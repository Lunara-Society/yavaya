export const size = [540, 1170];
export const entry = `
import { createWindowScene } from './windowScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createWindowScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
window.to = (up) => { window.scene.raise(up, true); window.play(1.2); };
`;
export const shots = {
  '1-night': (run) => run(() => window.to(0)),
  '2-first': (run) => run(() => window.to(0.25)),
  '3-dawn': (run) => run(() => window.to(0.5)),
  '4-gold': (run) => run(() => window.to(0.72)),
  '5-day': (run) => run(() => window.to(1)),
  '6-comes': (run) => run(() => { window.scene.perch(true); window.play(0.7 + 1.0); }),
  '7-nearer': (run) => run(() => window.play(0.7)),
  '8-lands': (run) => run(() => window.play(0.75)),
  '9-hug': (run) => run(() => { window.play(2.2); }),
};
