// Carries the motorcycle of "Tu moto al día" out of the app, finely finished and standing still, for the told films:
//   node tools/studio/story/moto.ts <out folder>   and then   python moto.py <out folder>   (it packs films/goods/moto.npz)
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { finish } from '../../../src/engine/forge.ts';

finish.fine = true;
const { PITCH, SPROCKET, STAND, WHEEL, chainRoad, makeBody, makeFrontSprocket, makeLinks, makeStand, makeWheel } = await import('../../../src/engine/motoShape.ts');
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const road = chainRoad(() => 0.006);
const links = Array.from({ length: Math.floor(road.long / (PITCH * 2)) }, (_, i) => {
  const { x, y, turn } = road.at(i * PITCH * 2);
  return makeLinks().rotateZ(turn).translate(x, y, SPROCKET.z);
});
const whole = [makeBody(), makeStand().translate(STAND.x, STAND.y, STAND.z), makeWheel('front').translate(WHEEL.front, WHEEL.high, 0), makeWheel('rear').translate(WHEEL.rear, WHEEL.high, 0), makeFrontSprocket().translate(SPROCKET.front.x, SPROCKET.front.y, SPROCKET.z), ...links];
whole.forEach((shape, i) => {
  ['position', 'tint', 'fact'].forEach((key) => writeFileSync(`${out}/${i}-${key}.f32`, Buffer.from(Float32Array.from(shape.getAttribute(key).array).buffer)));
  writeFileSync(`${out}/${i}-index.u32`, Buffer.from(Uint32Array.from(shape.getIndex()?.array ?? Array.from({ length: shape.getAttribute('position').count }, (_, n) => n)).buffer));
});
console.log(whole.length, 'pieces', whole.reduce((sum, shape) => sum + shape.getAttribute('position').count, 0), 'points', whole[0].getAttribute('fact').itemSize, whole[0].getAttribute('tint').itemSize);
