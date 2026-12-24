import * as THREE from 'three';
import { SANS, SERIF, sheet, write } from '../ink';
import { between, drop, ease, far, span, type View } from '../motion';
import { plant, printed } from './common';
import type { Build } from './types';

/**
 * A table by a window, seen from above. One after the other, the photos fall
 * on the linen, and at the end a paper tag with the price.
 */
export const mesa: Build = (kit, _faces, { words, photos, tint, seconds, aspect }) => {
  const scene = new THREE.Scene();
  const upright = aspect <= 1.05;
  const table = kit.solid(new THREE.PlaneGeometry(15, 15), kit.skin('wood', { colors: ['#b08a6a', '#64432f'], repeat: [5, 5], bump: 1.6, rough: 0.55, size: 2048 }));
  table.rotation.x = -Math.PI / 2;
  const cloth = kit.solid(new THREE.PlaneGeometry(upright ? 1.5 : 2.6, upright ? 2.7 : 1.6, 60, 60), kit.skin('linen', { colors: [tint.pale, tint.main], repeat: upright ? [3, 5.4] : [5.2, 3.2], bump: 1.4, rough: 0.95, size: 2048 }));
  // Linen never lies quite flat.
  const folds = cloth.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < folds.count; i += 1) {
    const [x, y] = [folds.getX(i), folds.getY(i)];
    folds.setZ(i, 0.012 + 0.004 * Math.sin(x * 5 + y * 2) + 0.003 * Math.sin(y * 7 - x * 3) + 0.0015 * Math.sin(x * 19 + y * 11));
  }
  cloth.geometry.computeVertexNormals();
  cloth.rotation.x = -Math.PI / 2;
  cloth.rotation.z = 0.035;
  scene.add(table, cloth);

  /* Where each photo falls, by how many there are: x, z, how it lies, and its long side. */
  const PLACES: Record<number, readonly (readonly [number, number, number, number])[]> = upright
    ? { 1: [[0, -0.06, -0.02, 0.98]], 2: [[-0.1, -0.42, 0.06, 0.84], [0.1, 0.36, -0.05, 0.84]], 3: [[-0.13, -0.58, 0.07, 0.68], [0.14, -0.02, -0.06, 0.68], [-0.12, 0.5, 0.04, 0.68]], 4: [[-0.21, -0.52, 0.06, 0.62], [0.2, -0.22, -0.07, 0.62], [-0.2, 0.17, -0.04, 0.62], [0.2, 0.5, 0.05, 0.62]] }
    : { 1: [[-0.22, 0, -0.03, 1.0]], 2: [[-0.5, -0.05, 0.05, 0.84], [0.33, 0.03, -0.05, 0.84]], 3: [[-0.78, -0.05, 0.06, 0.74], [-0.02, 0.06, -0.05, 0.74], [0.7, -0.07, 0.04, 0.74]], 4: [[-0.82, -0.17, 0.06, 0.64], [-0.26, 0.15, -0.06, 0.64], [0.3, -0.14, 0.05, 0.64], [0.86, 0.12, -0.04, 0.64]] };
  const shown = photos.slice(0, 4);
  const places = PLACES[Math.max(1, shown.length)]!;
  const step = Math.min(0.75, (seconds * 0.42) / Math.max(1, shown.length));
  const falls: { thing: THREE.Object3D; at: number; x: number; z: number; turn: number; y: number; side: number; /** How far it reaches towards the bottom of the picture. */ low: number }[] = shown.map((photo, i) => {
    const thing = printed(kit, photo, places[i]![3]);
    scene.add(thing);
    return { thing, at: 0.35 + i * step, x: places[i]![0], z: places[i]![1], turn: places[i]![2], y: 0.024 + i * 0.0075, side: i % 2 ? 1 : -1, low: (places[i]![3] / 2) * (Math.min(1, photo.height / photo.width) + 0.16) };
  });

  const said = words.price || words.name;
  if (said) {
    const paper = sheet(760, 460, (pen, w, h) => {
      pen.fillStyle = '#e9dcc3';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = tint.deep;
      pen.lineWidth = 5;
      pen.strokeRect(24, 24, w - 48, h - 48);
      const small = words.price ? words.name : words.line;
      const end = write(pen, small, { x: w / 2, y: h * 0.14, width: w * 0.74, height: h * 0.28 }, { face: SERIF, weight: 600, size: h * 0.15, color: tint.deep, rows: 2, leading: 1.02 });
      write(pen, said, { x: w / 2, y: small ? Math.max(end + h * 0.03, h * 0.42) : h * 0.3, width: w * 0.8, height: h * 0.42 }, { face: SANS, weight: 800, size: h * 0.33, color: tint.deep, rows: words.price ? 1 : 2 });
    });
    const [w, h] = upright ? [0.46, 0.278] : [0.44, 0.266];
    const tag = new THREE.Group();
    const face = kit.solid(new THREE.PlaneGeometry(w, h), kit.keep(new THREE.MeshStandardMaterial({ map: kit.print(paper), roughness: 0.85 })), [0, 0.0052, 0]);
    face.rotation.x = -Math.PI / 2;
    face.castShadow = false;
    const eyelet = kit.solid(new THREE.TorusGeometry(0.012, 0.0035, 10, 28), kit.metal(tint.metal), [-w / 2 + 0.035, 0.007, 0]);
    eyelet.rotation.x = -Math.PI / 2;
    const cord = new THREE.CatmullRomCurve3([[-w / 2 + 0.035, 0.004, 0], [-w / 2 - 0.05, 0.012, 0.03], [-w / 2 - 0.13, 0.008, -0.04], [-w / 2 - 0.2, 0.01, 0.03], [-w / 2 - 0.27, 0.008, 0.0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    tag.add(kit.box(w, 0.0095, h, 0.002, kit.plain('#d9c9aa', 0.9)), face, eyelet, kit.solid(new THREE.TubeGeometry(cord, 60, 0.0042, 8), kit.plain('#efe6d3', 0.95)));
    scene.add(tag);
    const last = 0.35 + shown.length * step + 0.15;
    const [x, z] = upright ? [0.17, shown.length ? 0.86 : 0] : [shown.length === 1 ? 0.62 : 0.72, shown.length === 1 ? 0.18 : 0.52];
    falls.push({ thing: tag, at: last, x, z, turn: -0.11, y: 0.058, side: 1, low: 0.19 });
  }

  const shade = plant(kit, [[-1.5, 1.3, -0.5, 1.7, -0.9], [-1.7, 1.6, -1.3, 1.9, -1.5], [-1.2, 1.7, 0.4, 1.4, -0.5]], [-1.1, 0.2]);
  scene.add(...shade.meshes);
  scene.environment = kit.room([
    { at: [-6, 5, -3], size: [5, 5], color: '#fff3df', power: 6 },
    { at: [5, 6, 3], size: [4, 4], color: '#eaf0ff', power: 1.4 },
  ], tint.pale, 0.4);
  scene.environmentIntensity = 0.42;

  const reachHigh = upright ? 2.28 : 1.46;
  const height = far(upright ? 1.26 : 2.3, reachHigh, 26, aspect, 1.0);
  const from: View = { from: [-0.28, height * 0.52, 0.75], to: [-0.06, 0, -0.18], fov: 26, open: 0.018, sharp: [0, 0.02, -0.12], roll: -5 };
  const to: View = { from: [0.02, height, 0.24], to: [0, 0, upright ? 0.12 : 0.05], fov: 26, open: 0.01 };
  return {
    scene,
    act(t) {
      shade.blow(t);
      falls.forEach(({ thing, at, x, z, turn, y, side }) => {
        const part = span(t, at, at + 0.62);
        const up = drop(part);
        thing.visible = t >= at;
        thing.position.set(x + up * side * 0.12, y + up * 1.05, z);
        thing.rotation.set(up * 0.22, turn + up * side * 0.5, up * side * 0.2);
      });
    },
    view: (t) => {
      const go = between(from, to, ease.glide(span(t, 0, seconds * 0.7)));
      return { ...go, from: [go.from[0], go.from[1] * (1 - (t / seconds) * 0.035), go.from[2]] };
    },
    lamps: [{ light: kit.sun('#fff0d8', 4.4, [-3.6, 4.2, -2.2], [0, 0, 0]), size: 0.13 }],
    sky: { top: '#e4ecfa', side: '#f6eadb', power: 0.8 },
    reach: { at: new THREE.Vector3(0, 0.2, 0), far: 2.3 },
    foot: [0, 0.05, Math.max(...falls.map(({ z, low }) => z + low), 0.2)],
    grade: { exposure: 1, corners: 0.3 },
    cues: falls.map(({ at }) => ({ at: at + 0.38, what: 'paper' as const })),
    dispose() { /* The kit keeps everything. */ },
  };
};
