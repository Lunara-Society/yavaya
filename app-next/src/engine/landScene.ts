import * as THREE from 'three';
import { damp, disposeTree, makeRenderer, type Gl, type Scene3D } from './kit.ts';
import { makeOrbit, type Turnable } from './orbit.ts';
import { RELIEF } from './reliefMap.ts';

/**
 * Central America cut from obsidian, at night, seen from the air: its real mountains and coasts, and
 * the towns that are lit because somebody there published. A town is a handful of small buildings
 * with their windows on, taller the more its people share.
 */
export type Town = { code: string; latitude: number; longitude: number; posts: number; dark?: boolean };
export type LandScene = Scene3D & Turnable & {
  setTowns: (towns: readonly Town[]) => void;
  /** Flies to a town, or back to see the whole land. */
  focus: (code: string | null) => void;
  /** The town nearest to a touch (0 to 1 across and down), when one is near. */
  pick: (x: number, y: number) => string | null;
  /** Where a town is on the view, 0 to 1. */
  anchor: (code: string) => { x: number; y: number } | null;
  /** A line of light from a town out over the horizon, towards a bearing in degrees. Null takes it away. */
  bridge: (from: string | null, bearing?: number) => void;
};

const WIDTH = 3;
const PEAK = 0.27;
const THICK = 0.07;
const SHELLS = 4;
const FOV = 30;
const FAR_AWAY = 4.6;
const NEAR = 1.7;
const TOUCH = 0.07;
const MAX_TOWNS = 90;
const BLOCKS = 7;
const BRIDGE_POINTS = 64;

const bytes = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
const words16 = (text: string) => new Uint16Array(bytes(text).buffer);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** A steady pseudo-random number, so a town is built the same way every time. */
const chance = (seed: number) => { const x = Math.sin(seed * 127.1) * 43758.5453; return x - Math.floor(x); };

const { columns, rows } = RELIEF;
const SCALE = WIDTH / (columns - 1);
const DEPTH = (rows - 1) * SCALE;
const heights = words16(RELIEF.height);
const coasts = bytes(RELIEF.coast);

const gridToWorld = (column: number, row: number): [number, number] => [column * SCALE - WIDTH / 2, row * SCALE - DEPTH / 2];
const rise = (value: number) => (value / 65535) ** 1.35 * PEAK;
const heightAt = (column: number, row: number): number => {
  const i = Math.max(0, Math.min(columns - 2, Math.floor(column)));
  const j = Math.max(0, Math.min(rows - 2, Math.floor(row)));
  const [u, v] = [column - i, row - j];
  const at = (c: number, r: number) => rise(heights[r * columns + c]!);
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
};
/** Where a place on Earth falls on the grid (Web Mercator, as the relief was cut). */
function cellOf(latitude: number, longitude: number): [number, number] {
  const x = ((longitude + 180) / 360) * RELIEF.world;
  const y = ((1 - Math.asinh(Math.tan((latitude * Math.PI) / 180)) / Math.PI) / 2) * RELIEF.world;
  return [(x - RELIEF.left) / RELIEF.step, (y - RELIEF.top) / RELIEF.step];
}

/** A narrow view has to stand further back to see the whole land across. */
const farFor = (aspect: number) => Math.max(FAR_AWAY, (WIDTH * 0.53) / (Math.tan((FOV * Math.PI) / 360) * aspect));

const LAND_VERTEX = /* glsl */ `
  attribute float coast; attribute float lamp;
  uniform float flatTo;
  varying vec3 vNormal; varying vec3 vEye; varying float vCoast, vHigh, vLamp;
  void main() {
    vec3 p = position;
    if (flatTo < 0.) p.y = flatTo;
    vec4 seen = modelViewMatrix * vec4(p, 1.);
    vNormal = normalMatrix * normal; vEye = -seen.xyz; vCoast = coast; vHigh = position.y; vLamp = lamp;
    gl_Position = projectionMatrix * seen;
  }`;
