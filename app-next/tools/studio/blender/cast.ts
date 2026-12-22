// Carries one of our machines out of the app, finely finished: node tools/studio/blender/cast.ts <tap|toilet|gas> <out-dir>
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { finish } from '../../../src/engine/forge.ts';
import { insides } from '../stages.ts';
import { solids } from './solids.ts';

const [name, out] = process.argv.slice(2) as [keyof typeof insides, string];
finish.fine = true;
mkdirSync(out, { recursive: true });
const { parts, make, blade } = insides[name];
const pieces: { part: string; shape: THREE.BufferGeometry }[] = [];
make({ piece: (shape, part = '') => { pieces.push({ part, shape }); return new THREE.Matrix4(); }, add: () => undefined, number: (part) => parts.indexOf(part) + 1, ripple: () => undefined });
const save = (file: string, shape: THREE.BufferGeometry) => {
  Object.entries(shape.attributes).filter(([key]) => key !== 'uv').forEach(([key, { array }]) => writeFileSync(`${out}/${file}-${key}.f32`, Buffer.from(Float32Array.from(array).buffer)));
  writeFileSync(`${out}/${file}-index.u32`, Buffer.from(Uint32Array.from(shape.getIndex()?.array ?? Array.from({ length: shape.getAttribute('position').count }, (_, i) => i)).buffer));
};
pieces.forEach(({ shape }, i) => save(`piece${i}`, shape));
const groups = solids[name]?.() ?? {};
Object.entries(groups).forEach(([group, shapes]) => shapes.forEach((shape, i) => save(`${group}${i}`, shape)));
writeFileSync(`${out}/cast.json`, JSON.stringify({ pieces: pieces.map(({ part }) => part), parts, blade, groups: Object.fromEntries(Object.entries(groups).map(([group, shapes]) => [group, shapes.length])) }));
console.log(name, pieces.map(({ part, shape }) => `${part || '-'} ${shape.getAttribute('position').count}`).join(', '));
