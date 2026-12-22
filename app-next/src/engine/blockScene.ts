import * as THREE from 'three';
import { damp, type Gl, type Scene3D } from './kit.ts';
import type { Turnable } from './orbit.ts';
import { ground, makePieces, matter, prism, type Piece } from './parts.ts';
import { makeTable } from './table.ts';

/**
 * A block of a Central American neighbourhood at night: low houses with tile roofs, a street, its
 * posts and wires. Its windows go dark one by one when the neighbours say the power went, and come
 * back when they say it returned.
 */
export type BlockScene = Scene3D & Turnable & {
  /** How many of the houses have light, 0 to 1. */
  setLight: (share: number) => void;
};

const HOUSES = 8;
const LAMPS = 4;
const STREET = 0.34;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const chance = (seed: number) => { const x = Math.sin(seed * 91.7) * 43758.5453; return x - Math.floor(x); };
/** The painted walls of these towns, as they look at night. */
const WALLS: ReadonlyArray<[number, number, number]> = [[0.42, 0.2, 0.13], [0.45, 0.34, 0.16], [0.16, 0.3, 0.31], [0.44, 0.42, 0.38], [0.36, 0.17, 0.2], [0.22, 0.29, 0.38], [0.46, 0.3, 0.2], [0.32, 0.36, 0.24]];
const LAMP_AT: ReadonlyArray<[number, number]> = [[-0.72, -0.22], [-0.24, 0.22], [0.24, -0.22], [0.72, 0.22]];
/** The order in which the houses lose their light: never left to right, as it never is. */
const ORDER = [3, 6, 0, 5, 2, 7, 1, 4];

const HOUSE = /* glsl */ `
  vec2 across = abs(vAt.x) > .499 ? vec2(vAt.z * vSize.z, vAt.y * vSize.y) : vec2(vAt.x * vSize.x, vAt.y * vSize.y);
  float front = step(.499, vAt.z * vFact.y);
  float sides = step(abs(vAt.y), .499);
  c *= .86 + .22 * noise(across * 60.);
  /* A darker band at the foot, as houses are painted against the mud. */
  c = mix(c * .42, c, smoothstep(-.5 * vSize.y + .030, -.5 * vSize.y + .034, across.y));
  vec2 door = abs(across - vec2(.0, -.5 * vSize.y + .055)) - vec2(.026, .055);
  float isDoor = front * step(max(door.x, door.y), 0.);
  c = mix(c, vec3(.13, .075, .040), isDoor);
  vec2 w = vec2(abs(across.x) - .082, across.y - .012);
  vec2 frame = abs(w) - vec2(.026, .030), pane = abs(w) - vec2(.021, .025);
  /* A window at the back too: every house here has a kitchen that looks out on the yard. */
  float faces = step(.499, abs(vAt.z)) * (front + (1. - front) * step(0., w.x + across.x * 0. + across.x));
  float isFrame = faces * step(max(frame.x, frame.y), 0.), isPane = faces * step(max(pane.x, pane.y), 0.);
  float bars = step(.0024, abs(w.x)) * step(.0024, abs(w.y));
  c = mix(c, vec3(.20, .14, .09), isFrame);
  float lamp = lit[int(vFact.x + .5)];
  vec3 inside = mix(vec3(1., .62, .27), vec3(1., .80, .50), smoothstep(-.03, .03, w.y)) * (.75 + .35 * noise(w * 90. + vFact.x));
  glow += isPane * bars * sides * inside * lamp * 1.05;
  c = mix(c, vec3(.012, .016, .024), isPane * bars);
  /* The light that leaves by the window falls on the wall around it. */
  glow += faces * vec3(.9, .52, .22) * lamp * .10 * exp(-pow(length(w) * 17., 2.)) * (1. - isPane);`;

const TILE = /* glsl */ `
  float run = vAt.z * vSize.z * 62., drop = (1. - vAt.y) * 9.;
  float ridge = abs(fract(run) - .5) * 2.;
  c *= .52 + .62 * ridge; c *= .80 + .20 * smoothstep(.0, .25, fract(drop));
  c *= .80 + .40 * hash(vec2(floor(run), floor(drop)) + vFact.x);
  shine = .05;`;

