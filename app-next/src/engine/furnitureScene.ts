import * as THREE from 'three';
import type { Piece } from '../furniture/build.ts';
import { damp, hand, type Gl, type Scene3D } from './kit.ts';
import type { Turnable } from './orbit.ts';
import { STUDIO } from './studioLight.ts';
import { makeTable, type Operator } from './table.ts';

/**
 * A piece of furniture made of boards (src/furniture), on black glass: it grows and shrinks to its measures, comes apart, is put
 * together step by step, and bends under brass weights that are as big as such weights are. The wood is made here: rings of a
 * trunk that was sawn, so each board and each of its ends has its own.
 */
/** What stands on it: kilos on each level, how much that sinks it in metres, and whether it is too much. */
export type Load = { kilos: number; sinks: number; over: boolean };
export type FurnitureScene = Scene3D & Turnable & {
  build: (pieces: readonly Piece[]) => void;
  /** Only what is put up to this step, with what belongs to it just arriving. Null shows it finished. */
  step: (step: number | null) => void;
  apart: (on: boolean) => void;
  load: (load: Load | null) => void;
  /** Lights these pieces, by their place in what was built. */
  choose: (chosen: readonly number[] | null) => void;
  pick: (x: number, y: number) => number | null;
  film: (operator: Operator | null) => void;
};

/** Sinking is drawn this many times deeper than it is, or nobody would see it. The screen says so. */
export const DEEPER = 6;
const PACE = 5.5;
/** What came from outside has to travel this many times what it moves when it is taken apart. */
const ARRIVES = 1.5;
const BRASS = 8500;
const TALL_FOR_WIDE = 1.5;
const PER_LEVEL = 4;
const MOST_WEIGHTS = 28;
const FEET = 8;
/** How much room is left around it, and how much more once it is apart. */
const AIR = 1.12;
const SPREAD = 0.62;
const FOV = 26;

const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const WOOD = /* glsl */ `
  float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1., 0., 0.)), f.x), mix(hash(i + vec3(0., 1., 0.)), hash(i + vec3(1., 1., 0.)), f.x), f.y),
      mix(mix(hash(i + vec3(0., 0., 1.)), hash(i + vec3(1., 0., 1.)), f.x), mix(hash(i + vec3(0., 1., 1.)), hash(i + vec3(1.)), f.x), f.y), f.z);
  }
  /* p is on the board: along, across, through; metres. seed says from which part of which trunk it was sawn. */
  vec3 wood(vec3 p, float seed, float end) {
    float far = seed * 7.31;
    vec2 heart = vec2((fract(seed * 3.7) - .5) * .17, .045 + .07 * fract(seed * 5.3));
    heart += vec2(noise(vec3(p.x * 1.3, far, 1.)) - .5, noise(vec3(p.x * .9, far, 9.)) - .5) * vec2(.05, .07);
    float r = length(p.yz + heart) + .0035 * noise(vec3(p.x * 5., p.y * 34., far));
    /* Each year: pale and soft in spring, a dark line at its end. */
    float rings = r * 96. + noise(vec3(r * 14., far, 3.)) * 2.2, year = fract(rings);
    /* From afar many years share one point of the screen: there it is their average, not a shimmer. */
    float fine = smoothstep(.75, .22, fwidth(rings));
    float late = mix(.30, smoothstep(.30, .92, year) * smoothstep(1., .94, year), fine);
    float fibre = noise(vec3(p.x * 9., p.y * 900., p.z * 900. + far)) * .55 + noise(vec3(p.x * 34., p.y * 2300., p.z * 2300.)) * .45;
    float heartwood = smoothstep(.115, .045, r + .02 * noise(vec3(p.x * 2., far, 6.)));
    vec3 c = mix(mix(vec3(.500, .262, .098), vec3(.375, .155, .050), heartwood), vec3(.165, .056, .015), late * .80);
    c *= .74 + .46 * mix(.5, fibre, fine);
    c *= .72 + .52 * noise(vec3(p.x * 2.1, p.y * 9., far + 4.));
    c *= mix(vec3(1.), vec3(.60, .50, .43) * (.84 + .32 * noise(vec3(p.y * 900., p.z * 900., far))), end);
    return c * (.78 + .40 * fract(seed * 11.9));
  }`;

