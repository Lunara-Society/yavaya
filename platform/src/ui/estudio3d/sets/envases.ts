import * as THREE from 'three';
import { SANS, SERIF, cover, sheet, write } from '../ink';
import { between, chance, drop, ease, far, span, stand, type View } from '../motion';
import type { Kit } from '../matter';
import type { Order, Build } from './types';
import { plant } from './common';

/**
 * What people make and sell: a bag of coffee, a jar, a bottle, a box, each with
 * a label drawn for them from their name and their photo. On a table, by a
 * window.
 */

/** A label that looks like one: a frame, the photo or a mark in its middle, the name, and what it is. */
function label({ words, photos, tint }: Order, w: number, h: number, dark: boolean): HTMLCanvasElement {
  const [ground, ink] = dark ? [tint.deep, '#f7efe0'] : ['#f5ecdc', tint.deep];
  return sheet(w, h, (pen) => {
    const m = Math.min(w, h);
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = dark ? tint.pale : tint.main;
    pen.lineWidth = m * 0.008;
    pen.strokeRect(m * 0.045, m * 0.045, w - m * 0.09, h - m * 0.09);
    pen.lineWidth = m * 0.003;
    pen.strokeRect(m * 0.064, m * 0.064, w - m * 0.128, h - m * 0.128);
    const photo = photos[0];
    const tall = h > w * 0.95;
    let y = h * (photo ? 0.1 : tall ? 0.24 : 0.27);
    if (photo) {
      const [pw, ph] = tall ? [w * 0.74, h * 0.42] : [w * 0.31, h * 0.76];
      const [px, py] = tall ? [(w - pw) / 2, h * 0.1] : [w * 0.155, h * 0.12];
      pen.save();
      pen.beginPath();
      pen.roundRect(px, py, pw, ph, tall ? [pw / 2, pw / 2, m * 0.01, m * 0.01] : m * 0.01);
      pen.clip();
      cover(pen, photo, px, py, pw, ph);
      pen.restore();
      y = tall ? py + ph + h * 0.035 : h * 0.17;
    }
    const [x, room] = photo && !tall ? [w * 0.665, w * 0.34] : [w / 2, w * 0.76];
    const end = write(pen, words.name, { x, y, width: room, height: h * (photo && tall ? 0.24 : 0.42) }, { face: SERIF, weight: 640, size: m * (photo && tall ? 0.13 : 0.2), color: ink, rows: 3, leading: 1.02 });
    pen.fillStyle = dark ? tint.pale : tint.main;
    pen.fillRect(x - m * 0.07, end + h * 0.018, m * 0.14, m * 0.007);
    write(pen, words.line, { x, y: end + h * 0.045, width: room, height: Math.max(h * 0.05, h * 0.92 - end - h * 0.045) }, { face: SANS, weight: 600, size: m * 0.058, color: ink, rows: 3, leading: 1.25 });
  });
}

type Thing = { thing: THREE.Group; high: number; wide: number };

