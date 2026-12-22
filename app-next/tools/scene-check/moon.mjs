import { readFileSync } from 'node:fs';
const face = `data:image/jpeg;base64,${readFileSync(new URL('../../assets/luna/cara.photo', import.meta.url)).toString('base64')}`;
export const size = [824, 960];
export const entry = `
import { createMoonScene } from './moonScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createMoonScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 20) window.scene.frame(1 / 20); };
window.bring = async () => { const picture = new Image(); picture.src = ${JSON.stringify(face)}; await picture.decode(); window.scene.setFace(picture); };
`;
const night = (part, lean) => (run) => run(([p, l]) => { window.scene.setNight({ part: p, lit: (1 - Math.cos(p * Math.PI * 2)) / 2, lean: l }); window.play(4); }, [part, lean]);
export const shots = {
  '1-crescent': async (run) => { await run(() => window.bring()); await night(0.11, -78)(run); },
  '2-first': night(0.25, -52),
  '3-almost': night(0.4, 40),
  '4-full': night(0.5, 66),
  '5-less': night(0.66, 80),
  '6-thin': night(0.9, 75),
};