const LAND_FRAGMENT = /* glsl */ `
  uniform float flatTo, glow;
  uniform vec3 key, side;
  varying vec3 vNormal; varying vec3 vEye; varying float vCoast, vHigh, vLamp;
  void main() {
    if (vCoast < 128.) discard;
    vec3 N = normalize(vNormal), V = normalize(vEye);
    float inland = (vCoast - 128.) / 42.;
    if (flatTo < 0.) {
      /* The cut side of the slab: dark stone with the light caught on its upper edge. */
      gl_FragColor = vec4(mix(vec3(.050, .040, .028), vec3(.006, .007, .010), clamp(-flatTo / .07, 0., 1.)), 1.);
      return;
    }
    float high = clamp(vHigh / .27, 0., 1.);
    float warm = max(dot(N, key), 0.);
    float cold = max(dot(N, side), 0.);
    vec3 low = vec3(.020, .031, .034), hill = vec3(.052, .046, .038), top = vec3(.150, .126, .096);
    vec3 stone = mix(mix(low, hill, smoothstep(.02, .30, high)), top, smoothstep(.34, .92, high));
    vec3 c = stone * (.28 + 2.9 * warm * warm) * vec3(1.10, .98, .80) + stone * cold * vec3(.45, .72, .95) * 1.05;
    vec3 H = normalize(key + V);
    c += vec3(.94, .74, .46) * pow(max(dot(N, H), 0.), 26.) * .16;
    c += vec3(.52, .66, .80) * pow(1. - max(dot(N, V), 0.), 4.) * .05;
    /* The shore: one thin line of worked gold. */
    c += vec3(.92, .70, .40) * smoothstep(.34, .0, inland) * .34;
    /* The light a lit town throws on its own hills. */
    c += vec3(1., .66, .32) * vLamp * (.35 + .8 * warm) * .44 * glow;
    gl_FragColor = vec4(pow(c, vec3(.82)), 1.);
  }`;

const SEA_FRAGMENT = /* glsl */ `
  uniform vec2 view;
  varying vec2 at;
  void main() {
    float r = length((at - .5) * 2.);
    vec3 c = mix(vec3(.004, .007, .012), vec3(.014, .024, .035), smoothstep(.62, .1, r));
    c += vec3(.24, .17, .09) * exp(-pow((at.x - at.y * .55 - .12) * 3.6, 2.)) * .06;
    /* The water ends in the dark of the page, never at the edge of its window. */
    vec2 v = gl_FragCoord.xy / view;
    float edge = smoothstep(0., .24, v.y) * smoothstep(1., .76, v.y);
    gl_FragColor = vec4(pow(c, vec3(.82)), smoothstep(.72, .2, r) * edge);
  }`;

