/* eslint-disable ts-patterns/no-magic-numbers -- sixteen hand-placed miniature worlds: every coordinate is a place in the model, named by what stands there */
/* eslint-disable ts-patterns/no-param-reassign -- three.js animation moves scene objects in place every frame; that is the engine's model */
/**
 * Sixteen genuine miniature worlds (directive, chapter 09): one per civilization,
 * built from geometry, lit by the scene, with parts that move. They show what
 * each district IS, never what is happening on the platform: no counts, no
 * listings, no invented activity.
 *
 * Model space: the world stands on y = 0 inside a circle of radius 0.4. The
 * vitrine scales it to fit its glass.
 */
import * as THREE from 'three';
import { AWAY_FROM_KEY, Kit, piece, type P3 } from './kit.ts';
import { YAVAYAGO_RIDER } from './models/yavayagoRider.ts';
import { WORLD_MODELS } from './models/worlds/index.ts';
import { decodePart, type PackedModel } from './packed.ts';
import { seasonAt, type Season } from './season.ts';

type Build = (k: Kit) => void;
const TAU = Math.PI * 2;
const ring = (n: number, r: number, y = 0, phase = 0): P3[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * TAU + phase;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

/** A person walking a closed path (u in 0..1 → a point), with a small step bob. */
function walker(k: Kit, color: string, path: (u: number) => [number, number], speed: number, phase = 0): void {
  const g = k.part([0, 0.006, 0], (p) => piece.person(p, [0, 0, 0], color));
  k.animate((t) => {
    const u = (((t * speed + phase) % 1) + 1) % 1;
    const [x, z] = path(u);
    const [nx, nz] = path((u + 0.01) % 1);
    g.position.set(x, 0.006 + Math.abs(Math.sin(t * 9 + phase * 7)) * 0.004, z);
    g.rotation.y = Math.atan2(nx - x, nz - z);
  });
}

/** Mercadito: a market square, striped awnings breathing in the breeze, string lights. */
const mercadito: Build = (k) => {
  k.box(0.72, 0.006, 0.52, '#6b5a44', [0, 0, 0]);
  const stalls: [number, number, string, string][] = [[-0.2, -0.1, '#e8553f', '#ffffff'], [0.02, -0.14, '#3fd69b', '#f5f0e0'], [0.22, -0.08, '#f2b13c', '#ffffff'], [-0.12, 0.13, '#5aa0f2', '#f5f0e0'], [0.14, 0.14, '#e86fa6', '#ffffff']];
  stalls.forEach(([x, z, a, b], i) => {
    k.box(0.12, 0.05, 0.07, '#8a6a46', [x, 0.006, z]);
    Array.from({ length: 4 }).forEach((_, j) => k.ball(0.011, ['#e8553f', '#f2c33c', '#7ac943', '#ff9a3c'][(i + j) % 4], [x - 0.04 + j * 0.027, 0.064, z + 0.012]));
    [-0.055, 0.055].forEach((dx) => k.cyl(0.003, 0.003, 0.11, '#3a2a1a', [x + dx, 0.006, z - 0.03], 4));
    const awning = k.part([x, 0.12, z - 0.005], (p) => {
      Array.from({ length: 4 }).forEach((_, s) => p.box(0.03, 0.004, 0.09, s % 2 ? b : a, [-0.045 + s * 0.03, 0, 0], [0.28, 0, 0]));
    });
    k.animate((t) => {
      awning.rotation.x = Math.sin(t * 2.1 + i * 1.3) * 0.08;
      awning.scale.y = 1 + Math.sin(t * 3.3 + i) * 0.25;
    });
  });
  const lights = k.part([0, 0, 0], (p) => {
    Array.from({ length: 13 }).forEach((_, i) => {
      const x = -0.3 + i * 0.05;
      p.ball(0.006, i % 2 ? '#e8c27a' : '#efe2b8', [x, 0.2 - Math.sin((i / 12) * Math.PI) * 0.04, 0.02], 0);
    });
  });
  [-0.32, 0.32].forEach((x) => k.cyl(0.004, 0.004, 0.2, '#2a2622', [x, 0, 0.02], 4));
  piece.person(k, [-0.05, 0.006, 0.03], '#c95f3f');
  piece.person(k, [0.1, 0.006, 0.0], '#3f6fc9');
  // Shoppers walking between the stalls (Omnis II: a commercial world that lives).
  walker(k, '#f2c33c', (u) => [Math.cos(u * TAU) * 0.22, Math.sin(u * TAU) * 0.06 + 0.02], 0.05);
  walker(k, '#7ac943', (u) => [-Math.cos(u * TAU) * 0.18, -Math.sin(u * TAU) * 0.05 + 0.03], 0.04, 0.5);
};

/**
 * YavayaGo (AX-D077): Roxi on the YAVAYA delivery bike, modelled in Blender from the owner's
 * two references (tools/3d/blender/yavayago-rider.py), riding the loop road round the depot.
 * Her wheels turn with the road, she leans into the curve, her hair moves in the wind.
 */
/**
 * Roxi on her YAVAYA bike riding the loop road (radius R) whose surface is at ROAD_TOP,
 * scaled from metres to the miniature. Shared by the Blender world (AX-D085) and the old one.
 */
function rideTheLoop(k: Kit, R: number, ROAD_TOP: number): void {
  const S = 0.09;
  const { palette, parts } = YAVAYAGO_RIDER;
  const model = (name: string) => decodePart(parts[name], palette);
  const pivot = (name: string): P3 => [parts[name].pivot[0] * S, parts[name].pivot[1] * S, parts[name].pivot[2] * S];
  const spinning: THREE.Group[] = [];
  const hair: THREE.Group[] = [];
  const bike = k.part([0, ROAD_TOP, 0], (b) => {
    b.painted(model('body'), [0, 0, 0], [0, 0, 0], [S, S, S]);
    b.painted(model('glow'), [0, 0, 0], [0, 0, 0], [S, S, S], true);
    ['frontWheel', 'rearWheel'].forEach((w) => spinning.push(b.part(pivot(w), (p) => p.painted(model(w), [0, 0, 0], [0, 0, 0], [S, S, S]))));
    hair.push(b.part(pivot('hair'), (p) => p.painted(model('hair'), [0, 0, 0], [0, 0, 0], [S, S, S])));
  });
  bike.rotation.order = 'YXZ';
  const shade = k.part([0, 0, 0], (p) => p.shadow(0.2, 0.07, [0, ROAD_TOP, 0]));
  const speed = 0.5;
  const turn = Math.sign(speed);
  const wheelRadius = 0.336 * S;
  // Shadows lean away from the key light, by her height.
  const lean = 0.35 * 0.15;
  k.animate((t) => {
    const a = t * speed + 1.2;
    const yaw = -a - (Math.PI / 2) * turn;
    bike.position.set(Math.cos(a) * R, ROAD_TOP, Math.sin(a) * R);
    // Into the curve, as a rider does: the top leans toward the centre of the loop.
    bike.rotation.set(turn * 0.14, yaw, 0);
    shade.position.set(Math.cos(a) * R + AWAY_FROM_KEY[0] * lean, 0, Math.sin(a) * R + AWAY_FROM_KEY[1] * lean);
    shade.rotation.y = yaw;
    spinning.forEach((w) => { w.rotation.z = (-t * Math.abs(speed) * R) / wheelRadius; });
    hair.forEach((h) => {
      h.rotation.y = Math.sin(t * 2.3) * 0.07;
      h.rotation.z = Math.sin(t * 3.1 + 0.8) * 0.05;
    });
  });
}

const yavayago: Build = (k) => {
  // Warm stone ground and a grey road, so the black bike stands out against both.
  k.cyl(0.39, 0.39, 0.006, '#75674f', [0, 0, 0], 40);
  // The loop road and its centre marks (painted, not lit).
  k.add(new THREE.TorusGeometry(0.28, 0.05, 3, 48), '#3b3b41', [0, 0.004, 0], [Math.PI / 2, 0, 0], [1, 1, 0.12]);
  Array.from({ length: 24 }).forEach((_, i) => {
    const a = (i / 24) * TAU;
    k.box(0.018, 0.002, 0.004, '#e6dcc4', [Math.cos(a) * 0.28, 0.0095, Math.sin(a) * 0.28], [0, -a, 0]);
  });
  // The depot, low so she rides above it: black with a gold band like the bike, its doorway
  // lit, parcels waiting at the door.
  k.box(0.13, 0.06, 0.09, '#1d1c20', [0, 0.006, -0.02]);
  k.box(0.14, 0.008, 0.1, '#141316', [0, 0.066, -0.02]);
  k.box(0.132, 0.012, 0.004, '#c9a046', [0, 0.05, 0.0255]);
  k.box(0.036, 0.04, 0.003, '#ffe2b0', [0, 0.006, 0.0265], undefined, true);
  [[0.04, 0.045, 0.026], [0.062, 0.05, 0.02], [0.048, 0.048, 0.018]].forEach(([x, z, s], i) => {
    k.box(s, s * 0.8, s, i === 1 ? '#a87c52' : '#b98a5a', [x, 0.006 + (i === 2 ? 0.026 * 0.8 : 0), z], [0, i * 0.4, 0]);
  });
  piece.palm(k, [-0.15, 0.006, -0.08], 0.6);
  piece.palm(k, [0.15, 0.006, -0.1], 0.55);
  piece.lamp(k, [-0.09, 0.006, 0.05], 0.6);
  // Roxi on the bike.
  rideTheLoop(k, 0.285, 0.0105);
};

/** Servicios: a neighbourhood workshop: the van back from a job, a mechanic at its wheel, sparks at the bench, the roll-up door, the shop's gears turning on its sign. */
const services: Build = (k) => {
  // The yard: concrete, two painted bay lines, a stack of tyres, cones.
  k.box(0.64, 0.006, 0.5, '#4b5059', [0, 0, 0]);
  [-0.02, 0.28].forEach((x) => k.box(0.006, 0.0015, 0.2, '#f2c33c', [x, 0.006, 0.12]));
  [0, 1, 2].forEach((i) => k.cyl(0.022, 0.022, 0.013, '#1c1e22', [0.21, 0.006 + i * 0.013, -0.02], 10));
  [[0.31, 0.02], [0.27, 0.22]].forEach(([x, z]) => {
    k.cone(0.015, 0.042, '#ff7a1a', [x, 0.006, z], 8);
    k.cyl(0.0105, 0.012, 0.006, '#f5f5f5', [x, 0.024, z], 8);
  });
  // The workshop: walls, a flat roof with its air unit, the dark bay, a lit office window, a ladder.
  k.box(0.34, 0.15, 0.17, '#d9cfbe', [-0.08, 0.006, -0.13]);
  k.box(0.36, 0.014, 0.19, '#4f5864', [-0.08, 0.156, -0.13]);
  k.box(0.07, 0.03, 0.05, '#9aa3ad', [0.02, 0.17, -0.15]);
  k.cyl(0.012, 0.012, 0.03, '#7d8690', [-0.18, 0.17, -0.17], 8);
  k.box(0.13, 0.1, 0.004, '#15181d', [-0.13, 0.006, -0.043]);
  k.box(0.05, 0.012, 0.003, '#fff1c8', [-0.13, 0.09, -0.041], undefined, true);
  k.box(0.07, 0.045, 0.003, '#ffe2a8', [0.03, 0.06, -0.043], undefined, true);
  k.box(0.022, 0.08, 0.003, '#3a4250', [0.03, 0.006, -0.043]);
  [-0.012, 0.012].forEach((dz) => k.box(0.005, 0.14, 0.005, '#c8ccd2', [0.1, 0.006, -0.1 + dz], [0, 0, -0.2]));
  Array.from({ length: 5 }).forEach((_, i) => k.box(0.004, 0.004, 0.028, '#c8ccd2', [0.1 + i * 0.006, 0.02 + i * 0.026, -0.1]));
  // The roll-up door, rolling slowly up and down from its top.
  const door = k.part([-0.13, 0.106, -0.04], (p) => p.box(0.13, 0.1, 0.004, '#9aa6b4', [0, -0.1, 0]));
  k.animate((t) => { door.scale.y = 0.45 + (Math.sin(t * 0.3) * 0.5 + 0.5) * 0.4; });
  // The sign over the bay: a dark panel with two gears turning together.
  k.box(0.17, 0.034, 0.006, '#22262d', [-0.07, 0.112, -0.042]);
  const gearAt = (r: number, teeth: number, color: string) => (p: Kit) => {
    p.cyl(r, r, 0.008, color, [0, -0.004, 0], 14, [Math.PI / 2, 0, 0]);
    Array.from({ length: teeth }).forEach((_, i) => {
      const a = (i / teeth) * TAU;
      p.box(0.008, 0.01, 0.009, color, [Math.cos(a) * r, Math.sin(a) * r - 0.005, 0], [0, 0, a]);
    });
  };
  const g1 = k.part([-0.1, 0.129, -0.036], gearAt(0.013, 8, '#6fb2ff'));
  const g2 = k.part([-0.077, 0.129, -0.036], gearAt(0.009, 6, '#e8c87a'));
  k.animate((t) => { g1.rotation.z = t * 0.9; g2.rotation.z = -t * 0.9 * (0.013 / 0.009) + 0.3; });
  // The service van, parked in its bay: white with a blue stripe, a ladder on the roof, a beacon.
  const vx = 0.13;
  const vz = 0.11;
  k.box(0.16, 0.06, 0.085, '#f2f4f7', [vx, 0.024, vz]);
  k.box(0.162, 0.012, 0.087, '#2f6fd0', [vx, 0.046, vz]);
  k.box(0.05, 0.04, 0.083, '#f2f4f7', [vx + 0.1, 0.024, vz]);
  k.box(0.004, 0.026, 0.07, '#2a3a4a', [vx + 0.126, 0.046, vz], [0, 0, 0.35]);
  k.box(0.03, 0.022, 0.003, '#2a3a4a', [vx + 0.1, 0.04, vz + 0.042]);
  [[-0.05, -0.046], [-0.05, 0.046], [0.1, -0.046], [0.1, 0.046]].forEach(([dx, dz]) => k.cyl(0.018, 0.018, 0.012, '#15171a', [vx + dx, 0.012, vz + dz], 10, [Math.PI / 2, 0, 0]));
  [-0.025, 0.025].forEach((dz) => k.box(0.13, 0.004, 0.005, '#c8ccd2', [vx - 0.01, 0.086, vz + dz]));
  Array.from({ length: 5 }).forEach((_, i) => k.box(0.004, 0.004, 0.05, '#c8ccd2', [vx - 0.065 + i * 0.027, 0.086, vz]));
  k.ball(0.008, '#d9901f', [vx + 0.1, 0.066, vz]);
  // The mechanic at the van's wheel, wrench turning in his hand.
  piece.person(k, [vx - 0.02, 0.006, vz + 0.08], '#2f5fa8');
  const wrench = k.part([vx - 0.02, 0.05, vz + 0.064], (p) => {
    p.box(0.04, 0.005, 0.007, '#c8ccd2', [0.02, 0, 0]);
    p.cyl(0.007, 0.007, 0.005, '#c8ccd2', [0.04, -0.0025, 0], 8, [Math.PI / 2, 0, 0]);
  });
  k.animate((t) => { wrench.rotation.z = Math.sin(t * 3.2) * 0.7; });
  // The bench: a vise and a worker at it.
  k.box(0.12, 0.045, 0.05, '#7a5a3a', [-0.2, 0.006, 0.09]);
  k.box(0.02, 0.016, 0.02, '#555c66', [-0.17, 0.051, 0.09]);
  piece.person(k, [-0.2, 0.006, 0.04], '#c0392b');
  // The red tool chest with its drawers, a lamp post, a tree.
  k.box(0.07, 0.07, 0.045, '#c0392b', [-0.3, 0.006, 0.1]);
  [0.02, 0.038, 0.056].forEach((y) => k.box(0.06, 0.003, 0.002, '#7a1f17', [-0.3, 0.006 + y, 0.1235]));
  piece.lamp(k, [0.3, 0.006, -0.17]);
  piece.tree(k, [-0.3, 0.006, -0.06], 1.1);
  // A customer walking along the front of the shop to the office and back.
  walker(k, '#e86fa6', (u) => [-0.03 + (1 - Math.abs(u * 2 - 1)) * 0.18, 0], 0.05, 0.3);
};

/** Trabajo: office towers whose windows light up, and a crane slowly turning. */
const work: Build = (k) => {
  k.box(0.56, 0.006, 0.44, '#404040', [0, 0, 0]);
  const towers: [number, number, number, number][] = [[-0.16, -0.08, 0.1, 0.3], [0.0, -0.12, 0.09, 0.42], [0.15, -0.05, 0.1, 0.24], [-0.05, 0.1, 0.11, 0.16]];
  const windows: THREE.Group[] = [];
  towers.forEach(([x, z, w, h], i) => {
    k.box(w, h, w, ['#3c4552', '#495567', '#3a4048', '#535d6b'][i], [x, 0.006, z]);
    windows.push(k.part([x, 0.006, z + w / 2 + 0.002], (p) => {
      Array.from({ length: Math.floor(h / 0.04) }).forEach((_, r) => [-1, 0, 1].forEach((cIdx) => {
        if ((r * 3 + cIdx + i) % 3 === 0) return;
        p.box(w * 0.18, 0.016, 0.002, '#ffd98a', [cIdx * w * 0.28, 0.02 + r * 0.04, 0], undefined, true);
      }));
    }));
  });
  k.animate((t) => windows.forEach((g, i) => { g.visible = Math.sin(t * 0.7 + i * 2.1) > -0.6; }));
  k.box(0.012, 0.36, 0.012, '#ebc062', [0.22, 0.006, 0.12]);
  const jib = k.part([0.22, 0.37, 0.12], (p) => {
    p.box(0.28, 0.012, 0.012, '#ebc062', [-0.06, 0, 0]);
    p.box(0.03, 0.03, 0.03, '#555', [0.07, -0.02, 0]);
    p.cyl(0.0015, 0.0015, 0.12, '#222', [-0.16, -0.12, 0], 3);
    p.box(0.03, 0.02, 0.02, '#ebc062', [-0.16, -0.13, 0]);
  });
  k.animate((t) => { jib.rotation.y = Math.sin(t * 0.25) * 1.2; });
  // People going in and out of the towers, a lit entrance (AX-D069).
  k.box(0.04, 0.05, 0.003, '#ffe2a8', [-0.05, 0.006, 0.157], undefined, true);
  walker(k, '#e8c87a', (u) => [-0.25 + (1 - Math.abs(u * 2 - 1)) * 0.2, 0.2], 0.05, 0);
  walker(k, '#5aa0f2', (u) => [0.2 - (1 - Math.abs(u * 2 - 1)) * 0.2, 0.2], 0.045, 0.4);
};

/** Comunidad: a plaza with a kiosk, a fountain whose water rises and falls, neighbours. */
const community: Build = (k) => {
  k.cyl(0.36, 0.36, 0.006, '#9a8a74', [0, 0, 0], 24);
  k.cyl(0.08, 0.09, 0.03, '#d8d0c0', [0, 0.006, 0], 16);
  k.cyl(0.07, 0.07, 0.004, '#4fb8e8', [0, 0.033, 0], 16, undefined, true);
  const jets = k.part([0, 0.04, 0], (p) => {
    ring(6, 0.03).forEach((at) => p.ball(0.006, '#a8d8ec', at, 0));
    p.cyl(0.004, 0.004, 0.06, '#a8d8ec', [0, 0, 0], 4);
  });
  k.animate((t) => { jets.scale.y = 0.6 + Math.abs(Math.sin(t * 2.4)) * 0.8; });
  k.cyl(0.07, 0.07, 0.008, '#f27da9', [-0.2, 0.006, -0.12], 6);
  ring(6, 0.06).forEach(([x, , z]) => k.cyl(0.004, 0.004, 0.09, '#f5e6ee', [-0.2 + x, 0.014, -0.12 + z], 4));
  k.cone(0.09, 0.06, '#c94f86', [-0.2, 0.104, -0.12], 6);
  [[0.18, 0.1], [0.2, -0.12], [-0.15, 0.17]].forEach(([x, z]) => k.box(0.08, 0.012, 0.02, '#7a5a3a', [x, 0.02, z]));
  ring(5, 0.18, 0.006, 0.4).forEach((at, i) => piece.person(k, at, ['#e86fa6', '#5aa0f2', '#f2b13c', '#7ac943', '#c95f3f'][i]));
  [[-0.28, 0.05], [0.27, 0.02], [0.05, -0.28]].forEach(([x, z]) => piece.tree(k, [x, 0.006, z], 1.1, '#4f9a58'));
};

/** Santuario: a white chapel with a bell tower, candles flickering at the door. */
const sanctuary: Build = (k) => {
  k.box(0.6, 0.006, 0.46, '#8f8676', [0, 0, 0]);
  k.box(0.22, 0.14, 0.16, '#f4ecd8', [0, 0.006, -0.05]);
  k.add(new THREE.ConeGeometry(0.16, 0.08, 4), '#b4573f', [0, 0.186, -0.05], [0, Math.PI / 4, 0], [1, 1, 0.75]);
  k.box(0.07, 0.24, 0.07, '#f4ecd8', [0.13, 0.006, -0.09]);
  k.cone(0.055, 0.08, '#b4573f', [0.13, 0.246, -0.09], 4, [0, Math.PI / 4, 0]);
  k.cyl(0.002, 0.002, 0.05, '#e8c87a', [0.13, 0.32, -0.09], 4);
  k.box(0.03, 0.006, 0.003, '#e8c87a', [0.13, 0.35, -0.09]);
  const bell = k.part([0.13, 0.21, -0.054], (p) => p.cone(0.014, 0.02, '#e8c87a', [0, -0.02, 0], 8));
  k.animate((t) => { bell.rotation.z = Math.sin(t * 1.4) * 0.35; });
  k.add(new THREE.CircleGeometry(0.035, 12, 0, Math.PI), '#4a3a28', [0, 0.006, 0.031]);
  k.box(0.04, 0.035, 0.003, '#ffcf7a', [-0.06, 0.06, 0.031], undefined, true);
  k.box(0.04, 0.035, 0.003, '#ffcf7a', [0.06, 0.06, 0.031], undefined, true);
  const flames: THREE.Group[] = [];
  [-0.06, -0.03, 0.03, 0.06].forEach((x, i) => {
    k.cyl(0.005, 0.005, 0.02, '#f8f2e4', [x, 0.006, 0.09], 6);
    flames.push(k.part([x, 0.03, 0.09], (p) => p.ball(0.006, '#ffb347', [0, 0, 0], 0, true)));
    k.animate((t) => { flames[i].scale.set(1, 1 + Math.sin(t * 13 + i * 2) * 0.35, 1); });
  });
  piece.tree(k, [-0.22, 0.006, 0.05], 1.2, '#3f6f48');
  piece.tree(k, [0.24, 0.006, 0.08], 0.9, '#3f6f48');
};

/** Animales: a meadow with a dog house, a pond, and birds circling above. */
const animals: Build = (k) => {
  k.cyl(0.38, 0.38, 0.006, '#5f9a3e', [0, 0, 0], 24);
  k.cyl(0.09, 0.09, 0.003, '#4fa8d8', [0.15, 0.006, 0.1], 16, undefined, true);
  k.box(0.09, 0.06, 0.08, '#c2402e', [-0.12, 0.006, -0.08]);
  k.add(new THREE.ConeGeometry(0.075, 0.05, 4), '#6b3a22', [-0.12, 0.091, -0.08], [0, Math.PI / 4, 0], [1, 1, 0.9]);
  k.box(0.03, 0.035, 0.003, '#1a1210', [-0.12, 0.006, -0.039]);
  const dog = k.part([-0.04, 0.006, 0.0], (p) => {
    p.box(0.05, 0.025, 0.022, '#d9a25e', [0, 0.02, 0]);
    p.box(0.022, 0.022, 0.02, '#d9a25e', [0.03, 0.035, 0]);
    [-0.018, 0.018].forEach((x) => [-0.008, 0.008].forEach((z) => p.box(0.006, 0.02, 0.006, '#b07f44', [x, 0, z])));
  });
  const tail = k.part([-0.068, 0.04, 0.0], (p) => p.box(0.022, 0.005, 0.005, '#d9a25e', [-0.01, 0, 0]));
  k.animate((t) => { dog.position.x = -0.04 + Math.sin(t * 0.8) * 0.05; tail.position.x = dog.position.x - 0.028; tail.rotation.y = Math.sin(t * 14) * 0.6; });
  const birds = k.part([0, 0.3, 0], (p) => ring(3, 0.18).forEach((at) => {
    p.box(0.04, 0.002, 0.008, '#2a2a2a', at, [0, 0, 0.3]);
    p.box(0.04, 0.002, 0.008, '#2a2a2a', [at[0], at[1], at[2] + 0.004], [0, 0, -0.3]);
  }));
  k.animate((t) => { birds.rotation.y = t * 0.5; birds.position.y = 0.3 + Math.sin(t * 1.3) * 0.015; });
  [[0.25, -0.15], [-0.27, 0.12], [0.02, -0.28]].forEach(([x, z]) => piece.tree(k, [x, 0.006, z], 1.15, '#3f8a44'));
  // A vet's corner with its green cross, and someone walking a dog around the meadow (AX-D069).
  k.box(0.1, 0.07, 0.08, '#f4f4ee', [0.2, 0.006, -0.15]);
  k.box(0.012, 0.035, 0.003, '#3fd69b', [0.2, 0.03, -0.109], undefined, true);
  k.box(0.035, 0.012, 0.003, '#3fd69b', [0.2, 0.0415, -0.109], undefined, true);
  walker(k, '#c95f3f', (u) => [Math.cos(u * TAU) * 0.3, Math.sin(u * TAU) * 0.3], 0.03, 0);
  const pup = k.part([0, 0.006, 0], (p) => {
    p.box(0.03, 0.016, 0.014, '#3a2a1a', [0, 0.012, 0]);
    p.box(0.014, 0.014, 0.012, '#3a2a1a', [0.018, 0.022, 0]);
  });
  k.animate((t) => {
    const u = t * 0.03 + 0.03;
    const a = u * TAU;
    pup.position.set(Math.cos(a) * 0.3, 0.006, Math.sin(a) * 0.3);
    pup.rotation.y = -a;
  });
};

/** Hogar: a house that builds itself, comes apart and builds again. */
const hogar: Build = (k) => {
  k.box(0.56, 0.006, 0.46, '#7a9a5a', [0, 0, 0]);
  k.box(0.3, 0.012, 0.24, '#b8a890', [0, 0.006, 0]);
  const walls = k.part([0, 0.018, 0], (p) => {
    p.box(0.26, 0.12, 0.004, '#efe2cc', [0, 0, 0.1]);
    p.box(0.26, 0.12, 0.004, '#efe2cc', [0, 0, -0.1]);
    p.box(0.004, 0.12, 0.2, '#e6d6bc', [0.13, 0, 0]);
    p.box(0.004, 0.12, 0.2, '#e6d6bc', [-0.13, 0, 0]);
    p.box(0.05, 0.04, 0.003, '#ffd27a', [-0.06, 0.05, 0.103], undefined, true);
    p.box(0.05, 0.04, 0.003, '#ffd27a', [0.06, 0.05, 0.103], undefined, true);
  });
  const roof = k.part([0, 0.138, 0], (p) => p.add(new THREE.ConeGeometry(0.2, 0.09, 4), '#a8553a', [0, 0.045, 0], [0, Math.PI / 4, 0], [1, 1, 0.78]));
  k.animate((t) => {
    const cyc = (t * 0.18) % 1;
    const build = Math.min(1, cyc * 3);
    const hold = cyc < 0.85 ? 1 : 1 - (cyc - 0.85) / 0.15;
    walls.scale.y = Math.max(0.02, Math.min(build, hold));
    roof.position.y = 0.138 + (1 - Math.min(1, Math.max(0, cyc * 3 - 1.2))) * 0.25 * (cyc < 0.85 ? 1 : 0) + (cyc >= 0.85 ? (1 - hold) * 0.25 : 0);
    roof.rotation.y = (1 - hold) * 0.6;
  });
  piece.tree(k, [0.22, 0.006, 0.12], 1.1, '#4a8a3f');
  piece.tree(k, [-0.22, 0.006, -0.12], 0.9, '#4a8a3f');
  k.box(0.04, 0.003, 0.12, '#cfc3ad', [0, 0.006, 0.17]);
  // A living home (Omnis II): someone comes up the path to the door and goes out again,
  // and smoke rises from the chimney while the house stands.
  walker(k, '#5aa0f2', (u) => [0, 0.23 - Math.abs(Math.sin(u * Math.PI)) * 0.1], 0.07);
  k.box(0.02, 0.05, 0.02, '#8a4a32', [0.07, 0.17, -0.03]);
  const smoke = k.part([0.07, 0.23, -0.03], (p) => [0, 1, 2].forEach((i) => p.ball(0.01 + i * 0.004, '#e8e2da', [i * 0.006, i * 0.018, 0])));
  k.animate((t) => {
    const standing = (t * 0.18) % 1 < 0.8 ? 1 : 0;
    smoke.visible = standing === 1;
    smoke.position.y = 0.23 + ((t * 0.03) % 0.03);
    smoke.rotation.y = t * 0.3;
  });
  [-0.24, -0.16, -0.08, 0.08, 0.16, 0.24].forEach((x) => k.box(0.006, 0.03, 0.006, '#f2ece2', [x, 0.006, 0.21]));
  k.box(0.2, 0.004, 0.004, '#f2ece2', [-0.16, 0.03, 0.21]);
  k.box(0.2, 0.004, 0.004, '#f2ece2', [0.16, 0.03, 0.21]);
};

/**
 * Movilidad: an intelligent transport network (Omnis II). A ring road where a
 * car and a van make their rounds (YavayaGo has its own world, AX-D077),
 * an avenue across it where the bus runs and waits at the light, a stop with
 * its screen, and pulses of light travelling the ring like routes being
 * planned.
 */
const movilidad: Build = (k) => {
  k.box(0.74, 0.006, 0.58, '#4f6b55', [0, 0, 0]);
  // The ring road, with its lane marks.
  k.add(new THREE.TorusGeometry(0.27, 0.035, 3, 48), '#2b2b30', [0, 0.004, 0], [Math.PI / 2, 0, 0], [1, 1, 0.12]);
  Array.from({ length: 22 }).forEach((_, i) => {
    const a = (i / 22) * TAU;
    k.box(0.016, 0.002, 0.004, '#f5d76e', [Math.cos(a) * 0.27, 0.009, Math.sin(a) * 0.27], [0, -a, 0], true);
  });
  // The avenue across the ring, and its centre line.
  k.box(0.74, 0.005, 0.1, '#26262b', [0, 0.006, 0.0]);
  Array.from({ length: 7 }).forEach((_, i) => k.box(0.045, 0.002, 0.005, '#f5f5f5', [-0.3 + i * 0.1, 0.0105, 0], undefined, true));
  // The stop, with its screen, north of the avenue at the centre.
  k.box(0.12, 0.004, 0.045, '#9a9a9a', [0.0, 0.006, -0.078]);
  k.box(0.1, 0.07, 0.004, '#4fd4f0', [0.0, 0.01, -0.098], undefined, true);
  k.box(0.11, 0.006, 0.05, '#2a3a44', [0.0, 0.082, -0.08]);
  // The light at the west crossing.
  k.cyl(0.004, 0.004, 0.15, '#222', [-0.2, 0.006, -0.07], 5);
  k.box(0.022, 0.055, 0.02, '#1a1a1a', [-0.2, 0.12, -0.07]);
  const red = k.part([-0.2, 0.135, -0.059], (p) => p.ball(0.008, '#ff3b30', [0, 0, 0], 0, true));
  const green = k.part([-0.2, 0.108, -0.059], (p) => p.ball(0.008, '#34e07a', [0, 0, 0], 0, true));
  // The bus on the avenue: it runs, stops at the light while it is red, then goes on.
  const bus = k.part([0, 0.01, 0.024], (p) => {
    p.box(0.15, 0.05, 0.042, '#4fd4f0', [0, 0.008, 0]);
    p.box(0.13, 0.016, 0.044, '#dff8ff', [0, 0.03, 0], undefined, true);
    [-0.05, 0.05].forEach((x) => [-0.022, 0.022].forEach((z) => p.cyl(0.01, 0.01, 0.006, '#111', [x, 0.004, z], 8, [Math.PI / 2, 0, 0])));
  });
  // A van and a car on the ring, going opposite ways (YavayaGo has its own world now, AX-D077).
  const van = k.part([0, 0.008, 0], (p) => {
    p.box(0.06, 0.035, 0.034, '#f5f0e6', [0, 0, 0]);
    p.box(0.018, 0.022, 0.032, '#3f86b8', [0.03, 0.008, 0]);
    [-0.019, 0.019].forEach((x) => [-0.018, 0.018].forEach((z) => p.cyl(0.008, 0.008, 0.005, '#1a1a1a', [x, -0.004, z], 8, [Math.PI / 2, 0, 0])));
    p.ball(0.004, '#fff2b0', [0.04, 0.016, 0.01], 0, true);
  });
  const car = k.part([0, 0.008, 0], (p) => {
    p.box(0.05, 0.016, 0.028, '#c23a46', [0, 0.002, 0]);
    p.box(0.028, 0.014, 0.024, '#2a3a44', [-0.004, 0.018, 0]);
    [-0.016, 0.016].forEach((x) => [-0.014, 0.014].forEach((z) => p.cyl(0.007, 0.007, 0.004, '#1a1a1a', [x, -0.002, z], 8, [Math.PI / 2, 0, 0])));
  });
  const around = (g: THREE.Group, speed: number, phase: number, r: number) => (t: number) => {
    const a = t * speed + phase;
    g.position.set(Math.cos(a) * r, 0.008, Math.sin(a) * r);
    g.rotation.y = -a - (Math.PI / 2) * Math.sign(speed);
  };
  k.animate(around(van, 0.42, 0, 0.256));
  k.animate(around(car, -0.6, 2, 0.286));
  // The light changes every few seconds; the bus waits before the crossing while it is red, then goes on.
  const run = { x: -0.42, last: Number.NaN };
  k.animate((t) => {
    const go = Math.sin(t * 0.7) > 0;
    red.visible = !go;
    green.visible = go;
    const dt = Number.isFinite(run.last) ? Math.min(0.1, Math.max(0, t - run.last)) : 0;
    run.last = t;
    const waiting = !go && run.x > -0.36 && run.x < -0.33;
    if (!waiting) run.x += dt * 0.085;
    if (run.x > 0.42) run.x = -0.42;
    bus.position.x = run.x;
  });
  piece.palm(k, [0.3, 0.006, -0.2], 0.8);
  piece.tree(k, [-0.31, 0.006, 0.2]);
  piece.tree(k, [0.32, 0.006, 0.19], 0.8);
};

/** Salud y Bienestar: a clinic with its cross, a heartbeat line, plants. */
const salud: Build = (k) => {
  k.box(0.56, 0.006, 0.44, '#b8d8cc', [0, 0, 0]);
  k.box(0.26, 0.13, 0.15, '#f4fbf8', [0, 0.006, -0.06]);
  k.box(0.28, 0.012, 0.17, '#8cefd6', [0, 0.136, -0.06]);
  k.box(0.012, 0.05, 0.004, '#ff4a5a', [0, 0.07, 0.016], undefined, true);
  k.box(0.05, 0.012, 0.004, '#ff4a5a', [0, 0.089, 0.016], undefined, true);
  k.box(0.06, 0.05, 0.003, '#cfeff8', [-0.08, 0.02, 0.016], undefined, true);
  k.box(0.06, 0.05, 0.003, '#cfeff8', [0.08, 0.02, 0.016], undefined, true);
  const pulse = k.part([0, 0.21, 0.02], (p) => {
    const pts: [number, number][] = [[-0.12, 0], [-0.05, 0], [-0.03, 0.03], [-0.01, -0.04], [0.01, 0.05], [0.03, 0], [0.12, 0]];
    pts.slice(1).forEach(([x, y], i) => {
      const [x0, y0] = pts[i];
      const len = Math.hypot(x - x0, y - y0);
      p.box(len, 0.004, 0.004, '#8cefd6', [(x + x0) / 2, (y + y0) / 2 - 0.002, 0], [0, 0, Math.atan2(y - y0, x - x0)], true);
    });
  });
  k.animate((t) => { pulse.scale.set(1, 1 + Math.max(0, Math.sin(t * 5)) * 0.6, 1); });
  [[-0.2, 0.12], [0.2, 0.12], [0.22, -0.14]].forEach(([x, z]) => {
    k.cyl(0.02, 0.016, 0.03, '#d9b48a', [x, 0.006, z], 8);
    k.ball(0.035, '#5fbf7a', [x, 0.06, z], 1);
  });
  piece.person(k, [-0.06, 0.006, 0.1], '#8cefd6');
  // An ambulance at the door with its light turning, a garden with flowers and a bench (AX-D069).
  k.box(0.1, 0.05, 0.05, '#ffffff', [0.12, 0.012, 0.175]);
  k.box(0.102, 0.008, 0.052, '#ff4a5a', [0.12, 0.03, 0.175]);
  [[-0.035, -0.026], [-0.035, 0.026], [0.035, -0.026], [0.035, 0.026]].forEach(([dx, dz]) => k.cyl(0.012, 0.012, 0.008, '#15171a', [0.12 + dx, 0.008, 0.175 + dz], 10, [Math.PI / 2, 0, 0]));
  k.ball(0.007, '#3a6fd0', [0.12, 0.066, 0.175]);
  [[-0.25, 0.18], [-0.13, 0.18], [-0.26, 0.05]].forEach(([x, z], i) => {
    k.cyl(0.03, 0.03, 0.01, '#5b4a3a', [x, 0.006, z], 8);
    Array.from({ length: 4 }).forEach((_, j) => k.ball(0.006, ['#ff7584', '#f2c33c', '#e58bea', '#ffffff'][(i + j) % 4], [x + Math.cos(j * 1.6) * 0.016, 0.022, z + Math.sin(j * 1.6) * 0.016]));
  });
  k.box(0.06, 0.008, 0.02, '#8a6a46', [-0.07, 0.022, 0.2]);
  walker(k, '#2f5fa8', (u) => [0.0, 0.19 - (1 - Math.abs(u * 2 - 1)) * 0.16], 0.06, 0.2);
};

/** Aprender: a school with a stack of books that opens, and letters that float. */
const aprender: Build = (k) => {
  k.box(0.56, 0.006, 0.44, '#6f8a5a', [0, 0, 0]);
  k.box(0.24, 0.12, 0.14, '#e8d6b8', [-0.08, 0.006, -0.08]);
  k.add(new THREE.ConeGeometry(0.17, 0.07, 4), '#ff7584', [-0.08, 0.161, -0.08], [0, Math.PI / 4, 0], [1, 1, 0.6]);
  k.cyl(0.02, 0.02, 0.004, '#f5f5f5', [-0.08, 0.1, -0.009], 12, [Math.PI / 2, 0, 0], true);
  Array.from({ length: 3 }).forEach((_, i) => k.box(0.04, 0.035, 0.003, '#ffe2a8', [-0.16 + i * 0.08, 0.035, -0.009], undefined, true));
  const books: [string, number][] = [['#ff7584', 0], ['#5aa0f2', 0.02], ['#f2c33c', 0.04]];
  books.forEach(([col, y]) => k.box(0.1, 0.018, 0.07, col, [0.16, 0.006 + y, 0.08], [0, y * 4, 0]));
  const cover = k.part([0.11, 0.07, 0.08], (p) => p.box(0.05, 0.004, 0.07, '#fdf6e8', [0.025, 0, 0]));
  const page = k.part([0.21, 0.07, 0.08], (p) => p.box(0.05, 0.004, 0.07, '#fdf6e8', [-0.025, 0, 0]));
  k.animate((t) => { const o = 0.4 + Math.sin(t * 0.8) * 0.4; cover.rotation.z = o; page.rotation.z = -o; });
  const letters = k.part([0.16, 0.16, 0.08], (p) => ring(5, 0.06).forEach((at, i) => p.box(0.012, 0.016, 0.003, ['#ff7584', '#5aa0f2', '#f2c33c', '#7ac943', '#ffffff'][i], at, undefined, true)));
  k.animate((t) => { letters.rotation.y = t * 0.6; letters.position.y = 0.16 + Math.sin(t * 1.2) * 0.02; });
  piece.tree(k, [0.22, 0.006, -0.16], 1.1);
  // The schoolyard (AX-D067): a path to the door, a flag in the wind, a bench, two pupils walking to class.
  k.box(0.05, 0.0015, 0.2, '#d8c9a8', [-0.08, 0.006, 0.09]);
  k.cyl(0.004, 0.005, 0.2, '#c8ccd2', [-0.25, 0.006, -0.02], 6);
  const flag = k.part([-0.25, 0.19, -0.02], (p) => p.box(0.05, 0.03, 0.003, '#f2c33c', [0.025, -0.03, 0]));
  k.animate((t) => { flag.rotation.y = Math.sin(t * 1.7) * 0.35; flag.scale.x = 0.9 + Math.sin(t * 3.1) * 0.1; });
  k.box(0.07, 0.01, 0.025, '#8a6a46', [0.0, 0.026, 0.16]);
  [-0.03, 0.03].forEach((dx) => k.box(0.006, 0.02, 0.02, '#5a4a3a', [dx, 0.006, 0.16]));
  piece.tree(k, [-0.24, 0.006, 0.15], 0.9, '#4c9a52');
  walker(k, '#5aa0f2', (u) => [-0.08 + Math.sin(u * TAU) * 0.012, 0.18 - (1 - Math.abs(u * 2 - 1)) * 0.17], 0.07, 0);
  walker(k, '#ff7584', (u) => [-0.06 + Math.sin(u * TAU) * 0.012, 0.18 - (1 - Math.abs(u * 2 - 1)) * 0.17], 0.07, 0.12);
};

/** Negocios: a storefront with columns and a growing signpost of bars. */
const negocios: Build = (k) => {
  k.box(0.56, 0.006, 0.44, '#59626e', [0, 0, 0]);
  k.box(0.3, 0.02, 0.16, '#d6dde6', [0, 0.006, -0.06]);
  Array.from({ length: 5 }).forEach((_, i) => k.cyl(0.012, 0.012, 0.12, '#eef2f6', [-0.12 + i * 0.06, 0.026, 0.0], 8));
  k.box(0.32, 0.02, 0.18, '#d6dde6', [0, 0.146, -0.06]);
  k.add(new THREE.ConeGeometry(0.2, 0.05, 3), '#a9bdd3', [0, 0.191, -0.06], [0, 0, 0], [1, 1, 0.5]);
  k.box(0.26, 0.11, 0.004, '#2a3442', [0, 0.026, -0.12]);
  k.box(0.06, 0.08, 0.003, '#ffe2a8', [0, 0.026, -0.117], undefined, true);
  const bars = [0, 1, 2, 3].map((i) => k.part([0.13 + i * 0.03, 0.006, 0.14], (p) => p.box(0.02, 0.1, 0.02, ['#a9bdd3', '#7f9cbf', '#5f82ad', '#e8c87a'][i], [0, 0, 0])));
  k.animate((t) => bars.forEach((b, i) => { b.scale.y = 0.3 + (Math.sin(t * 0.8 + i * 0.7) * 0.5 + 0.5) * (0.3 + i * 0.25); }));
  piece.person(k, [-0.12, 0.006, 0.12], '#2a3a50');
  piece.person(k, [-0.07, 0.006, 0.14], '#a9bdd3');
  // The street in front (AX-D067): a striped awning, lit shop windows, a cafe table, a planter, a courier.
  k.box(0.56, 0.0015, 0.05, '#3c434d', [0, 0.006, 0.2]);
  Array.from({ length: 6 }).forEach((_, i) => k.box(0.05, 0.004, 0.06, i % 2 ? '#f5f0e0' : '#1f6f8b', [-0.125 + i * 0.05, 0.118, 0.045], [0.35, 0, 0]));
  [-0.08, 0.08].forEach((x) => k.box(0.05, 0.04, 0.003, '#ffe2a8', [x, 0.05, -0.117], undefined, true));
  k.cyl(0.022, 0.022, 0.004, '#eef2f6', [-0.2, 0.04, 0.13], 10);
  k.cyl(0.004, 0.004, 0.034, '#2a2622', [-0.2, 0.006, 0.13], 5);
  piece.person(k, [-0.24, 0.006, 0.13], '#e8c87a');
  piece.person(k, [-0.16, 0.006, 0.13], '#7f9cbf');
  k.box(0.06, 0.03, 0.03, '#6b4a33', [0.23, 0.006, -0.02]);
  [-0.015, 0.015].forEach((dx) => piece.tree(k, [0.23 + dx, 0.036, -0.02], 0.5, '#4c9a52'));
  const courier = k.part([0, 0.006, 0], (p) => {
    piece.person(p, [0, 0, 0], '#ff7a1a');
    p.box(0.02, 0.016, 0.016, '#c9a36b', [0, 0.04, 0.014]);
  });
  k.animate((t) => {
    const u = (t * 0.06) % 1;
    const x = -0.26 + (1 - Math.abs(u * 2 - 1)) * 0.52;
    courier.position.set(x, 0.006 + Math.abs(Math.sin(t * 9)) * 0.004, 0.2);
    courier.rotation.y = u < 0.5 ? Math.PI / 2 : -Math.PI / 2;
  });
};

/** Campo: crop rows swaying in the wind, a windmill turning, a volcano on the horizon. */
const campo: Build = (k) => {
  k.cyl(0.38, 0.38, 0.006, '#7a6a3e', [0, 0, 0], 24);
  k.cone(0.12, 0.16, '#5a5048', [-0.18, 0.006, -0.2], 10);
  k.cone(0.03, 0.03, '#8a5a3a', [-0.18, 0.15, -0.2], 8);
  const smoke = k.part([-0.18, 0.2, -0.2], (p) => [0, 1, 2].forEach((i) => p.ball(0.018 + i * 0.006, '#d8d0c8', [i * 0.01, i * 0.025, 0])));
  k.animate((t) => { smoke.position.y = 0.2 + ((t * 0.02) % 0.04); smoke.rotation.y = t * 0.2; });
  const rows = Array.from({ length: 5 }, (_, r) => k.part([-0.05 + r * 0.06, 0.006, 0.06], (p) => {
    Array.from({ length: 6 }).forEach((__, i) => {
      p.cyl(0.003, 0.004, 0.06, '#7fa83a', [0, 0, -0.15 + i * 0.05], 4);
      p.ball(0.012, '#dde07a', [0, 0.065, -0.15 + i * 0.05]);
    });
  }));
  k.animate((t) => rows.forEach((g, r) => { g.rotation.x = Math.sin(t * 1.8 + r * 0.6) * 0.12; g.rotation.z = Math.sin(t * 1.3 + r) * 0.05; }));
  k.cyl(0.012, 0.02, 0.22, '#e8e0d0', [0.24, 0.006, -0.12], 6);
  const blades = k.part([0.24, 0.22, -0.1], (p) => [0, 1, 2, 3].forEach((i) => p.box(0.1, 0.012, 0.004, '#f5f0e6', [Math.cos((i * Math.PI) / 2) * 0.05, Math.sin((i * Math.PI) / 2) * 0.05, 0], [0, 0, (i * Math.PI) / 2])));
  k.animate((t) => { blades.rotation.z = t * 1.4; });
  k.box(0.07, 0.05, 0.05, '#b4573f', [0.22, 0.006, 0.2]);
  k.cone(0.055, 0.04, '#6b3a22', [0.22, 0.056, 0.2], 4, [0, Math.PI / 4, 0]);
  // A tractor working the edge of the field, back and forth (Omnis II: a farm ecosystem, not a picture).
  const tractor = k.part([0, 0.006, 0.24], (p) => {
    p.box(0.045, 0.022, 0.026, '#3fa34a', [0, 0.016, 0]);
    p.box(0.018, 0.022, 0.024, '#dfe8d0', [-0.008, 0.036, 0], undefined, true);
    p.cyl(0.014, 0.014, 0.008, '#1a1a1a', [-0.015, 0.014, 0.016], 10, [Math.PI / 2, 0, 0]);
    p.cyl(0.014, 0.014, 0.008, '#1a1a1a', [-0.015, 0.014, -0.016], 10, [Math.PI / 2, 0, 0]);
    p.cyl(0.008, 0.008, 0.006, '#1a1a1a', [0.017, 0.008, 0.015], 8, [Math.PI / 2, 0, 0]);
    p.cyl(0.008, 0.008, 0.006, '#1a1a1a', [0.017, 0.008, -0.015], 8, [Math.PI / 2, 0, 0]);
  });
  k.animate((t) => {
    const u = Math.sin(t * 0.35);
    tractor.position.x = -0.04 + u * 0.13;
    tractor.rotation.y = Math.cos(t * 0.35) >= 0 ? 0 : Math.PI;
  });
  // Cattle grazing by the barn: heads dip now and then.
  [[0.3, 0.06, 0.6], [0.29, -0.03, -0.9]].forEach(([x, z, rot], i) => {
    const cow = k.part([x, 0.006, z], (p) => {
      p.box(0.034, 0.018, 0.016, '#f2ece2', [0, 0.02, 0]);
      p.box(0.01, 0.006, 0.017, '#2a2622', [0.004, 0.026, 0]);
      [[-0.012, -0.006], [-0.012, 0.006], [0.012, -0.006], [0.012, 0.006]].forEach(([lx, lz]) => p.box(0.004, 0.012, 0.004, '#2a2622', [lx, 0.006, lz]));
    });
    cow.rotation.y = rot;
    const head = k.part([x + Math.cos(rot) * 0.022, 0.03, z - Math.sin(rot) * 0.022], (p) => p.box(0.012, 0.011, 0.011, '#e8e0d4', [0, 0, 0]));
    head.rotation.y = rot;
    k.animate((t) => {
      head.position.y = 0.03 - Math.max(0, Math.sin(t * 0.5 + i * 2)) * 0.014;
      cow.rotation.y = rot + Math.sin(t * 0.2 + i) * 0.1;
    });
  });
};

/** Barrio: a street of colourful colonial houses, a lamp lighting up, a tree. */
const barrio: Build = (k) => {
  k.box(0.6, 0.006, 0.46, '#8a7a66', [0, 0, 0]);
  k.box(0.6, 0.003, 0.1, '#6a5f54', [0, 0.006, 0.08]);
  const colors = ['#e58bea', '#f2c33c', '#5ab8e8', '#7ac943', '#ff8c4a'];
  colors.forEach((col, i) => piece.house(k, [-0.24 + i * 0.12, 0.006, -0.08], 0.1, 0.09 + (i % 2) * 0.03, col, '#a8553a'));
  const lamps = [-0.18, 0.06, 0.24].map((x) => {
    k.cyl(0.004, 0.005, 0.13, '#2a2622', [x, 0.006, 0.15], 5);
    return k.part([x, 0.14, 0.15], (p) => p.ball(0.014, '#ffd88a', [0, 0, 0], 0, true));
  });
  piece.tree(k, [-0.05, 0.006, 0.17], 1.2, '#4f9a58');
  piece.person(k, [0.13, 0.006, 0.09], '#e58bea');
  piece.person(k, [0.17, 0.006, 0.07], '#5ab8e8');
  // Neighbours going up and down the street (Omnis II: a neighbourhood with people in it).
  walker(k, '#f2c33c', (u) => [Math.sin(u * TAU) * 0.26, 0.06], 0.03);
  walker(k, '#7ac943', (u) => [-Math.sin(u * TAU) * 0.22, 0.1], 0.025, 0.3);
  const dog = k.part([0, 0.006, 0.12], (p) => {
    p.box(0.022, 0.01, 0.009, '#a8743a', [0, 0.012, 0]);
    p.box(0.009, 0.009, 0.008, '#a8743a', [0.014, 0.018, 0]);
    [[-0.008, -0.003], [-0.008, 0.003], [0.008, -0.003], [0.008, 0.003]].forEach(([x, z]) => p.box(0.003, 0.008, 0.003, '#6b4a2a', [x, 0.004, z]));
  });
  k.animate((t) => {
    const u = Math.sin(t * 0.4);
    dog.position.x = u * 0.2;
    dog.position.y = 0.006 + Math.abs(Math.sin(t * 12)) * 0.003;
    dog.rotation.y = Math.cos(t * 0.4) >= 0 ? 0 : Math.PI;
  });
};

/** Diáspora: a turning globe with arcs of light reaching the countries where family lives. */
const diaspora: Build = (k) => {
  k.cyl(0.18, 0.22, 0.03, '#2a3a3a', [0, 0, 0], 16);
  k.cyl(0.02, 0.03, 0.06, '#c8a85a', [0, 0.03, 0], 8);
  const globe = k.part([0, 0.25, 0], (p) => {
    p.ball(0.16, '#1d5f7a', [0, 0, 0], 2);
    const lands: [number, number, number][] = [[0.3, 1.9, 0.08], [0.1, 1.5, 0.05], [-0.4, 1.0, 0.07], [0.7, 0.2, 0.06], [0.5, 3.6, 0.09], [-0.2, 4.6, 0.05]];
    lands.forEach(([lat, lon, s]) => p.ball(s, '#4faf7a', [Math.cos(lat) * Math.cos(lon) * 0.13, Math.sin(lat) * 0.13, Math.cos(lat) * Math.sin(lon) * 0.13], 1));
    const home: P3 = [Math.cos(0.25) * Math.cos(1.7) * 0.165, Math.sin(0.25) * 0.165, Math.cos(0.25) * Math.sin(1.7) * 0.165];
    p.ball(0.01, '#d9a94a', home, 0);
    [[0.7, 0.3], [0.5, 3.5], [-0.3, 4.4], [0.9, 5.4]].forEach(([lat, lon]) => {
      const to = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).multiplyScalar(0.165);
      const from = new THREE.Vector3(...home);
      const mid = from.clone().add(to).multiplyScalar(0.5).normalize().multiplyScalar(0.26);
      const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      p.add(new THREE.TubeGeometry(curve, 16, 0.003, 4, false), '#ffd27a', [0, 0, 0], undefined, undefined, true);
      p.ball(0.007, '#e8d6a0', [to.x, to.y, to.z], 0);
    });
  });
  k.animate((t) => { globe.rotation.y = t * 0.3; });
  // A small plane crossing over the globe, and travellers with their suitcases (AX-D069).
  const plane = k.part([0, 0.32, 0], (p) => {
    p.box(0.05, 0.008, 0.008, '#f5f5f5', [0.22, -0.004, 0]);
    p.box(0.012, 0.003, 0.05, '#f5f5f5', [0.22, -0.0015, 0]);
    p.box(0.006, 0.012, 0.003, '#ff4a5a', [0.198, 0.002, 0]);
  });
  k.animate((t) => { plane.rotation.y = -t * 0.45; plane.position.y = 0.32 + Math.sin(t * 0.9) * 0.02; });
  [[0.24, 0.18, '#e86fa6', '#c9a36b'], [-0.22, 0.2, '#5aa0f2', '#3a4250']].forEach(([x, z, coat, bag]) => {
    piece.person(k, [x as number, 0, z as number], coat as string);
    k.box(0.018, 0.026, 0.01, bag as string, [(x as number) + 0.022, 0, z as number]);
  });
};

