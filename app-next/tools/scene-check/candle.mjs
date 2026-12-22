export const size = [540, 900];
export const entry = `
import { createCandleScene } from './candleScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createCandleScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
`;
export const shots = {
  '1-dark': (run) => run(() => window.play(1)),
  '2-warming': (run) => run(() => { window.scene.setWarm(0.8); window.play(1); }),
  '3-lit': (run) => run(() => { window.scene.setWarm(0); window.scene.setLit(true); window.play(3); }),
  '4-leaning': (run) => run(() => { const at = window.scene.wick(); window.scene.setAir({ x: at.x + 0.09, y: at.y - 0.08 }); window.play(0.7); }),
  '5-low': (run) => run(() => { window.scene.setAir(null); window.scene.setLeft(0.22); window.play(5); }),
};
