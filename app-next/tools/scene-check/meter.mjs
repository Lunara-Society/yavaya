export const size = [820, 470];
export const entry = `
import { createMeterScene } from './meterScene.ts';
import { hand } from './kit.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.hand = hand;
window.scene = createMeterScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) window.scene.frame(1 / 60); };
`;
const at = ({ watts = 0, tilt = 0, seconds = 1 }) => (run) => run((s) => { window.scene.draw(s.watts); window.hand.x = s.tilt; window.play(s.seconds); }, { watts, tilt, seconds });
export const shots = { '1-off': at({}), '2-lamp': at({ watts: 60, seconds: 6 }), '3-iron': at({ watts: 1200, seconds: 3.3 }), '4-all': at({ watts: 6500, seconds: 2.7, tilt: 0.7 }) };