/** Espacio Violeta: a protected garden under a dome of light, lotus flowers opening. */
const violeta: Build = (k) => {
  k.cyl(0.36, 0.36, 0.006, '#3a2a4a', [0, 0, 0], 24);
  k.cyl(0.1, 0.1, 0.004, '#6a4a9a', [0, 0.006, 0], 20, undefined, true);
  const lotus = (at: P3, s: number, phase: number) => {
    const g = k.part(at, (p) => {
      Array.from({ length: 8 }).forEach((_, i) => {
        const a = (i / 8) * TAU;
        p.add(new THREE.SphereGeometry(0.03, 6, 4), i % 2 ? '#c59bff' : '#e8d4ff', [Math.cos(a) * 0.022, 0.02, Math.sin(a) * 0.022], [0, -a, 0.6], [0.5, 1, 0.3]);
      });
      p.ball(0.012, '#e8c45a', [0, 0.03, 0], 0);
    });
    g.scale.setScalar(s);
    k.animate((t) => { g.scale.setScalar(s * (0.85 + Math.sin(t * 0.9 + phase) * 0.15)); });
  };
  lotus([0, 0.01, 0], 1.3, 0);
  ring(5, 0.2, 0.006, 0.3).forEach((at, i) => lotus(at, 0.8, i));
  const dome = k.part([0, 0.006, 0], (p) => p.add(new THREE.SphereGeometry(0.33, 16, 8, 0, TAU, 0, Math.PI / 2), '#c59bff', [0, 0, 0], undefined, [1, 0.85, 1], true));
  dome.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = new THREE.MeshBasicMaterial({ color: '#c59bff', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  });
  k.animate((t) => { dome.rotation.y = t * 0.1; });
  [[-0.25, 0.15], [0.26, -0.1]].forEach(([x, z]) => piece.tree(k, [x, 0.006, z], 1, '#5a4a8a'));
};