export function createBlockScene(gl: Gl, width: number, height: number): BlockScene {
  const view = makeTable(gl, width, height, { far: 3.7, high: 0.1, turn: -0.62, tilt: 0.52, lowest: 0.2, highest: 1.2, widest: 1.1 });
  const lit = { value: new Float32Array(HOUSES).fill(1) };
  const power = { value: 1 };
  let share = 1;

  const houses = makePieces(new THREE.BoxGeometry(1, 1, 1), matter(HOUSE, { lit }, {}, `uniform float lit[${HOUSES}];`), HOUSES);
  const roofs = makePieces(prism(), matter(TILE), HOUSES);
  const sizes = range(HOUSES).map((i) => {
    const row = i < HOUSES / 2 ? -1 : 1;
    const wide = 0.33 + chance(i + 1) * 0.07;
    const tall = 0.17 + chance(i + 9) * 0.05;
    const deep = 0.27 + chance(i + 17) * 0.06;
    return { row, wide, tall, deep, x: ((i % (HOUSES / 2)) - (HOUSES / 2 - 1) / 2) * 0.47 + (chance(i + 23) - 0.5) * 0.04, z: row * (STREET / 2 + 0.07 + deep / 2) };
  });
  houses.place(sizes.map((house, i): Piece => ({ at: [house.x, house.tall / 2, house.z], size: [house.wide, house.tall, house.deep], tint: WALLS[i]!, fact: [i, -house.row, 0, 0] })));
  roofs.place(sizes.map((house, i): Piece => ({ at: [house.x, house.tall, house.z], size: [house.deep + 0.07, 0.085 + chance(i + 31) * 0.03, house.wide + 0.05], turn: Math.PI / 2, tint: [0.27 + chance(i + 41) * 0.05, 0.125 + chance(i + 43) * 0.03, 0.08], fact: [i, 0, 0, 0] })));

  const posts = makePieces(new THREE.CylinderGeometry(0.5, 0.62, 1, 8), matter('c *= .8 + .3 * noise(vAt.xy * vec2(9., 30.));'), LAMPS * 2);
  posts.place(LAMP_AT.flatMap(([x, z]): Piece[] => [
    { at: [x, 0.23, z], size: [0.014, 0.46, 0.014], tint: [0.2, 0.15, 0.1] },
    { at: [x, 0.43, z - Math.sign(z) * 0.035], size: [0.02, 0.014, 0.05], tint: [0.18, 0.18, 0.19] },
  ]));
  const wires = LAMP_AT.slice(1).flatMap(([x, z], i) => {
    const [px, pz] = LAMP_AT[i]!;
    const at = (a: number) => [px + (x - px) * a, 0.45 - Math.sin(a * Math.PI) * 0.035, pz + (z - pz) * a];
    return range(12).flatMap((n) => [...at(n / 12), ...at((n + 1) / 12)]);
  });
  const wire = new THREE.BufferGeometry();
  wire.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(wires), 3));

  const lamps = LAMP_AT.map(([x, z]) => new THREE.Vector2(x, z - Math.sign(z) * 0.05));
  const floor = ground(2.1, /* glsl */ `
    float road = smoothstep(${(STREET / 2).toFixed(3)}, ${(STREET / 2 - 0.006).toFixed(3)}, abs(p.y)), curb = smoothstep(.035, .030, abs(abs(p.y) - ${(STREET / 2 + 0.03).toFixed(3)}));
    vec3 dirt = vec3(.058, .046, .034) * (.75 + .5 * noise(p * 46.)), stone = vec3(.082, .080, .078) * (.8 + .35 * step(.12, fract(p.x * 13.)));
    float here = smoothstep(1.22, 1.0, abs(p.x));
    c = mix(c, dirt, road * here); c = mix(c, stone, curb * here);
    float pool = 0.;
    for (int i = 0; i < ${LAMPS}; i++) { vec2 d = p - lamps[i]; pool += exp(-dot(d, d) * 26.); }
    c += (c * 4.2 + vec3(.030, .018, .008)) * vec3(1., .70, .38) * pool * power;`, { lamps: { value: lamps }, power }, `uniform vec2 lamps[${LAMPS}]; uniform float power;`);
  const bulbs = makePieces(new THREE.BoxGeometry(1, 1, 1), matter('glow = vec3(1., .80, .50) * power * 1.1; c = vec3(.1);', { power }, {}, 'uniform float power;'), LAMPS);
  bulbs.place(LAMP_AT.map(([x, z]): Piece => ({ at: [x, 0.42, z - Math.sign(z) * 0.05], size: [0.018, 0.006, 0.026], tint: [0.1, 0.1, 0.1] })));
  view.table.add(floor, houses.mesh, roofs.mesh, posts.mesh, bulbs.mesh, new THREE.LineSegments(wire, new THREE.LineBasicMaterial({ color: 0x14161c })));

  return {
    drag: view.orbit.drag,
    release: view.orbit.release,
    setLight(next) { share = Math.max(0, Math.min(1, next)); },
    frame(dt) {
      range(HOUSES).forEach((i) => {
        const on = ORDER.indexOf(i) < Math.round(share * HOUSES) ? 1 : 0;
        // Each house waits for the one before it, so the dark walks down the street.
        const ahead = ORDER.indexOf(i) / HOUSES;
        lit.value[i] = damp(lit.value[i]!, on, 2.2 + (1 - ahead) * 4, dt);
      });
      power.value = damp(power.value, share > 0.5 ? 1 : 0, 3, dt);
      view.draw(dt);
    },
    resize: view.resize,
    dispose: view.dispose,
  };
}
