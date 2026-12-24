import * as THREE from 'three';
import { lines, solidLine, writable } from '../letters';
import { between, chance, ease, far, span, stand, type View } from '../motion';
import { plant } from './common';
import type { Build } from './types';

/**
 * The name, in solid letters on a shelf, before a plastered wall in the
 * afternoon. A plant that is not seen moves in front of the sun, and its
 * shadow goes over the wall. With a photo, it leans on the wall in a frame.
 */
const HIGH = 0.34;

export const letras: Build = (kit, faces, { words, photos, tint, seconds, aspect }) => {
  const upright = aspect <= 1.05;
  const scene = new THREE.Scene();
  // In capitals: a "p" or a "g" cannot stand on a shelf.
  const name = writable(faces, 'serif', words.name.toLocaleUpperCase('es')) || 'YAVAYA';
  const rows = lines(name, upright ? 4 : 2, 7);
  const made = rows.map((row) => solidLine(faces, 'serif', row, HIGH, HIGH * 0.42, HIGH * 0.035));
  const photo = photos[0];
  // As wide as the picture lets it be, and never so tall that it leaves it.
  const [wide, tall] = upright ? [1.72, 1.9] : [3.5, 1.5];
  const widest = Math.max(...made.map((row) => row.wide));
  const scale = Math.min(wide / widest, tall / (rows.length * HIGH * 1.4), 2.4);
  const pitch = HIGH * (/[ÁÉÍÓÚÜÑ]/.test(name) ? 1.5 : 1.3);

  const wall = kit.skin('plaster', { colors: [tint.main, tint.pale], repeat: [4.8, 3], bump: 3, rough: 0.94, size: 2048 });
  const back = kit.solid(new THREE.PlaneGeometry(28, 17), wall, [0, 0.6, -0.62]);
  back.castShadow = false;
  const shelf = kit.box(28, 0.16, 1.7, 0.012, kit.skin('wood', { colors: ['#b98a68', '#6a4430'], repeat: [10, 1], bump: 1.2, rough: 0.5, size: 2048 }), [0, -0.08, 0.23]);
  scene.add(back, shelf);

  const metal = kit.metal(tint.metal);
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const stood: { mesh: THREE.Mesh; at: number; y: number; lean: number }[] = [];
  made.forEach((row, r) => {
    const y = (rows.length - 1 - r) * pitch;
    row.letters.forEach((letter, i) => {
      const mesh = kit.solid(letter.geometry, metal, [letter.x - row.wide / 2, y, -HIGH * 0.2]);
      group.add(mesh);
      stood.push({ mesh, at: 0.25 + r * 0.22 + i * 0.055, y, lean: (chance(r * 31 + i) - 0.5) * 0.5 });
    });
    // What the upper rows stand on: a thin bar of the same metal.
    if (y > 0) group.add(kit.box(row.wide + HIGH * 0.5, HIGH * 0.045, HIGH * 0.42, HIGH * 0.012, metal, [0, y - HIGH * 0.034, 0]));
  });
  scene.add(group);

  const high = ((rows.length - 1) * pitch + HIGH) * scale;
  if (photo) {
    const ratio = photo.width / photo.height;
    const h = Math.min(1.15, (upright ? 1.5 : 1.2) / ratio);
    const w = h * ratio;
    const frame = new THREE.Group();
    frame.add(kit.box(w + 0.14, h + 0.14, 0.045, 0.008, kit.skin('wood', { colors: ['#5b3a24', '#24130a'], repeat: [1, 0.25], bump: 0.8, rough: 0.42 })));
    frame.add(kit.solid(new THREE.PlaneGeometry(w + 0.085, h + 0.085), kit.plain('#f4efe4', 0.9), [0, 0, 0.0235]));
    frame.add(kit.solid(new THREE.PlaneGeometry(w, h), kit.keep(new THREE.MeshPhysicalMaterial({ map: kit.print(photo), roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.2 })), [0, 0, 0.0245]));
    frame.position.set(0, high + 0.12 + (h + 0.14) / 2, -0.44);
    frame.rotation.x = -0.05;
    scene.add(frame, kit.box(w * 0.7 + 0.4, 0.05, 0.3, 0.008, shelf.material as THREE.Material, [0, high + 0.075, -0.47]));
  }

  const shade = plant(kit, [[-1.9, 1.5, 2.6, 1.9, 0.5], [-2.7, 2.4, 2.3, 2.2, -0.35], [-1.3, 3.1, 2.9, 1.7, 1.3], [-3.3, 1.2, 1.9, 1.8, 0.1]]);
  scene.add(...shade.meshes);

  scene.environment = kit.room([
    { at: [-5, 4, 6], size: [4, 6], color: '#fff1da', power: 9 },
    { at: [4.5, 1.5, 6], size: [1.6, 7], color: '#fff6ea', power: 4 },
    { at: [0.8, 1, 7], size: [6, 4], color: '#ffefdc', power: 3 },
    { at: [0, -5, 4], size: [9, 5], color: '#a37b58', power: 1.2 },
    { at: [0, 7, 1], size: [9, 4], color: '#f3f6ff', power: 3 },
  ], tint.pale, 0.42);
  scene.environmentIntensity = 0.5;

  const middle = (high + (photo ? 1.35 : 0)) * 0.5;
  const all = photo ? high + 1.4 : high;
  const back2 = far(widest * scale, all, 30, aspect, upright ? 1.16 : photo ? 1.3 : 1.75);
  const near: View = stand([-0.3 * widest * scale, HIGH * 0.5 * scale, 0], -34, 6, back2 * 0.34, 30, { open: 0.022, sharp: [-0.36 * widest * scale, HIGH * 0.5 * scale, HIGH * 0.2] });
  const end: View = stand([0, middle + (upright ? 0.2 : 0.04), 0], 6, 4, back2, 30, { open: 0.012, sharp: [0, high * 0.5, 0.05] });

  return {
    scene,
    act(t) {
      stood.forEach(({ mesh, at, y, lean }) => {
        const come = ease.arrive(span(t, at, at + 0.9));
        mesh.position.y = y + (1 - come) * 1.1;
        mesh.rotation.x = (1 - come) * lean;
        mesh.visible = t > at;
      });
      shade.blow(t);
    },
    view: (t) => {
      const go = between(near, end, ease.glide(span(t, 0.1, seconds * 0.62)));
      // It never stands quite still: a camera that stops looks like a photo.
      const drift = (t / seconds) * 0.05;
      return { ...go, from: [go.from[0] + drift, go.from[1] + drift * 0.2, go.from[2] - drift * 0.6] };
    },
    lamps: [{ light: kit.sun('#fff0d6', 4.6, [-4.6, 4.6, 5.4], [0, 0.6, 0]), size: 0.16 }],
    sky: { top: '#dfe8f7', side: '#f6ecdf', power: 0.7 },
    reach: { at: new THREE.Vector3(0, 1, 0), far: 3.6 },
    foot: [0, 0, HIGH * 0.3],
    grade: { exposure: 1, corners: 0.34 },
    cues: stood.map(({ at }) => ({ at: at + 0.34, what: 'metal' as const })),
    dispose: () => { made.forEach((row) => row.letters.forEach(({ geometry }) => geometry.dispose())); },
  };
};