const VERTEX = /* glsl */ `
  uniform vec3 size; uniform float bend, under;
  varying vec3 vBoard, vSide, vNormal, vEye; varying float vHigh;
  void main() {
    vBoard = position * size; vSide = normal;
    float along = position.x * 2.;
    vec4 world = modelMatrix * vec4(position, 1.);
    world.y -= bend * (1. - along * along) * (1. - .17 * along * along);
    vHigh = world.y;
    mat3 turn = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz));
    /* Its edges are eased, as sandpaper leaves them: the fragment bends this towards the nearest one. */
    vec3 n = turn * normal;
    if (under > .5) { world.y = -world.y; n.y = -n.y; }
    vec4 seen = viewMatrix * world;
    vNormal = mat3(viewMatrix) * n; vEye = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }`;

const FRAGMENT = /* glsl */ `
  uniform vec3 size; uniform float seed, shown, focus, own, over, under, below, tall; uniform vec2 sway; uniform mat3 facing;
  varying vec3 vBoard, vSide, vNormal, vEye; varying float vHigh;
  ${STUDIO}
  ${WOOD}
  void main() {
    if (shown < .995 && hash(vec3(floor(gl_FragCoord.xy), 1.)) > shown) discard;
    vec3 side = abs(vSide), half_ = size * .5;
    vec3 rim = smoothstep(half_ - .0042, half_, abs(vBoard)) * sign(vBoard) * (1. - side);
    vec3 local = normalize(vSide + rim * 1.05);
    vec3 N = normalize(facing * local), V = normalize(vEye);
    if (under > .5) N = normalize(vNormal);
    vec3 seen; float warm, up;
    float end = side.x;
    vec3 base = wood(vBoard, seed, end);
    /* Oiled and rubbed: the lamp lies on it as a long soft streak, broken by the grain. */
    float sheen = .60 - .34 * end + .10 * dot(base, vec3(.6));
    vec3 c = studioLit(base, sheen, 0., N, V, sway, seen, warm, up);
    c += seen * vec3(1., .86, .66) * .035 * (1. - end);
    /* Under a top, and near the floor, there is less light. */
    c *= .50 + .50 * smoothstep(-.02, .34, vHigh);
    c *= 1. - below * .58 * smoothstep(.20, .0, tall - vHigh);
    c *= mix(1., mix(.20, 1.24, own), focus);
    vec3 ember = vec3(1., .22, .06);
    float middle = 1. - smoothstep(.0, .46, abs(vBoard.x / size.x));
    c = mix(c, c * vec3(1.05, .42, .26) + ember * .16 * middle, over * (.35 + .65 * middle));
    float a = 1.;
    if (under > .5) { a = .34 * exp(-vHigh * 3.4) * shown; }
    gl_FragColor = vec4(developed(c), a);
  }`;

const FLOOR = /* glsl */ `
  uniform vec4 foot[${FEET}]; uniform vec3 body; uniform float shade; varying vec2 at;
  float soft(vec2 p, vec2 b, float s) { vec2 q = smoothstep(b + s, b - s, abs(p)); return q.x * q.y; }
  void main() {
    float r = length(at / vec2(body.x + .95, body.y + 1.05));
    float light = smoothstep(1.15, .0, r);
    vec3 c = mix(vec3(.0014, .0021, .0036), vec3(.030, .025, .021), light * light);
    float dark = .62 * soft(at - vec2(.05, .03) * body.z, body.xy, .05 + .13 * body.z);
    for (int i = 0; i < ${FEET}; i++) dark = max(dark, .92 * soft(at - foot[i].xy, foot[i].zw, .018));
    c *= 1. - dark * shade;
    gl_FragColor = vec4(pow(c, vec3(1. / 2.2)), smoothstep(1.12, .55, r));
  }`;