/** December (AX-D069): lights, trees and lanterns in the worlds where people gather. */
const DECEMBER_DECOR: Partial<Record<string, Build>> = {
  mercadito: (k) => piece.xmasTree(k, [0.3, 0.006, 0.18], 1.1),
  community: (k) => piece.xmasTree(k, [0.08, 0.006, 0.26], 1.3),
  barrio: (k) => {
    piece.xmasTree(k, [-0.26, 0.006, 0.18], 1.1);
    piece.stringLights(k, [-0.28, 0.12, -0.03], [0.28, 0.12, -0.03], 16, 0.025);
  },
  sanctuary: (k) => [[-0.24, 0.16], [0.24, 0.16], [-0.12, 0.19], [0.12, 0.19]].forEach(([x, z]) => piece.lantern(k, [x, 0.006, z])),
};

export const DIORAMAS: Record<string, Build> = {
  mercadito, yavayago, services, work, community, sanctuary, animals, hogar,
  movilidad, salud, aprender, negocios, campo, barrio, diaspora, violeta,
};

/** A Blender world's metres in the case: its hexagon (circumradius 1) sits inside the pedestal's top. */
const WORLD_SCALE = 0.45;
/** Blender's axes to three.js: x stays, Blender y is three's -z, Blender z is three's y. */
const AXIS: Record<string, ['x' | 'y' | 'z', number]> = { x: ['x', 1], y: ['z', -1], z: ['y', 1] };
const SWAY_RATE = 1.5;
const BOB_RATE = 1.1;

