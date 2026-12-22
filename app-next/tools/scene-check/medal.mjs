// The pet's medal, both sides, swinging and halfway round. The writing is drawn here as the app draws it (src/animals/marks.tsx).
export const size = [820, 640];
export const entry = `
import { createMedalScene } from './medalScene.ts';
import { hand } from './kit.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
window.hand = hand;
window.scene = createMedalScene(gl, ${size[0]}, ${size[1]});
window.write = (name, phone, pictured) => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); x.scale(2, 2);
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#fff'; x.textAlign = 'center';
  if (!pictured) { x.save(); x.translate(256, 150); [[0, 34, 40, 32], [-44, -4, 15, 21], [-16, -30, 15, 21], [16, -30, 15, 21], [44, -4, 15, 21]].forEach(([a, b, w, h]) => { x.beginPath(); x.ellipse(a, b, w, h, 0, 0, 7); x.fill(); }); x.restore(); }
  x.font = 'bold ' + (pictured ? Math.min(74, 420 / name.length) : Math.min(118, 520 / name.length)) + 'px serif'; x.fillText(name, 256, pictured ? 412 : 316);
  x.font = 'bold 27px serif'; x.fillText('SI ME ENCONTRÁS', 768, 186); x.font = 'bold ' + Math.min(76, 640 / phone.length) + 'px sans-serif'; x.fillText(phone, 768, 284); x.font = 'bold 27px serif'; x.fillText('LLAMÁ A MI FAMILIA', 768, 352);
  window.scene.engrave(c);
};
/* A made-up animal: two ears, two eyes and a nose, which is all that is needed to see how a picture sits in it. */
window.portray = () => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  const sky = x.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#9db8a0'); sky.addColorStop(1, '#4d6a48'); x.fillStyle = sky; x.fillRect(0, 0, 512, 512);
  const blob = (fill, a, b, w, h, r = 0) => { x.fillStyle = fill; x.beginPath(); x.ellipse(a, b, w, h, r, 0, 7); x.fill(); };
  blob('#7a4a26', 150, 190, 52, 100, .5); blob('#7a4a26', 362, 190, 52, 100, -.5); blob('#a86f3e', 256, 440, 170, 150); blob('#b8814c', 256, 250, 128, 140); blob('#e2c39a', 256, 322, 66, 62);
  blob('#1c120b', 206, 226, 17, 20); blob('#1c120b', 306, 226, 17, 20); blob('#fff', 212, 219, 5, 6); blob('#fff', 312, 219, 5, 6); blob('#15100c', 256, 296, 25, 18);
  window.scene.portray(c);
};
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) window.scene.frame(1 / 60); };
`;
const at = (step) => (run) => run((s) => {
  if (s.write) window.write(...s.write);
  if (s.portray) window.portray();
  if (s.tilt !== undefined) window.hand.x = s.tilt;
  if (s.hold !== undefined) window.scene.hold(s.hold);
  if (s.show) window.scene.show(s.show);
  window.play(s.seconds ?? 1);
}, step);
export const shots = {
  '1-blank': at({}),
  '2-rising': at({ write: ['CANELA', '8888 7777'], seconds: 0.8 }),
  '3-name': at({ seconds: 2 }),
  '4-tipped': at({ tilt: 0.8, seconds: 3 }),
  '5-turning': at({ tilt: 0, hold: 0.36, seconds: 2 }),
  '6-edge': at({ hold: 0.5, seconds: 0.1 }),
  '7-phone': at({ show: 'phone', seconds: 3 }),
  '8-picture': at({ show: 'name', portray: true, write: ['LUNA', '8888 7777', true], seconds: 4 }),
  '9-picture-tipped': at({ tilt: -0.7, hold: 0.16, seconds: 2 }),
};