type Board = { mesh: THREE.Mesh; twin: THREE.Mesh; piece: Piece; at: THREE.Vector3; size: THREE.Vector3; turn: THREE.Quaternion; out: number; shown: number; leaving: boolean; own: number; bend: number; over: number; uniforms: Record<string, THREE.IUniform> };

/** How a board lies: its grain, its width and its thickness, as a turn of a box that has them along x, y and z. */
function lying({ grain, wide, lean = 0 }: Piece): THREE.Quaternion {
  const [x, y] = [AXES[grain], AXES[wide]];
  const basis = new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y));
  return new THREE.Quaternion().setFromAxisAngle(AXES.z, lean).multiply(new THREE.Quaternion().setFromRotationMatrix(basis));
}
/** Which board it is, so that when the measures change each one grows or moves instead of being swapped. */
const named = (pieces: readonly Piece[]) => pieces.map((piece, i) => `${piece.role}-${pieces.slice(0, i).filter(({ role }) => role === piece.role).length}`);
/** What stands in the shade of a top. */
const UNDER = new Set(['leg', 'tie', 'beam', 'cross', 'low', 'rest']);
const CARRIES = new Set(['level', 'top']);

export function createFurnitureScene(gl: Gl, width: number, height: number): FurnitureScene {
  const view = makeTable(gl, width, height, { fov: FOV, far: 4, high: 0.4, turn: -0.62, tilt: 0.3, lowest: 0.03, highest: 1.1 });
  const box = new THREE.BoxGeometry(1, 1, 1, 24, 1, 1);
  const shared = { sway: { value: new THREE.Vector2() }, focus: { value: 0 }, tall: { value: 1 } };
  const boards = new Map<string, Board>();
  let order: string[] = [];
  let built = 0;
  let now: { step: number | null; apart: boolean; load: Load | null; chosen: readonly number[] | null } = { step: null, apart: false, load: null, chosen: null };

  const feet = range(FEET).map(() => new THREE.Vector4(0, 0, -1, -1));
  const ground = { foot: { value: feet }, body: { value: new THREE.Vector3(0.6, 0.24, 0.45) }, shade: { value: 1 } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 at; void main() { at = vec2(position.x, -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: FLOOR, uniforms: ground, transparent: true, depthWrite: false,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -3;
  view.table.add(floor);

  /** The brass weights: how wide and where, one after another. */
  const weights = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1).toNonIndexed(), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vNormal, vEye, vAt; void main() { vAt = position; vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.); vEye = -seen.xyz; vNormal = normalMatrix * normal; gl_Position = projectionMatrix * seen; }',
    fragmentShader: `uniform vec2 sway; varying vec3 vNormal, vEye, vAt; ${STUDIO}
      void main() {
        vec3 seen; float warm, up; vec3 N = normalize(vNormal);
        float r = length(vAt.xz), groove = max(smoothstep(.05, .02, abs(abs(vAt.y) - .30)) * step(.98, r), smoothstep(.05, .0, abs(r - .74)) * step(.49, vAt.y));
        vec3 c = studioLit(vec3(.80, .52, .20), .72, 1., N, normalize(vEye), sway, seen, warm, up);
        gl_FragColor = vec4(developed(c * (1. - .55 * groove)), 1.);
      }`,
    uniforms: shared,
  }), MOST_WEIGHTS);
  weights.frustumCulled = false;
  weights.count = 0;
  view.table.add(weights);
  let heavy = 0;
  let kilos = 1;

  const make = (piece: Piece, key: string): Board => {
    const seed = [...key].reduce((sum, letter, i) => sum + letter.charCodeAt(0) * (i + 1), 0) * 0.0173 % 1;
    const uniforms = { ...shared, size: { value: new THREE.Vector3() }, bend: { value: 0 }, seed: { value: seed }, shown: { value: 0 }, own: { value: 0 }, over: { value: 0 }, below: { value: UNDER.has(piece.role) ? 1 : 0 }, facing: { value: new THREE.Matrix3() } };
    const cast = (under: number) => {
      const mesh = new THREE.Mesh(box, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...uniforms, under: { value: under } }, transparent: under > 0, side: under ? THREE.BackSide : THREE.FrontSide }));
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = under ? -2 : 0;
      view.table.add(mesh);
      return mesh;
    };
    return { mesh: cast(0), twin: cast(1), piece, at: new THREE.Vector3(...piece.at), size: new THREE.Vector3(piece.long, piece.stock.wide, piece.stock.thick), turn: lying(piece), out: built ? 1 : ARRIVES, shown: 0, leaving: false, own: 0, bend: 0, over: 0, uniforms };
  };
  const drop = (key: string) => { const board = boards.get(key)!; [board.mesh, board.twin].forEach((mesh) => { view.table.remove(mesh); (mesh.material as THREE.Material).dispose(); }); boards.delete(key); };

  const reach = { long: 1.2, high: 0.45 };
  const frame = () => {
    const spread = now.apart ? SPREAD : 0;
    const [across, tall] = [reach.long + spread * 1.2 + 0.24, reach.high + spread * (reach.high < 1 ? 0.9 : 0.24)];
    const half = Math.tan((FOV * Math.PI) / 360);
    const aspect = width / height;
    view.look({ far: (AIR * Math.max(across / aspect, tall)) / (2 * half) + 0.3, high: tall * 0.47 });
  };

  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const place = (board: Board, i: number, dt: number) => {
    const { piece, uniforms } = board;
    const [step, from] = [piece.step, piece.from];
    const waits = now.step !== null && step > now.step;
    const away = board.leaving || waits ? ARRIVES : now.apart ? 1 : 0;
    // One after another, so that the eye can follow them.
    const pace = PACE * (1 - 0.45 * ((i % 5) / 5));
    board.out = damp(board.out, away, pace, dt);
    board.shown = damp(board.shown, board.leaving || waits ? 0 : 1, 7, dt);
    board.at.lerp(goal.set(...piece.at), 1 - Math.exp(-9 * dt));
    board.size.lerp(goal.set(piece.long, piece.stock.wide, piece.stock.thick), 1 - Math.exp(-9 * dt));
    board.own = damp(board.own, now.chosen?.includes(i) || (now.step !== null && step === now.step) ? 1 : 0, 6, dt);
    const carries = CARRIES.has(piece.role) && now.load !== null;
    board.bend = damp(board.bend, carries ? now.load!.sinks * DEEPER : 0, 4, dt);
    board.over = damp(board.over, carries && now.load!.over ? 1 : 0, 4, dt);
    spot.set(board.at.x + from[0] * board.out, board.at.y + from[1] * board.out, board.at.z + from[2] * board.out);
    matrix.compose(spot, board.turn, board.size);
    [board.mesh, board.twin].forEach((mesh) => { mesh.matrix.copy(matrix); mesh.visible = board.shown > 0.01; });
    (uniforms.size!.value as THREE.Vector3).copy(board.size);
    uniforms.bend!.value = board.bend;
    uniforms.shown!.value = board.shown;
    uniforms.own!.value = board.own;
    uniforms.over!.value = board.over;
    return board;
  };
  const turned = new THREE.Matrix4();
  const face = (board: Board, camera: THREE.Matrix4) => { (board.uniforms.facing!.value as THREE.Matrix3).setFromMatrix4(turned.multiplyMatrices(camera, new THREE.Matrix4().makeRotationFromQuaternion(board.turn))); };

  const stack = (dt: number) => {
    heavy = damp(heavy, now.load && now.load.kilos > 0 ? 1 : 0, 6, dt);
    if (now.load?.kilos) kilos = damp(kilos, now.load.kilos, 7, dt);
    const each = kilos / PER_LEVEL;
    const wide = Math.cbrt(each / BRASS / (Math.PI * TALL_FOR_WIDE)) * heavy;
    const levels = order.map((key) => boards.get(key)!).filter(({ piece }) => piece.role === 'level');
    const divided = order.some((key) => key.startsWith('wall'));
    const places = levels.flatMap((board) => range(PER_LEVEL).map((i) => {
      const part = ((i + 0.5) / PER_LEVEL) * 2 - 1;
      // Beside the wall in the middle, not in it.
      const along = divided ? Math.sign(part) * (0.24 + Math.abs(part) * 0.62) : part * 0.9;
      const sunk = board.bend * (1 - along * along);
      return [board.at.x + (along * board.size.x) / 2, board.at.y + board.size.z / 2 - sunk + (wide * TALL_FOR_WIDE) / 2, board.at.z + board.piece.from[2] * board.out] as const;
    })).slice(0, MOST_WEIGHTS);
    places.forEach(([x, y, z], i) => weights.setMatrixAt(i, matrix.makeScale(wide, wide * TALL_FOR_WIDE, wide).setPosition(x, y, z)));
    weights.count = heavy > 0.02 ? places.length : 0;
    weights.instanceMatrix.needsUpdate = true;
  };

  const ray = new THREE.Raycaster();
  let looking = new THREE.PerspectiveCamera();
  const placed = view.table;
  return {
    drag: view.orbit.drag,
    release: view.orbit.release,
    build(pieces) {
      const keys = named(pieces);
      [...boards.keys()].filter((key) => !keys.includes(key)).forEach((key) => { boards.get(key)!.leaving = true; });
      pieces.forEach((piece, i) => {
        const before = boards.get(keys[i]!);
        if (before) { Object.assign(before, { piece, leaving: false, turn: lying(piece) }); return; }
        boards.set(keys[i]!, make(piece, keys[i]!));
      });
      order = keys;
      built += 1;
      reach.long = Math.max(...pieces.map(({ at, grain, long }) => (grain === 'x' ? 2 * Math.abs(at[0]) + long : 0)));
      reach.high = Math.max(...pieces.map(({ at, grain, long, stock }) => at[1] + (grain === 'y' ? long / 2 : stock.thick / 2)));
      const stands = pieces.filter(({ role }) => role === 'leg' || role === 'side').slice(0, FEET);
      feet.forEach((foot, i) => { const piece = stands[i]; const flat = piece?.role === 'side'; foot.set(...(piece ? [piece.at[0], piece.at[2], (flat ? piece.stock.thick : piece.stock.wide) / 2, (flat ? piece.stock.wide : piece.stock.thick) / 2] as const : [0, 0, -1, -1] as const)); });
      const deep = Math.max(...pieces.map(({ at, role, stock }) => (role === 'top' || role === 'side' ? Math.abs(at[2]) + stock.wide / 2 : 0)));
      ground.body.value.set(reach.long / 2, deep, Math.min(1, reach.high));
      shared.tall.value = reach.high;
      frame();
    },
    step(step) { now = { ...now, step }; },
    apart(on) { now = { ...now, apart: on }; frame(); },
    load(load) { now = { ...now, load }; },
    choose(chosen) { now = { ...now, chosen }; },
    pick(x, y) {
      ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), looking);
      const hit = ray.intersectObjects(order.map((key) => boards.get(key)!.mesh).filter((mesh) => mesh.visible), false)[0];
      return hit ? order.findIndex((key) => boards.get(key)!.mesh === hit.object) : null;
    },
    film: view.film,
    frame(dt) {
      shared.sway.value.set(hand.x, hand.y);
      shared.focus.value = damp(shared.focus.value, now.chosen ? 1 : now.step !== null ? 0.45 : 0, 5, dt);
      ground.shade.value = damp(ground.shade.value, now.apart ? 0.5 : 1, 4, dt);
      [...boards.keys()].filter((key) => boards.get(key)!.leaving && boards.get(key)!.shown < 0.02).forEach(drop);
      const all = [...boards.entries()].map(([key, board]) => place(board, order.indexOf(key), dt));
      stack(dt);
      looking = view.camera;
      looking.updateMatrixWorld();
      const seen = new THREE.Matrix4().multiplyMatrices(looking.matrixWorldInverse, placed.matrixWorld);
      all.forEach((board) => face(board, seen));
      view.draw(dt);
    },
    resize(w, h) { width = w; height = h; view.resize(w, h); frame(); },
    dispose() { view.dispose(); },
  };
}
