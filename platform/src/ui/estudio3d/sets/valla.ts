import * as THREE from 'three';
import { SANS, SERIF, cover, sheet, write } from '../ink';
import { between, chance, ease, far, span, stand, type View } from '../motion';
import type { Build } from './types';

/**
 * A billboard beside a country road, at the hour when its lamps go on: grass,
 * hills and a volcano behind. What is on it is the member's photo with their
 * name, or their words alone.
 */
const FLOOR = 2.5;

const SKY = /* glsl */ `
varying vec3 way; uniform vec3 high, middle, low, glow;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float clouds(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(way); float up = max(d.y, 0.0);
  vec3 color = mix(low, middle, smoothstep(0.0, 0.2, up)); color = mix(color, high, smoothstep(0.14, 0.62, up));
  float side = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(-0.75, 0.0, -1.0))), 0.0);
  color += glow * pow(side, 7.0) * exp(-up * 7.0);
  vec2 p = d.xz / (up + 0.16); float c = smoothstep(0.5, 0.86, clouds(p * vec2(0.55, 1.7) + 3.0)) * smoothstep(0.015, 0.16, up) * (1.0 - smoothstep(0.5, 0.85, up));
  color = mix(color, mix(middle, glow * 0.75 + low, 0.55) * 1.12, c * 0.6);
  gl_FragColor = vec4(color, 1.0);
}`;

