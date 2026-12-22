export const size = [820, 820];
export const entry = `
import { createCompassScene } from './compassScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createCompassScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
`;
const at = (mark, sure, seconds) => (run) => run(([m, s, t]) => { window.scene.point(m / 16, s); window.play(t); }, [mark, sure, seconds]);
export const shots = { '1-north': at(0, 0, 2), '2-swing': at(5, 1, 0.42), '3-there': at(5, 1, 3), '4-behind': at(11, 1, 3) };
