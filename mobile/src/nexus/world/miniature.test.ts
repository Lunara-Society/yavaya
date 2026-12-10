/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: model sizes in metres */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLOW, Kit, LOOK, SHADE, SOLID } from './kit.ts';
import { buildDiorama } from './dioramas.ts';
import { YAVAYAGO_RIDER } from './models/yavayagoRider.ts';
import { decodePart } from './packed.ts';

const meshes = (g: THREE.Object3D, mat: THREE.Material): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  g.traverse((o) => { if (o instanceof THREE.Mesh && o.material === mat) out.push(o); });
  return out;
};

test('a thing standing on the ground casts a soft shadow; a floor slab and a light do not', () => {
  const k = new Kit();
  k.box(0.1, 0.006, 0.1, '#555555', [0, 0, 0]);
  k.ball(0.01, '#ffd88a', [0, 0.05, 0], 0, true);
  assert.equal(meshes(k.finish(), SHADE).length, 0);
  const k2 = new Kit();
  k2.box(0.05, 0.08, 0.05, '#888888', [0, 0.006, 0]);
  const shade = meshes(k2.finish(), SHADE);
  assert.equal(shade.length, 1);
  assert.equal(shade[0].renderOrder, 1);
});

test('foot shading: a standing thing is darker at its foot than at its top; lights keep their colour', () => {
  const k = new Kit();
  k.box(0.05, 0.1, 0.05, '#808080', [0, 0, 0]);
  k.box(0.02, 0.02, 0.02, '#808080', [0.2, 0.1, 0], undefined, true);
  const g = k.finish();
  const solid = meshes(g, SOLID)[0].geometry;
  const pos = solid.getAttribute('position');
  const col = solid.getAttribute('color');
  const at = (y: number) => Array.from({ length: pos.count }).findIndex((_, i) => Math.abs(pos.getY(i) - y) < 1e-6 && Math.abs(solid.getAttribute('normal').getY(i)) < 0.5);
  assert.ok(col.getX(at(0)) < col.getX(at(0.1)));
  assert.ok(Math.abs(col.getX(at(0)) / col.getX(at(0.1)) - LOOK.aoFloor) < 0.02);
  const glow = meshes(g, GLOW)[0].geometry.getAttribute('color');
  assert.ok(Math.abs(glow.getX(0) - new THREE.Color('#808080').r) < 1e-6);
});

test('Servicios is a real workshop now: many parts, shadows, moving pieces', () => {
  const d = buildDiorama('services');
  const solid = meshes(d.group, SOLID).reduce((n, m) => n + m.geometry.getAttribute('position').count, 0);
  assert.ok(solid > 3000, `only ${solid} vertices`);
  assert.ok(meshes(d.group, SHADE).length >= 1);
  assert.doesNotThrow(() => d.animate(1.5));
});

test('AX-D077: the Blender model unpacks whole: every triangle, its own colours, real-world size', () => {
  const { palette, parts } = YAVAYAGO_RIDER;
  assert.deepEqual(Object.keys(parts).sort(), ['body', 'frontWheel', 'glow', 'hair', 'rearWheel']);
  const body = decodePart(parts.body, palette);
  assert.equal(body.getIndex()?.count, parts.body.triangles * 3);
  body.computeBoundingBox();
  const bb = body.boundingBox;
  assert.ok(bb);
  // A motorcycle about two metres long with a rider about 1.8 m tall, standing on the ground.
  assert.ok(bb.max.x - bb.min.x > 1.9 && bb.max.x - bb.min.x < 2.3, `length ${bb.max.x - bb.min.x}`);
  assert.ok(bb.max.y > 1.6 && bb.max.y < 1.9, `height ${bb.max.y}`);
  // The rider's hair is blonde, the bike's light is lit, and nothing else is: only the glow part.
  const blonde = new THREE.Color('#dcbb7e');
  const hair = decodePart(parts.hair, palette).getAttribute('color');
  assert.ok(Array.from({ length: hair.count }).some((_, i) => Math.abs(hair.getX(i) - blonde.r) < 1e-6 && Math.abs(hair.getZ(i) - blonde.b) < 1e-6));
  assert.deepEqual(Object.entries(parts).filter(([, p]) => p.lit).map(([n]) => n), ['glow']);
  // Decoded once, shared, never changed by the kit.
  assert.equal(decodePart(parts.body, palette), body);
});

test('AX-D077: a painted model keeps its own colours under the miniature look', () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0.05, 0, 0.01, 0.05, 0, 0, 0.06, 0]), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0]), 3));
  g.computeVertexNormals();
  const k = new Kit();
  k.painted(g, [0, 0, 0]);
  const col = meshes(k.finish(), SOLID)[0].geometry.getAttribute('color');
  assert.ok(col.getX(0) > 0.7 && col.getY(0) === 0 && col.getZ(0) === 0);
  assert.equal(g.getAttribute('color').getX(0), 1, 'the source model is not changed');
});

test('AX-D077: YavayaGo is Roxi riding the loop: she stays on the road, the wheels turn, she leans into the curve', () => {
  const d = buildDiorama('yavayago');
  const groups: THREE.Group[] = [];
  d.group.traverse((o) => { if (o instanceof THREE.Group && o !== d.group) groups.push(o); });
  d.animate(0);
  const rider = groups.find((g) => g.children.some((c) => c instanceof THREE.Group));
  assert.ok(rider, 'the bike carries its turning parts');
  const at = (t: number) => {
    d.animate(t);
    return { x: rider.position.x, z: rider.position.z, roll: rider.rotation.x, wheel: rider.children.filter((c) => c instanceof THREE.Group).map((c) => c.rotation.z) };
  };
  const a = at(1);
  const b = at(4);
  [a, b].forEach((p) => assert.ok(Math.abs(Math.hypot(p.x, p.z) - 0.285) < 1e-6, 'on the loop road'));
  assert.notEqual(a.x, b.x);
  assert.notEqual(a.wheel[0], b.wheel[0]);
  assert.ok(Math.abs(a.roll) > 0.05 && Math.abs(a.roll) < 0.3);
  assert.ok(meshes(d.group, SHADE).length >= 2, 'the depot and the rider cast shadows');
});