/**
 * A world modelled in Blender (AX-D085, tools/3d/blender/worlds): each part's name says how it
 * moves (wkit.py): `body` and `lit` stand still, `spin_<axis>_<rate>` turns about its pivot,
 * `sway_<amp>` rocks, `bob_<amp>` floats, `orbit_<rate>` circles the world's centre, and
 * `december` (or `december_lit`) appears only in December (AX-D069).
 */
function packedWorld(k: Kit, model: PackedModel, season: Season): void {
  const S = WORLD_SCALE;
  const size: P3 = [S, S, S];
  Object.entries(model.parts).forEach(([name, part], n) => {
    const geo = decodePart(part, model.palette);
    const at: P3 = [part.pivot[0] * S, part.pivot[1] * S, part.pivot[2] * S];
    const [kind, a, b] = name.split('_');
    const draw = (p: Kit): void => {
      p.painted(geo, [0, 0, 0], [0, 0, 0], size, part.lit);
    };
    if (kind === 'december' && !season.december) return;
    if (kind === 'spin') {
      const [axis, sign] = AXIS[a] ?? AXIS.z;
      const rate = Number(b) * sign;
      const g = k.part(at, draw);
      k.animate((t) => { g.rotation[axis] = t * rate; });
      return;
    }
    if (kind === 'sway') {
      const g = k.part(at, draw);
      k.animate((t) => { g.rotation.y = Math.sin(t * SWAY_RATE + n) * Number(a); });
      return;
    }
    if (kind === 'bob') {
      const g = k.part(at, draw);
      k.animate((t) => { g.position.y = at[1] + Math.sin(t * BOB_RATE + n) * Number(a) * S; });
      return;
    }
    if (kind === 'orbit') {
      const rate = Number(a);
      const ring = k.part([0, 0, 0], (o) => { o.part(at, draw); });
      k.animate((t) => { ring.rotation.y = t * rate; });
      return;
    }
    k.painted(geo, at, [0, 0, 0], size, part.lit);
  });
}

/** Build one district's world: a group to place, and the animation to run. */
export function buildDiorama(id: string, season: Season = seasonAt(new Date())): { group: THREE.Group; animate: (t: number) => void } {
  const k = new Kit();
  const model = WORLD_MODELS[id];
  if (model) {
    packedWorld(k, model, season);
    // The Blender YavayaGo leaves its loop road clear for her: centre radius 0.633 m, surface at 0.056 m.
    if (id === 'yavayago') rideTheLoop(k, 0.633 * WORLD_SCALE, 0.056 * WORLD_SCALE);
    const group = k.finish();
    const anims = k.anims;
    return { group, animate: (t) => anims.forEach((f) => f(t)) };
  }
  (DIORAMAS[id] ?? community)(k);
  if (season.december) DECEMBER_DECOR[id]?.(k);
  const group = k.finish();
  const anims = k.anims;
  return { group, animate: (t) => anims.forEach((a) => a(t)) };
}
