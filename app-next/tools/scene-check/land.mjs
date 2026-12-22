export const size = [720, 900];
export const entry = `
import { createLandScene } from './landScene.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.scene = createLandScene(gl, ${size[0]}, ${size[1]});
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
window.scene.setTowns([['mga',12.136,-86.251,60],['masaya',11.974,-86.094,14],['leon',12.4379,-86.878,9],['granada',11.9294,-85.956,5],['gua',14.6349,-90.5069,25],['xela',14.8347,-91.5181,3],['ss',13.6929,-89.2182,12],['tgu',14.0723,-87.1921,7],['sps',15.5042,-88.025,4],['sj',9.9281,-84.0907,18],['pa',8.9824,-79.5199,16],['bz',17.5046,-88.1962,2],['bluefields',12.0137,-83.7635,1],['mat',12.9256,-85.9175,1]].map(([code,latitude,longitude,posts]) => ({ code, latitude, longitude, posts })).concat([{ code: 'este', latitude: 13.0919, longitude: -86.3538, posts: 0, dark: true }]));
`;
export const shots = {
  '1-whole': (run) => run(() => window.play(1.5)),
  '2-turned': (run) => run(() => { window.scene.drag(-60, -110); window.scene.release(0); window.play(1); }),
  '3-town': (run) => run(() => { window.scene.focus('mga'); window.play(3); console.log(JSON.stringify(window.scene.anchor('mga')), window.scene.pick(0.5, 0.45)); }),
  '4-bridge': (run) => run(() => { window.scene.focus(null); window.scene.bridge('mga', -40); window.scene.drag(60, 30); window.scene.release(0); window.play(2.4); }),
};