/** A line of hills, as a wall that is only seen from the front. */
function hills(seed: number, wide: number, high: (x: number) => number): THREE.BufferGeometry {
  const steps = 160;
  const points: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = (i / steps - 0.5) * wide;
    const rough = Math.sin(x * 0.21 + seed) * 0.5 + Math.sin(x * 0.53 + seed * 2.1) * 0.25 + Math.sin(x * 1.7 + seed * 3.3) * 0.06;
    points.push(x, -4, 0, x, high(x) + rough, 0);
    if (i < steps) faces.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export const valla: Build = (kit, _faces, { words, photos, tint, seconds, aspect }) => {
  const scene = new THREE.Scene();
  const photo = photos[0];
  const shape = Math.max(0.8, Math.min(1.9, photo ? photo.width / photo.height : 1.7));
  const high = shape >= 1.2 ? 2.9 : 3.7;
  const wide = high * shape;

  const poster = sheet(1600, 1600 / shape, (pen, w, h) => {
    pen.fillStyle = tint.deep;
    pen.fillRect(0, 0, w, h);
    const band = photo && words.name ? Math.round(h * 0.2) : 0;
    if (photo) cover(pen, photo, 0, 0, w, h - band);
    if (band) {
      write(pen, words.name, { x: w * 0.045, y: h - band + band * 0.2, width: w * (words.price ? 0.6 : 0.91), height: band * 0.72 }, { face: SERIF, weight: 640, size: band * 0.56, color: '#fbf5ea', rows: 2, align: 'left', leading: 1 });
      write(pen, words.price, { x: w * 0.955, y: h - band + band * 0.24, width: w * 0.3, height: band * 0.6 }, { face: SANS, weight: 800, size: band * 0.42, color: tint.pale, rows: 1, align: 'right' });
    }
    if (!photo) {
      const end = write(pen, words.name, { x: w / 2, y: h * 0.16, width: w * 0.84, height: h * 0.44 }, { face: SERIF, weight: 640, size: h * 0.27, color: '#fbf5ea', rows: 2, leading: 1.02 });
      const next = write(pen, words.line, { x: w / 2, y: Math.max(end + h * 0.04, h * 0.6), width: w * 0.8, height: h * 0.14 }, { face: SANS, weight: 600, size: h * 0.075, color: tint.pale, rows: 2 });
      write(pen, words.price, { x: w / 2, y: Math.max(next + h * 0.03, h * 0.76), width: w * 0.7, height: h * 0.16 }, { face: SANS, weight: 800, size: h * 0.12, color: '#fbf5ea', rows: 1 });
    }
  });

  const post = kit.skin('wood', { colors: ['#6b5140', '#33241b'], repeat: [1.5, 0.3], bump: 1.2, rough: 0.8 });
  const iron = kit.plain('#23262a', 0.45, { metalness: 0.7 });
  const board = new THREE.Group();
  board.position.y = FLOOR + high / 2;
  const face = kit.solid(new THREE.PlaneGeometry(wide, high), kit.keep(new THREE.MeshPhysicalMaterial({ map: kit.print(poster), roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.5 })), [0, 0, 0.081]);
  board.add(kit.box(wide + 0.2, high + 0.2, 0.15, 0.02, iron), face);
  [-0.32, 0.32].forEach((x) => {
    const leg = kit.box(0.24, FLOOR + high, 0.24, 0.02, post, [x * wide, -FLOOR / 2 - 0.05, -0.2]);
    board.add(leg);
  });
  // Lamps on bent arms, above.
  const shade = kit.plain('#2a2d31', 0.35, { metalness: 0.8 });
  const bulb = kit.keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(7) }));
  const many = wide > 4.4 ? 4 : 3;
  for (let i = 0; i < many; i += 1) {
    const x = ((i + 0.5) / many - 0.5) * wide * 0.92;
    const arm = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, high / 2 + 0.08, 0), new THREE.Vector3(x, high / 2 + 0.72, 0.42), new THREE.Vector3(x, high / 2 + 0.52, 1.0));
    const hood = kit.solid(new THREE.ConeGeometry(0.17, 0.17, 28, 1, true), shade, [x, high / 2 + 0.47, 1.05]);
    shade.side = THREE.DoubleSide;
    hood.rotation.x = 0.55;
    const lit = kit.solid(new THREE.SphereGeometry(0.066, 16, 12), bulb, [x, high / 2 + 0.43, 1.03]);
    lit.castShadow = false;
    const bent = kit.solid(new THREE.TubeGeometry(arm, 24, 0.018, 10), iron);
    // The lamp that lights the set stands farther out than these: their shadow would fall on the photo.
    [hood, bent].forEach((one) => { one.castShadow = false; });
    board.add(bent, hood, lit);
  }
  scene.add(board);

  const ground = kit.solid(new THREE.PlaneGeometry(120, 80), kit.skin('earth', { colors: ['#5a6b30', '#858b4c'], repeat: [16, 11], bump: 0.8, rough: 1 }), [0, 0, 0]);
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  const road = kit.solid(new THREE.PlaneGeometry(120, 5), kit.skin('asphalt', { colors: ['#35363a', '#1b1c1f'], repeat: [36, 1.5], bump: 1.2, rough: 0.82 }), [0, 0.012, 9.4]);
  road.rotation.x = -Math.PI / 2;
  scene.add(ground, road);
  const paint = kit.plain('#d8cfae', 0.8);
  for (let i = -8; i <= 8; i += 1) { const dash = kit.solid(new THREE.PlaneGeometry(2.2, 0.13), paint, [i * 5, 0.02, 9.4]); dash.rotation.x = -Math.PI / 2; scene.add(dash); }

  // Grass: thousands of blades, thicker where the camera starts.
  const blade = kit.keep(new THREE.BufferGeometry());
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.009, 0, 0, 0.009, 0, 0, -0.006, 0.42, 0.03, 0.006, 0.42, 0.03, 0, 1, 0.16], 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0.8, 0.6, 0, 0.8, 0.6, 0, 0.9, 0.4, 0, 0.9, 0.4, 0, 1, 0], 3));
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const COUNT = 24000;
  const grass = new THREE.InstancedMesh(blade, kit.keep(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide })), COUNT);
  kit.keep(grass);
  const [spot, spin, size, where, axis, color] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Color()];
  const [green, dry] = [new THREE.Color('#546a2b'), new THREE.Color('#a79c57')];
  for (let i = 0; i < COUNT; i += 1) {
    const close = i % 2 !== 0;
    const x = (chance(i) - 0.5) * (close ? 11 : 46);
    const z = close ? 1.2 + chance(i + 0.31) * 5.4 : -26 + chance(i + 0.31) ** 0.6 * 32.5;
    const tall = (0.14 + chance(i + 0.77) ** 2 * 0.42) * (close ? 1 : 1.6);
    spot.compose(where.set(x, 0, z), spin.setFromAxisAngle(axis, chance(i + 0.5) * Math.PI * 2), size.set(1, tall, tall));
    grass.setMatrixAt(i, spot);
    grass.setColorAt(i, color.copy(green).lerp(dry, chance(i + 0.13) ** 1.6).multiplyScalar(0.7 + chance(i + 0.9) * 0.6));
  }
  grass.castShadow = true;
  grass.receiveShadow = true;
  scene.add(grass);

