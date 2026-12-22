export const size = [820, 300];
export const entry = `
import { createStringScene } from './stringScene.ts';
import { hand } from './kit.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.hand = hand;
window.scene = createStringScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds, strength) => { for (let t = 0; t < seconds; t += 1 / 60) { if (strength) window.scene.pluck(strength); window.scene.frame(1 / 60); } };
`;
const at = (strength, seconds, tilt = 0, shine = false) => (run) => run(([k, s, x, on]) => { window.hand.x = x; if (on) window.scene.shine(); window.play(s, k); }, [strength, seconds, tilt, shine]);
export const shots = { '1-still': at(0, 1), '2-soft': at(0.25, 0.8), '3-loud': at(0.9, 0.8), '4-tipped': at(0, 3, 0.8), '5-shine': at(0, 0.45, 0, true) };