/** A bag with folded sides: round where it is full, flat where it closes. */
function bag(kit: Kit, order: Order): Thing {
  const [w, h, d] = [0.86, 1.42, 0.46];
  const [around, up] = [96, 80];
  const surface = (u: number, v: number): THREE.Vector3 => {
    // Full below, closing towards the top, where the two faces meet.
    const close = v < 0.68 ? 1 : 1 - ease.travel((v - 0.68) / 0.24) * 0.985;
    const base = 1 - 0.05 * Math.exp(-v * 22);
    const [hw, hd] = [(w / 2) * base * (1 + (1 - close) * 0.045), (d / 2) * close * base];
    const a = u * Math.PI * 2;
    const power = 0.34 + (1 - close) * 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const x = Math.sign(c) * Math.abs(c) ** power * hw;
    let z = Math.sign(s) * Math.abs(s) ** power * hd;
    // The coffee inside pushes the faces out, and leaves small dents.
    const belly = Math.sin(Math.PI * Math.min(1, v / 0.8)) * (1 - (x / hw) ** 2);
    z += Math.sign(s) * belly * 0.035 * close + Math.sin(x * 19 + v * 8) * Math.sin(v * 23 + x * 7) * 0.004 * close;
    return new THREE.Vector3(x, v * h, z);
  };
  const points: number[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= up; j += 1) for (let i = 0; i <= around; i += 1) { const p = surface(i / around, j / up); points.push(p.x, p.y, p.z); }
  for (let j = 0; j < up; j += 1) for (let i = 0; i < around; i += 1) { const [a, b] = [j * (around + 1) + i, (j + 1) * (around + 1) + i]; faces.push(a, b, a + 1, a + 1, b, b + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap((_, i) => (i % 3 === 0 ? [points[i]! / w + 0.5, points[i + 1]! / h] : [])), 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const paper = kit.skin('kraft', { colors: [order.tint.deep, new THREE.Color(order.tint.deep).multiplyScalar(0.8).getStyle(), new THREE.Color(order.tint.deep).lerp(new THREE.Color(order.tint.main), 0.16).getStyle()], repeat: [1, 1.6], bump: 0.3, rough: 0.62 });
  paper.side = THREE.DoubleSide;
  const thing = new THREE.Group();
  thing.add(kit.solid(geometry, paper));
  // The top is folded over and held by a strip of metal.
  thing.add(kit.box(w * 1.045, 0.1, 0.03, 0.008, paper, [0, h * 0.965, 0]), kit.box(w * 1.09, 0.028, 0.044, 0.006, kit.metal(order.tint.metal, 0.3), [0, h * 0.955, 0]));
  // The label follows the face.
  const [lw, lh] = [w * 0.76, h * 0.56];
  const print = new THREE.PlaneGeometry(lw, lh, 40, 40);
  const at = print.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i += 1) {
    const [x, y] = [at.getX(i), at.getY(i) + h * 0.385];
    const [v, hw] = [y / h, w / 2];
    const belly = Math.sin(Math.PI * Math.min(1, v / 0.8)) * (1 - (x / hw) ** 2);
    const face = Math.sqrt(Math.max(0, 1 - Math.abs(x / hw) ** (2 / 0.34))) ** 0.34 * (d / 2);
    at.setXYZ(i, x, y, face + belly * 0.035 + Math.sin(x * 19 + v * 8) * Math.sin(v * 23 + x * 7) * 0.004 + 0.0045);
  }
  print.computeVertexNormals();
  const own = kit.solid(print, kit.keep(new THREE.MeshPhysicalMaterial({ map: kit.print(label(order, 1100, 1100 * (lh / lw), false)), roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.5 })));
  own.castShadow = false;
  thing.add(own);
  return { thing, high: h, wide: w };
}

const turned = (kit: Kit, profile: readonly (readonly [number, number])[], material: THREE.Material): THREE.Mesh => kit.solid(new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(140).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 96), material);
/** A label that goes around something round. */
const around = (kit: Kit, order: Order, r: number, high: number, y: number, part: number, dark: boolean): THREE.Mesh => {
  const angle = Math.PI * 2 * part;
  const wide = r * angle;
  const mesh = kit.solid(new THREE.CylinderGeometry(r + 0.0035, r + 0.0035, high, 72, 1, true, -angle / 2, angle), kit.keep(new THREE.MeshPhysicalMaterial({ map: kit.print(label(order, 1300, 1300 * (high / wide), dark)), roughness: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.4 })), [0, y, 0]);
  mesh.castShadow = false;
  return mesh;
};

function jar(kit: Kit, order: Order): Thing {
  const [r, h] = [0.44, 0.94];
  const thing = new THREE.Group();
  // What is inside glows a little where the light goes through it: honey, jam, sauce.
  const inside = kit.plain(order.tint.fill, 0.32, { emissive: new THREE.Color(order.tint.fill), emissiveIntensity: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.2 });
  thing.add(turned(kit, [[0, 0], [r * 0.8, 0], [r * 0.955, 0.035], [r, 0.1], [r, 0.3], [r, 0.55], [r, 0.72], [r * 0.95, 0.8], [r * 0.82, 0.86], [r * 0.8, 0.9]], inside));
  const lid = kit.metal(order.tint.metal, 0.28);
  thing.add(kit.solid(new THREE.CylinderGeometry(r * 0.87, r * 0.87, 0.14, 96), lid, [0, 0.945, 0]), kit.solid(new THREE.TorusGeometry(r * 0.86, 0.014, 12, 96).rotateX(Math.PI / 2), lid, [0, 1.012, 0]), kit.solid(new THREE.TorusGeometry(r * 0.875, 0.012, 12, 96).rotateX(Math.PI / 2), lid, [0, 0.882, 0]));
  thing.add(around(kit, order, r, 0.5, 0.41, 0.46, false));
  return { thing, high: h + 0.08, wide: r * 2 };
}

function bottle(kit: Kit, order: Order): Thing {
  const r = 0.33;
  const thing = new THREE.Group();
  const glass = kit.plain(new THREE.Color(order.tint.deep).multiplyScalar(0.55), 0.06, { clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7, specularIntensity: 1 });
  thing.add(turned(kit, [[0, 0.02], [r * 0.7, 0], [r * 0.95, 0.03], [r, 0.09], [r, 0.4], [r, 0.8], [r * 0.985, 0.92], [r * 0.8, 1.04], [r * 0.46, 1.15], [r * 0.35, 1.26], [r * 0.335, 1.42], [r * 0.335, 1.55]], glass));
  const cap = kit.metal(order.tint.metal, 0.3);
  thing.add(kit.solid(new THREE.CylinderGeometry(r * 0.385, r * 0.4, 0.27, 64), cap, [0, 1.5, 0]), kit.solid(new THREE.TorusGeometry(r * 0.4, 0.008, 10, 64).rotateX(Math.PI / 2), cap, [0, 1.372, 0]));
  thing.add(around(kit, order, r, 0.6, 0.46, 0.47, false));
  return { thing, high: 1.64, wide: r * 2.2 };
}