const TOWN_VERTEX = /* glsl */ `
  attribute vec3 fact;
  uniform float grow;
  varying vec3 vNormal; varying vec3 vAt; varying vec3 vFact; varying vec3 vSize;
  void main() {
    vNormal = normalMatrix * mat3(instanceMatrix) * normal;
    vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vAt = position; vFact = fact;
    /* From far away a town is drawn larger than it is, from its ground up, so it can be seen at all. */
    vec3 base = instanceMatrix[3].xyz - vec3(0., vSize.y * .5, 0.);
    vec3 p = base + ((instanceMatrix * vec4(position, 1.)).xyz - base) * grow;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const TOWN_FRAGMENT = /* glsl */ `
  uniform vec3 key; uniform float chosen;
  varying vec3 vNormal; varying vec3 vAt; varying vec3 vFact; varying vec3 vSize;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec3 N = normalize(vNormal);
    vec3 wall = vec3(.060, .058, .064) * (.35 + 1.5 * max(dot(N, key), 0.));
    float side = 1. - step(.49, abs(vAt.y));
    vec2 across = abs(vAt.x) > .499 ? vec2(vAt.z, vAt.y) : vec2(vAt.x, vAt.y);
    vec2 cells = vec2(3., max(2., floor(vSize.y / .0085)));
    vec2 w = (across + .5) * cells, f = fract(w);
    float pane = smoothstep(.20, .28, f.x) * smoothstep(.80, .72, f.x) * smoothstep(.22, .32, f.y) * smoothstep(.80, .70, f.y);
    float on = step(hash(floor(w) + vFact.y * 17.), .72);
    float lit = vFact.x;
    vec3 lamp = mix(vec3(1., .70, .36), vec3(1., .86, .62), hash(floor(w) + 3.));
    vec3 c = wall + lamp * pane * on * side * lit * (1.05 + .55 * step(abs(vFact.z - chosen), .5));
    c += vec3(.95, .76, .46) * (1. - side) * step(0., vAt.y) * .13 * lit;
    gl_FragColor = vec4(pow(c, vec3(.82)), 1.);
  }`;

export function createLandScene(gl: Gl, width: number, height: number): LandScene {
  const renderer = makeRenderer(gl, width, height);
  const scene = new THREE.Scene();
  const table = new THREE.Group();
  scene.add(table);
  const camera = new THREE.PerspectiveCamera(FOV, width / height, 0.05, 40);
  const key = new THREE.Vector3(-0.62, 0.62, 0.48).normalize();
  const side = new THREE.Vector3(0.86, 0.22, 0.42).normalize();

  // The land: only the squares that touch it, so most of the sea costs nothing.
  const cells = range(columns * rows);
  const position = new Float32Array(cells.length * 3);
  cells.forEach((i) => { const [x, z] = gridToWorld(i % columns, Math.floor(i / columns)); position.set([x, rise(heights[i]!), z], i * 3); });
  const index = cells.filter((i) => i % columns < columns - 1 && i < cells.length - columns).flatMap((i) => {
    const near = [i, i + 1, i + columns, i + columns + 1];
    return near.some((corner) => coasts[corner]! >= 128) ? [i, i + columns, i + 1, i + 1, i + columns, i + columns + 1] : [];
  });
  const land = new THREE.BufferGeometry();
  land.setAttribute('position', new THREE.BufferAttribute(position, 3));
  land.setAttribute('coast', new THREE.BufferAttribute(Float32Array.from(coasts), 1));
  const lamp = new THREE.BufferAttribute(new Float32Array(cells.length), 1);
  land.setAttribute('lamp', lamp);
  land.setIndex(index);
  land.computeVertexNormals();
  const glow = { value: 1 };
  const shared = { key: { value: key }, side: { value: side }, glow };
  const layer = (flatTo: number) => new THREE.Mesh(land, new THREE.ShaderMaterial({ vertexShader: LAND_VERTEX, fragmentShader: LAND_FRAGMENT, uniforms: { ...shared, flatTo: { value: flatTo } }, side: THREE.DoubleSide }));
  table.add(layer(1), ...range(SHELLS).map((i) => layer(-((i + 1) * THICK) / SHELLS)));

  const view = new THREE.Vector2(width, height);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH * 2.6, WIDTH * 2.6), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: SEA_FRAGMENT, uniforms: { view: { value: view } }, transparent: true, depthWrite: false,
  }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -THICK - 0.004;
  sea.renderOrder = -1;
  table.add(sea);

  // The borders, engraved a hair above the ground they cross.
  const points = words16(RELIEF.points);
  let from = 0;
  const strokes = RELIEF.rings.flatMap((length) => {
    const ring = range(length).map((i) => { const c = (points[(from + i) * 2]! / 65535) * columns; const r = (points[(from + i) * 2 + 1]! / 65535) * rows; const [x, z] = gridToWorld(c, r); return [x, heightAt(c, r) + 0.004, z]; });
    from += length;
    return ring.slice(1).flatMap((point, i) => [...ring[i]!, ...point]);
  });
  const border = new THREE.BufferGeometry();
  border.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(strokes), 3));
  table.add(new THREE.LineSegments(border, new THREE.LineBasicMaterial({ color: new THREE.Color(0.78, 0.6, 0.35), transparent: true, opacity: 0.42 })));

  const box = new THREE.BoxGeometry(1, 1, 1);
  const facts = new THREE.InstancedBufferAttribute(new Float32Array(MAX_TOWNS * BLOCKS * 3), 3);
  box.setAttribute('fact', facts);
  const chosen = { value: -1 };
  const grow = { value: 1 };
  const blocks = new THREE.InstancedMesh(box, new THREE.ShaderMaterial({ vertexShader: TOWN_VERTEX, fragmentShader: TOWN_FRAGMENT, uniforms: { key: { value: key }, chosen, grow } }), MAX_TOWNS * BLOCKS);
  blocks.count = 0;
  blocks.frustumCulled = false;
  table.add(blocks);

  const line = new THREE.BufferGeometry();
  line.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BRIDGE_POINTS * 2 * 3), 3));
  line.setIndex(range(BRIDGE_POINTS - 1).flatMap((i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]));
  const along = new Float32Array(BRIDGE_POINTS * 2).map((_, i) => Math.floor(i / 2) / (BRIDGE_POINTS - 1));
  line.setAttribute('along', new THREE.BufferAttribute(along, 1));
  const drawn = { value: 0 };
  const ribbon = new THREE.Mesh(line, new THREE.ShaderMaterial({
    vertexShader: 'attribute float along; varying float a; void main() { a = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float a; uniform float drawn; void main() { if (a > drawn) discard; float end = smoothstep(1., .55, a); gl_FragColor = vec4(vec3(1., .82, .52) * (.55 + .6 * smoothstep(.10, .0, abs(a - drawn))), end * .95); }',
    uniforms: { drawn }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
  }));
  ribbon.visible = false;
  ribbon.frustumCulled = false;
  table.add(ribbon);

  const orbit = makeOrbit({ turn: 0, tilt: 0.92, lowest: 0.42, highest: 1.35, widest: 0.9 });
  const target = { x: 0, z: 0, far: FAR_AWAY };
  const eye = { ...target };
  let towns: Array<Town & { x: number; y: number; z: number }> = [];
  const tall = height / width;
  let wholeFar = farFor(width / height);
  target.far = wholeFar;
  eye.far = wholeFar * 1.35;
  const spot = new THREE.Vector3();

  const project = (x: number, y: number, z: number) => {
    spot.set(x, y, z);
    table.localToWorld(spot);
    spot.project(camera);
    return { x: (spot.x + 1) / 2, y: (1 - spot.y) / 2 };
  };

  return {
    drag: orbit.drag,
    release: orbit.release,
    setTowns(next) {
      towns = next.slice(0, MAX_TOWNS).flatMap((town) => {
        const [c, r] = cellOf(town.latitude, town.longitude);
        if (c < 0 || r < 0 || c > columns - 1 || r > rows - 1) return [];
        const [x, z] = gridToWorld(c, r);
        return [{ ...town, x, z, y: heightAt(c, r) }];
      });
      const turned = new THREE.Matrix4();
      const placed = new THREE.Vector3();
      const spin = new THREE.Quaternion();
      const size = new THREE.Vector3();
      const up = new THREE.Vector3(0, 1, 0);
      towns.forEach((town, t) => {
        const weight = town.dark ? 0 : Math.min(1, Math.log2(town.posts + 1) / 7);
        range(BLOCKS).forEach((b) => {
          const seed = t * 31 + b * 7 + 1;
          const middle = b === 0;
          const ring = middle ? 0 : 0.017 + chance(seed) * 0.012;
          const angle = (b / (BLOCKS - 1)) * Math.PI * 2 + chance(seed + 1);
          const wide = 0.0135 + chance(seed + 2) * 0.006;
          const tallness = (middle ? 0.050 : 0.020 + chance(seed + 3) * 0.020) * (0.62 + weight * 1.7);
          const n = t * BLOCKS + b;
          size.set(wide, tallness, wide);
          placed.set(town.x + Math.cos(angle) * ring, town.y + tallness / 2, town.z + Math.sin(angle) * ring);
          spin.setFromAxisAngle(up, chance(t + 0.5) * Math.PI);
          blocks.setMatrixAt(n, turned.compose(placed, spin, size));
          facts.setXYZ(n, town.dark ? 0 : 1, chance(seed + 4), t);
        });
      });
      blocks.count = towns.length * BLOCKS;
      blocks.instanceMatrix.needsUpdate = true;
      facts.needsUpdate = true;
      cells.forEach((i) => {
        const [px, pz] = [position[i * 3]!, position[i * 3 + 2]!];
        lamp.setX(i, coasts[i]! < 100 ? 0 : towns.reduce((sum, town) => (town.dark ? sum : sum + (0.35 + 0.65 * Math.min(1, Math.log2(town.posts + 1) / 6)) * Math.exp(-((px - town.x) ** 2 + (pz - town.z) ** 2) / 0.0042)), 0));
      });
      lamp.needsUpdate = true;
    },
    focus(code) {
      const town = towns.find((item) => item.code === code);
      chosen.value = town ? towns.indexOf(town) : -1;
      Object.assign(target, town ? { x: town.x, z: town.z, far: NEAR } : { x: 0, z: 0, far: wholeFar });
    },
    pick(x, y) {
      const near = towns.map((town) => { const at = project(town.x, town.y + 0.03, town.z); return { code: town.code, far: Math.hypot(at.x - x, (at.y - y) * tall) }; }).sort((a, b) => a.far - b.far)[0];
      return near && near.far < TOUCH ? near.code : null;
    },
    anchor(code) {
      const town = towns.find((item) => item.code === code);
      return town ? project(town.x, town.y + 0.09, town.z) : null;
    },
    bridge(code, bearing = 0) {
      const town = towns.find((item) => item.code === code);
      ribbon.visible = town !== undefined;
      if (!town) return;
      drawn.value = 0;
      const angle = (bearing * Math.PI) / 180;
      const [dx, dz] = [Math.sin(angle), -Math.cos(angle)];
      range(BRIDGE_POINTS).forEach((i) => {
        const a = i / (BRIDGE_POINTS - 1);
        const [x, y, z] = [town.x + dx * a * 2.3, town.y + 0.05 + Math.sin(a * Math.PI * 0.62) * 0.95, town.z + dz * a * 2.3];
        line.attributes.position!.setXYZ(i * 2, x - dz * 0.006, y, z + dx * 0.006);
        line.attributes.position!.setXYZ(i * 2 + 1, x + dz * 0.006, y, z - dx * 0.006);
      });
      line.attributes.position!.needsUpdate = true;
    },
    frame(dt) {
      const { turn, tilt } = orbit.step(dt);
      eye.x = damp(eye.x, target.x, 3.4, dt);
      eye.z = damp(eye.z, target.z, 3.4, dt);
      eye.far = damp(eye.far, target.far, 3, dt);
      drawn.value = damp(drawn.value, 1, 1.5, dt);
      grow.value = 1 + Math.max(0, Math.min(1, (eye.far - NEAR) / (wholeFar - NEAR))) * 1.15;
      glow.value = grow.value;
      table.rotation.y = turn;
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const [cx, cz] = [eye.x * cos + eye.z * sin, -eye.x * sin + eye.z * cos];
      camera.position.set(cx, Math.sin(tilt) * eye.far, cz + Math.cos(tilt) * eye.far);
      camera.lookAt(cx, 0.03, cz);
      renderer.render(scene, camera);
    },
    resize(w, h) { if (target.far === wholeFar) target.far = farFor(w / h); wholeFar = farFor(w / h); camera.aspect = w / h; view.set(w, h); camera.updateProjectionMatrix(); renderer.setSize(w, h, false); },
    dispose() { disposeTree(scene); renderer.dispose(); },
  };
}
