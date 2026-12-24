import * as THREE from 'three';
import { SERIF, sheet, write } from '../ink';
import { between, ease, far, span, stand, type View } from '../motion';
import type { Build } from './types';

/**
 * A piece in a museum: the photo inside a thick block of glass, on dark stone,
 * with a small plate of metal. One lamp goes slowly over it.
 */
export const vitrina: Build = (kit, _faces, { words, photos, tint, seconds, aspect }) => {
  const scene = new THREE.Scene();
  const photo = photos[0] ?? sheet(1200, 1500, (pen, w, h) => {
    pen.fillStyle = tint.deep;
    pen.fillRect(0, 0, w, h);
    const end = write(pen, words.name, { x: w / 2, y: h * 0.24, width: w * 0.8, height: h * 0.4 }, { face: SERIF, weight: 640, size: h * 0.15, color: '#f8f0e2', rows: 3, leading: 1.02 });
    write(pen, words.line, { x: w / 2, y: end + h * 0.04, width: w * 0.74, height: h * 0.2 }, { face: SERIF, weight: 400, size: h * 0.05, color: tint.pale, rows: 3, leading: 1.2 });
  });
  const ratio = photo.width / photo.height;
  const h = Math.min(1.7, 1.75 / ratio);
  const w = h * ratio;
  const deep = 0.17;

  const dark = kit.skin('stone', { colors: ['#0d0e10', '#1a1b1f', '#6d655a'], repeat: [0.8, 0.6], bump: 0.15, rough: 0.22 });
  const floor = kit.solid(new THREE.PlaneGeometry(26, 16), kit.skin('stone', { colors: ['#101114', '#1b1c20', '#4d4842'], repeat: [3, 2.2], bump: 0.12, rough: 0.5 }), [0, 0, 0]);
  floor.rotation.x = -Math.PI / 2;
  const back = kit.solid(new THREE.PlaneGeometry(26, 14), kit.skin('plaster', { colors: [new THREE.Color(tint.deep).multiplyScalar(0.62).getStyle(), tint.deep], repeat: [2.4, 1.6], bump: 2.4, rough: 0.96 }), [0, 3.6, -2.6]);
  back.castShadow = false;
  const base = kit.box(Math.max(w * 0.8, 0.9) + 0.4, 0.62, 0.92, 0.015, dark, [0, 0.31, 0]);
  const metal = kit.metal(tint.metal, 0.24);
  const line = kit.box(Math.max(w * 0.8, 0.9) + 0.415, 0.016, 0.935, 0.004, metal, [0, 0.55, 0]);
  scene.add(floor, back, base, line);

  const block = new THREE.Group();
  block.position.set(0, 0.62, 0);
  const picture = kit.keep(new THREE.MeshPhysicalMaterial({ map: kit.print(photo), roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9 }));
  const front = kit.solid(new THREE.PlaneGeometry(w, h), picture, [0, h / 2 + 0.022, deep / 2 + 0.001]);
  // The edge of the glass: it gathers light, as thick glass does.
  const edge = kit.plain('#cfe3df', 0.05, { clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8, emissive: new THREE.Color('#9fc4bd'), emissiveIntensity: 0.1 });
  block.add(kit.box(w + 0.02, h + 0.02, deep, 0.008, edge, [0, h / 2 + 0.022, 0]), front, kit.box(w * 0.86, 0.026, deep + 0.07, 0.005, metal, [0, 0.012, 0]));
  scene.add(block);
  if (words.name && photos.length) {
    const plate = sheet(900, 200, (pen, pw, ph) => {
      pen.fillStyle = '#ffffff';
      pen.fillRect(0, 0, pw, ph);
      write(pen, words.name, { x: pw / 2, y: ph * 0.2, width: pw * 0.88, height: ph * 0.62 }, { face: SERIF, weight: 640, size: ph * 0.5, color: '#3b2f1c', rows: 1 });
    });
    const engraved = kit.metal(tint.metal, 0.34);
    engraved.map = kit.print(plate);
    // It lies in the dark under the lamp: a little light of its own, so that it can be read.
    engraved.emissive.set('#7a5c2a');
    engraved.emissiveMap = engraved.map;
    const own = kit.solid(new THREE.PlaneGeometry(0.62, 0.138), engraved, [0, 0.31, 0.4675]);
    scene.add(kit.box(0.64, 0.158, 0.012, 0.003, metal, [0, 0.31, 0.461]), own);
  }

  scene.environment = kit.room([
    { at: [-5, 3, 3], size: [1.2, 7], color: '#fff2de', power: 16 },
    { at: [5, 3, 2], size: [0.8, 7], color: '#eaf1ff', power: 10 },
    { at: [0, 7, 1], size: [6, 1.6], color: '#fff7ec', power: 6 },
  ], '#15161a', 0.7);
  scene.environmentIntensity = 0.62;

  const middle = 0.62 + h * 0.5;
  const upright = aspect <= 1.05;
  const whole = far(w * (upright ? 1.24 : 1.7), h + (upright ? 1.7 : 1.05), 28, aspect, 1.02);
  const start: View = stand([w * 0.18, middle + h * 0.12, 0], 42, 6, whole * 0.44, 28, { open: 0.028, sharp: [w * 0.2, middle + h * 0.1, 0.09] });
  const end: View = stand([0, middle - (upright ? 0.26 : 0.16), 0], -8, 4, whole, 28, { open: 0.02, sharp: [0, middle, 0.09] });
  const key = kit.spot('#fff0dc', 210, [-2.4, 4.8, 4.2], [0, middle, 0], 0.5, 0.9);
  // On the wall behind, so that the piece stands out from it.
  const wash = kit.spot(tint.pale, 120, [0, 5.2, 0.6], [0, 1.9, -2.6], 0.75, 1);
  const rim = kit.spot(tint.pale, 70, [3.4, 3.4, -1.6], [0, middle, 0], 0.7, 0.9);
  return {
    scene,
    act(t) {
      block.rotation.y = 0.26 - ease.glide(span(t, 0, seconds * 0.8)) * 0.34;
      // The lamp crosses the piece once.
      key.target.position.x = Math.sin((t / seconds) * Math.PI - Math.PI / 2) * 0.5;
      key.target.updateMatrixWorld();
    },
    view: (t) => {
      const go = between(start, end, ease.glide(span(t, 0, seconds * 0.62)));
      return { ...go, from: [go.from[0], go.from[1], go.from[2] * (1 - (t / seconds) * 0.04)] };
    },
    lamps: [{ light: key, size: 0.34 }, { light: rim, size: 0.3 }, { light: wash, size: 0.3 }],
    sky: { top: '#aab4c6', side: tint.main, power: 0.2 },
    reach: { at: new THREE.Vector3(0, 1.1, 0), far: 3.4 },
    foot: [0, 0.03, 0.47],
    grade: { exposure: 1.18, corners: 0.44 },
    dispose() { /* The kit keeps everything. */ },
  };
};
