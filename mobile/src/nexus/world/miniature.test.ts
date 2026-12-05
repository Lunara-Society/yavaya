/* eslint-disable ts-patterns/no-magic-numbers -- test fixtures: model sizes in metres */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLOW, Kit, LOOK, SHADE, SOLID } from './kit.ts';
import { buildDiorama } from './dioramas.ts';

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
