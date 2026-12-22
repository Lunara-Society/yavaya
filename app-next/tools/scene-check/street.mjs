export const size = [540, 1000];
export const entry = `
import { createStreetScene } from './streetScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createStreetScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 20) window.scene.frame(1 / 20); };
const colours = [['#c98a4b','#6b2f1d'],['#d8c7a2','#8a5a2b'],['#7ea3b8','#22384a'],['#b8553f','#451712'],['#8fae6b','#2d4220']];
window.hang = (i) => { const c = document.createElement('canvas'); c.width = 512; c.height = 400; const g = c.getContext('2d'); const [a, b] = colours[i % colours.length]; const l = g.createLinearGradient(0, 0, 512, 400); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, 512, 400); g.fillStyle = 'rgba(255,240,210,.8)'; g.beginPath(); g.ellipse(256, 230, 130, 84, 0, 0, 7); g.fill(); g.fillStyle = b; g.beginPath(); g.ellipse(256, 214, 88, 52, 0, 0, 7); g.fill(); window.scene.setPhoto(i, c, 512 / 400); };
window.scene.setStalls([true, true, true, false, true, true, false, true, true, true, false, false]);
[0, 1, 2, 4, 5, 7, 8, 9].forEach(window.hang);
`;
export const shots = {
  '1-arrive': (run) => run(() => window.play(3)),
  '2-walk': (run) => run(() => { window.scene.drag(0, -0.75); window.scene.release(0, 0); window.play(1); }),
  '3-look': (run) => run(() => { window.scene.drag(-0.42, 0); window.scene.release(0, 0); window.play(0.6); }),
  '4-visit': (run) => run(() => { window.scene.visit(5); window.play(3); }),
  '5-free': (run) => run(() => { window.scene.visit(3); window.play(3); }),
};
