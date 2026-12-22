export const size = [540, 960];
export const entry = `
import { createBodyScene } from './bodyScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createBodyScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
`;
export const shots = {
  '1-drawing': (run) => run(() => window.play(0.55)),
  '2-open': (run) => run(() => window.play(3)),
  '3-chest': (run) => run(() => { window.scene.focus(4); window.scene.setPains({ 4: 3 }); window.play(2); }),
  '4-two': (run) => run(() => { window.scene.setPains({ 4: 3, 24: 9 }); window.scene.focus(24); window.play(2); }),
  '5-back': (run) => run(() => { window.scene.setPains({ 8: 7 }); window.scene.focus(8); window.play(2.5); }),
  '6-picked': (run) => run(() => { window.scene.focus(null); window.scene.setPains({}); window.scene.drag(-355); window.scene.release(0); window.play(1); console.log('pick', [[.5,.09],[.5,.13],[.5,.3],[.5,.42],[.3,.47],[.42,.72],[.05,.05]].map(([x,y]) => window.scene.pick(x, y)).join(' ')); }),
};
