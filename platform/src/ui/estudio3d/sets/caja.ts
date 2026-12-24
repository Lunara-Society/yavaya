import * as THREE from 'three';
import { SANS, SERIF, cover, sheet, write } from '../ink';
import { between, drop, ease, far, mix, span, stand, type View } from '../motion';
import { plant } from './common';
import type { Build } from './types';

/**
 * A parcel arrives: it falls on the table, its four flaps open, and what was
 * announced comes out of it on a card and turns to whoever is looking.
 */
export const caja: Build = (kit, _faces, { words, photos, tint, seconds, aspect }) => {
  const scene = new THREE.Scene();
  const [W, H, D] = [1.2, 0.72, 0.82];
  const wall = 0.018;
  const wallBack = kit.solid(new THREE.PlaneGeometry(30, 17), kit.skin('plaster', { colors: [tint.main, tint.pale], repeat: [4.9, 3], bump: 3, rough: 0.95, size: 2048 }), [0, 0.4, -1.7]);
  wallBack.castShadow = false;
  scene.add(wallBack, kit.box(26, 0.14, 3.2, 0.02, kit.skin('wood', { colors: ['#b98a68', '#6a4430'], repeat: [7.4, 1.1], bump: 1.4, rough: 0.46, size: 2048 }), [0, -0.07, 0.2]));

  const board = kit.skin('kraft', { colors: ['#b98d5f', '#a1764b', '#7a5633'], repeat: [1.4, 1.4], bump: 0.5, rough: 0.86 });
  const parcel = new THREE.Group();
  parcel.add(kit.box(W, wall, D, 0, board, [0, wall / 2, 0]), kit.box(W, H, wall, 0, board, [0, H / 2, D / 2 - wall / 2]), kit.box(W, H, wall, 0, board, [0, H / 2, -D / 2 + wall / 2]), kit.box(wall, H, D, 0, board, [W / 2 - wall / 2, H / 2, 0]), kit.box(wall, H, D, 0, board, [-W / 2 + wall / 2, H / 2, 0]));
  const mark = sheet(1200, 720, (pen, w, h) => {
    const end = write(pen, words.name, { x: w / 2, y: h * 0.36, width: w * 0.76, height: h * 0.42 }, { face: SERIF, weight: 640, size: h * 0.22, color: '#3a2415', rows: 2, leading: 1.02 });
    write(pen, words.contact, { x: w / 2, y: end + h * 0.06, width: w * 0.7, height: h * 0.12 }, { face: SANS, weight: 700, size: h * 0.075, color: '#3a2415', rows: 1 });
  });
  const inked = kit.solid(new THREE.PlaneGeometry(W * 0.96, H * 0.96), kit.keep(new THREE.MeshStandardMaterial({ map: kit.print(mark), transparent: true, roughness: 0.9 })), [0, H / 2, D / 2 + 0.001]);
  inked.castShadow = false;
  parcel.add(inked);
  const flaps = ([[0, D / 2, 'x', 1, W, D / 2], [0, -D / 2, 'x', -1, W, D / 2], [W / 2, 0, 'z', -1, W / 2 - 0.05, D - 0.03], [-W / 2, 0, 'z', 1, W / 2 - 0.05, D - 0.03]] as const).map(([x, z, axis, way, w, d], i) => {
    const hinge = new THREE.Group();
    hinge.position.set(x, H + (i < 2 ? wall * 1.2 : 0), z);
    hinge.add(kit.box(w - 0.006, wall * 0.8, d - 0.006, 0, board, axis === 'x' ? [0, 0, (-way * d) / 2] : [(way * w) / 2, 0, 0]));
    parcel.add(hinge);
    // The front one opens all the way: it would hide what comes out.
    return { hinge, axis, way, late: i < 2 ? 0 : 0.16, wide: [3.42, 2.0, 2.45, 2.45][i]! };
  });
  scene.add(parcel);

  const photo = photos[0];
  const ratio = photo ? Math.max(0.7, Math.min(1.4, photo.width / photo.height)) : 0.8;
  const cw = Math.min(W * 0.84, 0.98);
  const ch = cw / ratio;
  const shown = sheet(1200, 1200 / ratio, (pen, w, h) => {
    pen.fillStyle = '#f7f1e6';
    pen.fillRect(0, 0, w, h);
    const m = w * 0.04;
    if (photo) cover(pen, photo, m, m, w - m * 2, h - m * 2);
    else {
      const end = write(pen, words.name, { x: w / 2, y: h * 0.18, width: w * 0.8, height: h * 0.4 }, { face: SERIF, weight: 640, size: w * 0.17, color: tint.deep, rows: 3, leading: 1.02 });
      write(pen, words.price || words.line, { x: w / 2, y: Math.max(end + h * 0.05, h * 0.6), width: w * 0.8, height: h * 0.22 }, { face: SANS, weight: 800, size: w * 0.13, color: tint.main, rows: 2 });
    }
  });
  const card = new THREE.Group();
  const print = kit.solid(new THREE.PlaneGeometry(cw, ch), kit.keep(new THREE.MeshPhysicalMaterial({ map: kit.print(shown), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.25 })), [0, ch / 2, 0.0125]);
  print.castShadow = false;
  card.add(kit.box(cw + 0.012, ch + 0.012, 0.022, 0.006, kit.plain('#f2eadb', 0.7), [0, ch / 2, 0]), print);
  scene.add(card);

  const shade = plant(kit, [[-2.0, 1.9, 2.4, 2.0, 0.4], [-2.8, 2.7, 2.1, 2.3, -0.4], [-1.4, 3.4, 2.7, 1.8, 1.3]]);
  scene.add(...shade.meshes);
  scene.environment = kit.room([
    { at: [-5, 4, 4], size: [4, 5], color: '#fff1da', power: 7 },
    { at: [5, 2, 4], size: [2, 6], color: '#f4f6ff', power: 2.4 },
    { at: [0, 7, 1], size: [7, 4], color: '#f3f6ff', power: 2.4 },
  ], tint.pale, 0.36);
  scene.environmentIntensity = 0.5;

  const top = H + ch * 0.95;
  const upright = aspect <= 1.05;
  const whole = far(W * (upright ? 1.36 : 2.3), top * (upright ? 1.4 : 1.24), 28, aspect, 1);
  const start: View = stand([0, H * 0.62, 0], -36, 27, whole * 0.72, 28, { open: 0.02, sharp: [0, H * 0.6, D / 2] });
  const end: View = stand([0, top * (upright ? 0.46 : 0.51), 0], 8, 9, whole, 28, { open: 0.018, sharp: [0, H + ch * 0.4, 0.05] });
  const opens = 0.95;
  return {
    scene,
    act(t) {
      shade.blow(t);
      const up = drop(span(t, 0.05, 0.62));
      parcel.position.y = up * 1.6;
      parcel.rotation.set(up * 0.12, 0, up * -0.16);
      flaps.forEach(({ hinge, axis, way, late, wide }) => {
        const angle = ease.settle(span(t, opens + late, opens + 0.8 + late)) * wide * way;
        hinge.rotation.set(axis === 'x' ? angle : 0, 0, axis === 'z' ? angle : 0);
      });
      const rise = ease.glide(span(t, opens + 0.45, opens + 2.1));
      card.visible = t > opens;
      card.position.set(0, mix(0.03, H - ch * 0.06, rise), 0);
      card.rotation.y = (1 - rise) * 0.5 - 0.06 + (t / seconds) * 0.14;
      card.scale.setScalar(Math.min(1, (H - 0.05) / ch) + (1 - Math.min(1, (H - 0.05) / ch)) * rise);
    },
    view: (t) => {
      const go = between(start, end, ease.glide(span(t, opens * 0.6, Math.max(opens + 2.2, seconds * 0.62))));
      return { ...go, from: [go.from[0] + (t / seconds) * 0.07, go.from[1], go.from[2] * (1 - (t / seconds) * 0.03)] };
    },
    lamps: [{ light: kit.sun('#fff0d6', 4.4, [-4.2, 5.2, 4.2], [0, 0.6, 0]), size: 0.17 }],
    sky: { top: '#dfe8f7', side: '#f6ecdf', power: 0.7 },
    reach: { at: new THREE.Vector3(0, 0.9, 0), far: 3.3 },
    foot: [0, 0, D / 2],
    grade: { exposure: 1, corners: 0.34 },
    cues: [{ at: 0.4, what: 'thud' }, { at: opens + 0.12, what: 'board' }, { at: opens + 0.3, what: 'board' }],
    dispose() { /* The kit keeps everything. */ },
  };
};