/** The table they stand on, the wall behind, and the plant that shades them. */
const table = (make: (kit: Kit, order: Order) => Thing): Build => (kit, _faces, order) => {
  const { tint, seconds, aspect } = order;
  const scene = new THREE.Scene();
  const wall = kit.solid(new THREE.PlaneGeometry(30, 17), kit.skin('plaster', { colors: [tint.main, tint.pale], repeat: [4.9, 3], bump: 3, rough: 0.95, size: 2048 }), [0, 0.4, -1.5]);
  wall.castShadow = false;
  const top = kit.box(26, 0.14, 2.7, 0.02, kit.skin('wood', { colors: ['#b98a68', '#6a4430'], repeat: [7.4, 1], bump: 1.4, rough: 0.46, size: 2048 }), [0, -0.07, 0.3]);
  scene.add(wall, top);
  const { thing, high, wide } = make(kit, order);
  scene.add(thing);

  const beans: THREE.InstancedMesh[] = [];
  if (make === bag) {
    // Coffee beans, each lying its own way: an egg with a groove.
    const bean = kit.keep(new THREE.SphereGeometry(0.034, 28, 20));
    const at = bean.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i += 1) { const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]; const groove = Math.max(0, z) * Math.exp(-((x / 0.0052) ** 2)) * 0.55; at.setXYZ(i, x * 0.72, y, (z > 0 ? z * 0.45 : z * 0.62) - groove); }
    bean.computeVertexNormals();
    const many = new THREE.InstancedMesh(bean, kit.plain('#3a1f12', 0.34, { clearcoat: 0.35, clearcoatRoughness: 0.35 }), 74);
    const [spot, spin, one] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)];
    for (let i = 0; i < 74; i += 1) {
      const [turn, out] = [chance(i) * Math.PI * 2, 0.06 + chance(i + 0.4) ** 0.8 * 0.36];
      const pile = Math.max(0, 0.2 - out) * 0.35 * chance(i + 0.9);
      spot.compose(new THREE.Vector3(0.62 + Math.cos(turn) * out * 1.25, 0.017 + pile, 0.52 + Math.sin(turn) * out * 0.75), spin.setFromEuler(new THREE.Euler((chance(i + 0.2) > 0.5 ? -1 : 1) * (Math.PI / 2) + (chance(i + 0.6) - 0.5) * 0.7, 0, chance(i + 0.7) * 6.3)), one);
      many.setMatrixAt(i, spot);
    }
    many.castShadow = true;
    many.receiveShadow = true;
    scene.add(many);
    beans.push(many);
  }

  const shade = plant(kit, [[-2.0, 1.7, 2.3, 2.0, 0.4], [-2.8, 2.6, 2.0, 2.3, -0.4], [-1.4, 3.3, 2.6, 1.8, 1.3]]);
  scene.add(...shade.meshes);
  scene.environment = kit.room([
    { at: [-5, 3, 4], size: [2.6, 6], color: '#fff1da', power: 13 },
    { at: [5, 2, 3], size: [1.3, 6], color: '#f4f6ff', power: 5 },
    { at: [0, 7, 1], size: [7, 3], color: '#f3f6ff', power: 3 },
    { at: [0, -5, 4], size: [9, 5], color: '#a37b58', power: 0.9 },
  ], tint.pale, 0.28);
  scene.environmentIntensity = 0.55;

  const upright = aspect <= 1.05;
  const whole = far(wide * (upright ? 1.55 : 2.4), high * (upright ? 1.5 : 1.35), 28, aspect, 1);
  const start: View = stand([0, high * 0.62, 0], -38, 12, whole * 0.5, 28, { open: 0.03, sharp: [0, high * 0.45, wide * 0.36] });
  const end: View = stand([0, high * (upright ? 0.43 : 0.5), 0], 11, 7, whole, 28, { open: 0.022, sharp: [0, high * 0.45, wide * 0.4] });
  return {
    scene,
    act(t) {
      shade.blow(t);
      const come = span(t, 0.1, 0.72);
      thing.position.y = drop(come) * 1.3;
      thing.rotation.y = -0.5 + ease.glide(span(t, 0.1, seconds * 0.7)) * 0.62 + (t / seconds) * 0.05;
    },
    view: (t) => {
      const go = between(start, end, ease.glide(span(t, 0.35, seconds * 0.64)));
      return { ...go, from: [go.from[0] + (t / seconds) * 0.08, go.from[1], go.from[2] * (1 - (t / seconds) * 0.03)] };
    },
    lamps: [{ light: kit.sun('#fff0d6', 4.5, [-4.4, 4.7, 4.4], [0, 0.6, 0]), size: 0.17 }],
    sky: { top: '#dfe8f7', side: '#f6ecdf', power: 0.66 },
    reach: { at: new THREE.Vector3(0, 0.9, 0), far: 3.2 },
    foot: [0, 0, wide * 0.4],
    grade: { exposure: 1, corners: 0.36 },
    cues: [{ at: 0.48, what: make === bag ? 'paper' : 'thud' }, { at: 0.72, what: 'thud' }],
    dispose() { beans.forEach((mesh) => mesh.dispose()); },
  };
};
export const cafe = table(bag);
export const frasco = table(jar);
export const botella = table(bottle);
