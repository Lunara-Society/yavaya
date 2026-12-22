export const size = [560, 560];
export const entry = `
import { createRoomScene } from './roomScene.ts';
import { createFieldScene } from './fieldScene.ts';
import { createColumnsScene } from './columnsScene.ts';
const makers = { room: createRoomScene, field: createFieldScene, columns: createColumnsScene };
const canvas = document.getElementById('c');
window.start = (name) => { const fresh = canvas.cloneNode(); canvas.replaceWith(fresh); document.body.replaceChildren(fresh); const gl = fresh.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true }); window.scene = makers[name](gl, ${size[0]}, ${size[1]}); };
window.play = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.scene.frame(1 / 30); };
`;
export const shots = {
  '1-room': (run) => run(() => { window.start('room'); window.scene.build({ wide: 4, long: 5, high: 2.6, doors: 1, windows: 2, painted: false }); window.play(1.2); }),
  '2-room': (run) => run(() => window.play(3)),
  '3-painted': (run) => run(() => { window.scene.build({ wide: 4, long: 5, high: 2.6, doors: 1, windows: 2, painted: true }); window.scene.drag(-190, 0); window.scene.release(0); window.play(3); }),
  '4-field': (run) => run(() => { window.start('field'); window.scene.setArea(6987); window.play(3); }),
  '5-field': (run) => run(() => { window.scene.setArea(6987 * 5); window.play(3); }),
  '6-columns': (run) => run(() => { window.start('columns'); window.scene.setColumns([[{ key: 'a', value: 40, kind: 'stone' }, { key: 'b', value: 25, kind: 'clay' }, { key: 'c', value: 35, kind: 'gold' }], [{ key: 'd', value: 70, kind: 'stone' }]]); window.play(3); console.log(JSON.stringify(window.scene.anchor(0, 2))); }),
};
