export const size = [820, 440];
export const entry = `
import { createMetronomeScene } from './metronomeScene.ts';
import { hand, voice } from './kit.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.hand = hand; window.voice = voice;
window.scene = createMetronomeScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) window.scene.frame(1 / 60); };
`;
const at = ({ on = false, loud = 0, pace = null, tilt = 0, seconds = 3 }) => (run) => run((s) => { window.scene.listen(s.on); window.scene.pace(s.pace); window.voice.level = s.loud; window.hand.x = s.tilt; window.play(s.seconds); }, { on, loud, pace, tilt, seconds });
export const shots = { '1-rest': at({}), '2-talking': at({ on: true, loud: 0.9, seconds: 4.7 }), '3-calm': at({ pace: 150, seconds: 6 }), '4-fast': at({ pace: 225, tilt: 0.7 }), '5-slow': at({ pace: 90, tilt: -0.7 }) };