// Steeper the higher it goes, and cut at the top, as ours are.
  const volcano = (x: number) => Math.min(27.5, 33 * Math.exp(-Math.abs(x + 3) / 16)) - (Math.abs(x + 3) < 2.9 ? 0.5 * Math.cos(((x + 3) / 2.9) * 1.57) : 0);
  ([['#85779c', -96, 3, (x: number) => 1.5 + volcano(x)], ['#4b4f68', -64, 8.4, (x: number) => 1.7 + Math.sin(x * 0.07 + 1) * 1.3], ['#2d3737', -38, 5.7, (x: number) => 0.7 + Math.sin(x * 0.11 + 4) * 0.7]] as const).forEach(([tone, z, seed, shapeOf]) => {
    const ridge = kit.solid(hills(seed, 170, shapeOf), kit.keep(new THREE.MeshBasicMaterial({ color: tone, side: THREE.DoubleSide })), [0, 0, z]);
    ridge.castShadow = false;
    ridge.receiveShadow = false;
    scene.add(ridge);
  });
  const dome = new THREE.Mesh(kit.keep(new THREE.SphereGeometry(180, 48, 24)), kit.keep(new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: SKY,
    uniforms: { high: { value: new THREE.Color('#2b4270') }, middle: { value: new THREE.Color('#a58ca6') }, low: { value: new THREE.Color('#f3b98a') }, glow: { value: new THREE.Color('#ff9a4a') } },
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
  })));
  scene.add(dome);

  scene.fog = new THREE.Fog('#6d6480', 24, 120);
  scene.environment = kit.room([
    { at: [-7, 1, -6], size: [10, 3], color: '#ffb070', power: 3 },
    { at: [0, 8, 0], size: [14, 14], color: '#6d86b8', power: 1.1 },
    { at: [0, 1, 9], size: [16, 5], color: '#7d86a8', power: 0.8 },
  ], '#4a4a58', 0.5);
  scene.environmentIntensity = 0.45;

  const middle = FLOOR + high / 2;
  const start: View = stand([0.2, middle - 0.5, 0], -24, -13.5, 7.4, 34, { open: 0.03, sharp: [0, middle, 0] });
  const whole = far(wide + 0.3, high + 1.6, 34, aspect, aspect < 1 ? 1.2 : 1.5);
  const end: View = stand([0, middle + (aspect < 1 ? -0.1 : 0.05), 0], 9, -2, whole, 34, { open: 0.02, sharp: [0, middle, 0] });
  const lamp = kit.spot('#ffe6c8', 175, [0, middle + high / 2 + 1.5, 4.1], [0, middle - high * 0.12, 0], 0.95, 0.85);

  return {
    scene,
    act() { /* The camera moves; the evening does not. */ },
    view: (t) => {
      const go = between(start, end, ease.glide(span(t, 0, seconds * 0.72)));
      const push = 1 - (t / seconds) * 0.08;
      return { ...go, from: [go.from[0] * push, Math.max(0.32, go.from[1]), go.from[2] * push] };
    },
    lamps: [{ light: lamp, size: 0.5 }, { light: kit.sun('#ffb27a', 0.9, [-9, 4.2, -5.5], [0, 1.5, 0]), size: 0.5 }],
    sky: { top: '#8fa3d4', side: '#e9bca6', power: 0.95 },
    reach: { at: new THREE.Vector3(0, 2.6, 1), far: 8 },
    foot: [0, FLOOR - 0.15, 0.08],
    grade: { exposure: 1.1, corners: 0.4 },
    dispose() { grass.dispose(); },
  };
};
