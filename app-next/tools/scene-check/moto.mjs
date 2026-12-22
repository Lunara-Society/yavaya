// The motorcycle: standing, with its parts lit, close to each of them, and riding.
export const size = [880, 660];
export const entry = `
import { createMotoScene } from './motoScene.ts';
import { hand } from './kit.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.hand = hand;
window.scene = createMotoScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
`;
const at = (step) => (run) => run((s) => {
  if (s.tell) window.scene.tell(s.tell);
  if (s.paint) window.scene.paint(s.paint);
  if (s.tilt !== undefined) window.hand.x = s.tilt;
  if (s.choose !== undefined) window.scene.choose(s.choose);
  if (s.turn) window.scene.drag(s.turn, s.lift ?? 0);
  if (s.light !== undefined) window.scene.light(s.light);
  if (s.ride) window.scene.ride(s.ride);
  if (s.arrive) window.scene.arrive();
  window.play(s.seconds ?? 2);
}, step);
export const shots = {
  '01-standing': at({ seconds: 2.5 }),
  '02-side': at({ turn: -75 }),
  '03-behind': at({ turn: -170, lift: 30 }),
  '04-far-side': at({ turn: -190, lift: -30 }),
  '05-needs': at({ choose: null, tell: { chain: 'late', oil: 'now', brakes: 'soon', plug: 'unknown', air: 'unknown' }, seconds: 3 }),
  '06-chain': at({ choose: 'chain', seconds: 3 }),
  '07-oil': at({ choose: 'oil', seconds: 3 }),
  '08-brakes': at({ choose: 'brakes', seconds: 3 }),
  '09-air': at({ choose: 'air', seconds: 3 }),
  '10-plug': at({ choose: 'plug', seconds: 3 }),
  '11-valves': at({ choose: 'valves', tell: { valves: 'now' }, seconds: 3 }),
  '12-fluid': at({ choose: 'fluid', tell: { fluid: 'now' }, seconds: 3 }),
  '13-tyres': at({ choose: 'tyres', tell: { tyres: 'now' }, seconds: 3 }),
  '14-lights': at({ choose: 'lights', tell: {}, seconds: 3 }),
  '15-riding': at({ choose: null, tell: {}, paint: [0.012, 0.05, 0.19], ride: 4, seconds: 3 }),
  '16-parked': at({ tell: { chain: 'late', oil: 'now' }, seconds: 4 }),
  '17-painting': at({ paint: [0.62, 0.3, 0.012], seconds: 0.36 }),
  '18-painted': at({ seconds: 1 }),
  '19-arriving': at({ arrive: true, seconds: 0.4 }),
  '20-arrived': at({ seconds: 4.5 }),
};
