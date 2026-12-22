// "Primeros auxilios": every act of the two people. ACTS=press,side draws only those; TURN and LIFT turn the table.
export const size = [760, 700];
const acts = (process.env.ACTS ?? 'check,airway,press,breathe,side,blows').split(',');
export const entry = `
import { createAidScene } from './aidScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createAidScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
`;
export const shots = Object.fromEntries(acts.map((name, i) => {
  const [act, seconds = '3'] = name.split('@');
  return [`${String(i + 1).padStart(2, '0')}-${act}-${seconds}`, (run) => run(([a, s, turn, lift]) => { window.scene.show(a); window.play(2.4); if (turn || lift) window.scene.drag(turn, lift); window.play(s); }, [act, Number(seconds), Number(process.env.TURN ?? 0), Number(process.env.LIFT ?? 0)])];
}));
