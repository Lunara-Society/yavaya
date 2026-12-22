// The small pictures of "Primeros auxilios" (assets/auxilios): one moment of each guide, without its background.
// Then tools/scene-check/tiles.py cuts each one to its people and saves it for the app.
export const size = [960, 640];
export const clear = true;
const moments = {
  respira: ['press', 0.27, 0], ahoga: ['thrusts', 1, 0], sangra: ['bleed', 1, 0], pecho: ['sit', 1, 0], derrame: ['face', 2.4, 0], convulsion: ['seizure', 1, 0], desmayo: ['legs', 1, 0],
  parto: ['born', 1, 0], alergia: ['pen', 0.6, 0], azucar: ['drink', 1, 0], golpe: ['headHold', 1, 0], quema: ['water', 1, 0], corriente: ['breaker', 2.4, 0], agua: ['buoy', 1, 0], veneno: ['side', 1, 0],
  culebra: ['snake', 1, 0], alacran: ['wrap', 1, 0], perro: ['wash', 1, 0], dengue: ['fever', 1, 0], suero: ['jar', 6.4, 0], calor: ['cool', 1, 0],
};
export const entry = `
import { createAidScene } from './aidScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createAidScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 15) window.scene.frame(1 / 15); };
`;
export const shots = Object.fromEntries(Object.entries(moments).map(([topic, [act, seconds, turn]]) => [topic, (run) => run(([a, s, turned]) => {
  // Long enough for the last one to have gone back into the dark; then the act begins again, and is caught at its moment.
  window.scene.show(a); window.play(2.4); window.scene.show(a === 'check' ? 'call' : 'check'); window.scene.show(a);
  if (turned) window.scene.drag(turned, 0);
  window.play(1.6 + s);
}, [act, seconds, turn])]));
