import * as THREE from 'three';
import { damp, hand, disposeTree, makeRenderer, type Gl, type Scene3D } from './kit.ts';
import { makePieces, type Piece } from './parts.ts';
import { bringPicture, type Picture } from './picture.ts';

/**
 * A market street at dusk, walked with a thumb. Every stall is somebody who is really selling: their
 * photo hangs in it under a lit lamp. The ones nobody has taken yet stand closed and dark. All the light
 * on the walls, the wet stones and the cloth comes from those lamps and from what is left of the day at
 * the end of the street, so the street is as bright as the town is busy.
 */
export type Spot = { x: number; y: number; size: number };
export type StreetScene = Scene3D & {
  /** The stalls from the beginning of the street on, and whether each is taken. */
  setStalls: (taken: readonly boolean[]) => void;
  /** What hangs in a stall: a small photo already on the phone (or, in a browser, any picture it can draw), and its width over its height. */
  setPhoto: (stall: number, picture: Picture, ratio: number) => void;
  /** A thumb on the street: how far it moved, as a share of the view. Up walks on, sideways looks around. */
  drag: (x: number, y: number) => void;
  /** The thumb leaves, still moving at this speed (shares of the view a second). */
  release: (x: number, y: number) => void;
  /** Walks up to a stall and stands before it, or goes back to the middle of the street. */
  visit: (stall: number | null) => void;
  /** The pair of stalls the walker is passing. */
  row: () => number;
  /** Where a stall's sign goes on the view, 0 to 1, and how large it is seen; null while it is behind or too far. */
  sign: (stall: number) => Spot | null;
  /** The middle of the frame where a stall's photo hangs, on the view; null while it cannot be seen. */
  frameOf: (stall: number) => Spot | null;
  /** How far a free stall has woken for whoever stands before it, from 0 (shutter down) to 1. */
  awake: (stall: number) => number;
  /** The stall under a finger, if any. */
  hit: (x: number, y: number) => number | null;
};

const MOST_ROWS = 12;
const MOST = MOST_ROWS * 2;
const FIRST = 3.6;
const APART = 2.75;
/** How far from the middle the stalls stand, and how much they turn towards who comes. */
const ASIDE = 1.92;
const TURN = 0.62;
const WALL = 3.15;
const LAMP = { y: 2.02, z: 0.28 };
const EYE = 1.58;
/** Where the walk begins: far enough back for the first stalls to be seen whole on an upright screen. */
const START = 3.7;
/** Standing before a stall: how far, and looking down enough for what is told about it to fit underneath. */
const BEFORE = { far: 3.05, tilt: -0.2 };
/** Walking, the eyes are a little down: more street and less sky on an upright screen. */
const AHEAD = -0.07;
/** A free stall's shutter: how tall it is, where it hangs from, and how much of it is left when rolled up. */
const SHUTTER = { tall: 1.22, top: 2.09, rolled: 0.11 };
/** An empty stall lights up for its visitor, but less than one that is open for business. */
const WELCOME = 0.82;
/** The street lights up as it is entered, pair by pair: when the first lamps come on, and how long until the next ones. */
const DUSK = { first: 0.35, next: 0.24 };
/** One comes in from this much further back and higher, and settles at the height of the eyes. */
const COMING = { back: 1.9, up: 0.55, tilt: -0.05 };
const FRUITS = 21;
const FLAGS = 13;

const HEAD = /* glsl */ `
  precision highp float;
  uniform float time, rows, last; uniform vec3 eye; uniform float taken[${MOST}];
  varying vec3 vP, vN, vAt, vTint, vSize; varying vec4 vFact;
  const vec3 FIRE = vec3(1., .60, .27);
  const vec3 HAZE = vec3(.060, .064, .098);
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
  float rough(vec2 p) { return noise(p) * .52 + noise(p * 2.3 + 7.) * .30 + noise(p * 5.1 + 3.) * .18; }
  vec3 lampAt(float row, float side) {
    float s = side * 2. - 1.;
    return vec3(s * (${ASIDE.toFixed(3)} - ${(LAMP.z * Math.sin(TURN)).toFixed(4)}), ${LAMP.y.toFixed(3)}, -(${FIRST.toFixed(3)} + row * ${APART.toFixed(3)}) + ${(LAMP.z * Math.cos(TURN)).toFixed(4)});
  }
  /* The day that is left: blue from above, and the last orange at the far end of the street. */
  vec3 day(vec3 N, vec3 albedo) {
    vec3 c = albedo * mix(vec3(.034, .038, .056), vec3(.110, .132, .205), N.y * .5 + .5);
    return c + albedo * vec3(.46, .22, .10) * pow(max(dot(N, normalize(vec3(0., .22, -1.))), 0.), 1.5) * .55;
  }
  vec3 lamps(vec3 P, vec3 N, vec3 V, vec3 albedo, float gloss, float tight) {
    vec3 sum = vec3(0.);
    float near = clamp(floor((-P.z - ${FIRST.toFixed(3)}) / ${APART.toFixed(3)} + .5), 0., rows - 1.);
    for (int i = -1; i <= 1; i++) for (int s = 0; s < 2; s++) {
      float r = near + float(i);
      if (r < 0. || r >= rows) continue;
      float on = taken[int(r) * 2 + s];
      if (on < .01) continue;
      vec3 L = lampAt(r, float(s)) - P;
      float d2 = dot(L, L);
      L *= inversesqrt(d2);
      /* The shade throws it down: above the lamp there is only what comes through the cloth. */
      float down = mix(.16, 1., smoothstep(-.30, .22, L.y));
      float fall = on * down / (.35 + d2 * 1.15);
      sum += FIRE * fall * (albedo * max(dot(N, L) * .86 + .14, 0.) * 3.1 + gloss * pow(max(dot(N, normalize(L + V)), 0.), tight));
    }
    return sum;
  }
  vec4 seen(vec3 c, float far) {
    float mist = 1. - exp(-far * far * .0021);
    c = mix(c, HAZE + vec3(.16, .075, .035) * smoothstep(8., 34., far), mist);
    c += (hash(gl_FragCoord.xy) - .5) * .006;
    return vec4(pow(max(c, 0.), vec3(.80)), 1.);
  }
`;

const VERTEX = /* glsl */ `
  attribute vec3 tint; attribute vec4 fact; uniform float time;
  varying vec3 vP, vN, vAt, vTint, vSize; varying vec4 vFact;
  void main() {
    #ifdef USE_INSTANCING
      mat4 own = modelMatrix * instanceMatrix; vTint = tint; vFact = fact;
    #else
      mat4 own = modelMatrix; vTint = vec3(1.); vFact = vec4(0.);
    #endif
    vSize = vec3(length(own[0].xyz), length(own[1].xyz), length(own[2].xyz));
    vec3 at = position;
    #ifdef SWAYS
      /* Held by its upper edge: the lower it is, the more the air moves it. */
      at.z += sin(time * 1.7 + own[3].x * 2.1 + own[3].z) * .35 * (.5 - position.y);
    #endif
    vec4 p = own * vec4(at, 1.);
    vP = p.xyz; vN = normalize(mat3(own) * (normal / (vSize * vSize))); vAt = position;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

/** `paint` sets `c` (the colour in its own right) and may change `N`, `gloss`, `tight` and `glow` (light it lets through or gives off). */
const PAINT = {
  wood: `float along = vSize.x > vSize.y ? vAt.x * vSize.x : vAt.y * vSize.y; float across = vSize.x > vSize.y ? vAt.y * vSize.y + vAt.z * vSize.z : vAt.x * vSize.x + vAt.z * vSize.z;
    float board = across * 7.; float vein = rough(vec2(along * 1.6 + floor(board) * 3.7, across * 46.));
    c = vTint * (.58 + .72 * vein); c *= mix(1., .42 + .58 * smoothstep(.0, .07, abs(fract(board) - .5) - .0), vFact.x * step(.43, abs(fract(board) - .5))); gloss = .10;`,
  cloth: `float stripe = smoothstep(.0, .10, abs(fract(vAt.x * 3.5 + .25) - .5) - .25);
    c = mix(vTint, vec3(.54, .47, .36), stripe); c *= .86 + .22 * noise(vAt.xy * vec2(120., 90.));
    /* The lamp behind the cloth: it lets the light through, more where it is stretched over it. */
    vec2 off = vec2(vAt.x, vAt.z - .3); glow = c * FIRE * vFact.x * (gl_FrontFacing ? .95 : 1.55) * exp(-dot(off, off) * 1.5);`,
  iron: `c = vec3(.050, .052, .058); gloss = .9; tight = 24.;`,
  bulb: `c = vec3(0.); glow = mix(vec3(.02), vec3(1.5, 1.12, .66), vFact.x);`,
  fruit: `c = vTint * (.75 + .4 * noise(vAt.xy * 5. + vTint.xy * 40.)); gloss = .22; tight = 28.;`,
  flag: `c = vTint; glow = vTint * .035;`,
} as const;

const WALLS = /* glsl */ `
  float side = step(0., vP.x);
  float run = -vP.z / 4.35 + side * .37, house = floor(run), u = fract(run);
  float pick = hash(vec2(house, side * 7. + 2.));
  vec3 wash = pick < .18 ? vec3(.40, .165, .095) : pick < .36 ? vec3(.45, .29, .105) : pick < .52 ? vec3(.085, .235, .235) : pick < .68 ? vec3(.29, .080, .095) : pick < .84 ? vec3(.095, .155, .295) : vec3(.42, .37, .27);
  float y = vP.y, worn = rough(vec2(vP.z * 1.3, y * 1.1 + pick * 9.));
  c = wash * (.70 + .55 * worn);
  c = mix(c, vec3(.36, .33, .28), smoothstep(.66, .78, rough(vec2(vP.z * 2.1 + 4., y * 1.7))) * .45);
  float plinth = smoothstep(.02, -.02, y - .72);
  c = mix(c, wash * .40, plinth); c *= 1. - .6 * smoothstep(.012, .0, abs(y - .72));
  /* A door with its arch, and a window with its bars. */
  vec2 d = vec2((u - .30) * 4.35, y);
  float arch = d.y < 1.95 ? abs(d.x) - .55 : length(vec2(d.x, d.y - 1.95)) - .55;
  float leaf = smoothstep(.012, -.012, arch);
  vec3 door = mix(vec3(.10, .055, .032), vec3(.17, .095, .052), rough(vec2(d.x * 26., d.y * 1.4)));
  door *= .45 + .55 * smoothstep(.0, .03, abs(fract(d.x * 3.6) - .5)); door *= .5 + .5 * smoothstep(.0, .02, abs(d.x));
  c = mix(c, vec3(.44, .40, .33) * (.8 + .3 * worn), smoothstep(.17, .15, arch) * (1. - leaf)); c = mix(c, door * smoothstep(-.02, -.20, arch) + door * .25, leaf);
  vec2 w = vec2((u - .74) * 4.35, y - 1.72);
  float frame = max(abs(w.x) - .50, abs(w.y) - .72), hole = max(abs(w.x) - .39, abs(w.y) - .61);
  float home = step(.62, hash(vec2(house, side + 3.)));
  vec3 inside = mix(vec3(.018, .022, .034), vec3(.42, .235, .095) * (.55 + .45 * noise(w * 3.)), home);
  c = mix(c, vec3(.44, .40, .33) * (.8 + .3 * worn), smoothstep(.01, -.01, frame));
  float pane = smoothstep(.008, -.008, hole);
  float bars = smoothstep(.020, .010, abs(fract(w.x * 7.6) - .5) / 7.6 * 1.6);
  c = mix(c, vec3(.0), pane); glow = mix(vec3(0.), inside * .62, pane * (1. - bars));
  float ledge = smoothstep(.045, .035, abs(y - 3.62)); c = mix(c, vec3(.42, .38, .31), ledge);
  c *= .35 + .65 * smoothstep(3.95, 3.45, y); c *= .55 + .45 * smoothstep(.0, .35, y);
  N = normalize(N + vec3(0., (noise(vec2(vP.z, y) * 14.) - .5) * .25, (noise(vec2(vP.z, y) * 14. + 9.) - .5) * .25));`;

const STONES = /* glsl */ `
  /* Round stones worn by feet, laid close and still wet. */
  vec2 q = vP.xz * vec2(5.2, 4.6); q.x += .5 * mod(floor(q.y), 2.);
  vec2 cell = floor(q), f = fract(q) - .5;
  float best = 9., second = 9.; vec2 to = vec2(0.); float who = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)); vec2 h = vec2(hash(cell + o), hash(cell + o + 31.)) - .5;
    vec2 r = o + h * .62 - f; float dd = dot(r, r);
    if (dd < best) { second = best; best = dd; to = r; who = hash(cell + o + 5.); } else if (dd < second) second = dd;
  }
  float edge = sqrt(second) - sqrt(best); float gap = smoothstep(.0, .20, edge), dome = 1. - smoothstep(.02, .34, edge);
  float calm = exp(-length(vP - eye) * .055);
  N = normalize(vec3(-to.x * (.35 + 2.1 * dome) * calm, 1., -to.y * (.35 + 2.1 * dome) * calm));
  c = mix(vec3(.080, .076, .076), vec3(.165, .150, .140), who) * mix(.30, 1., gap) * (.8 + .4 * noise(vP.xz * 21.));
  gloss = mix(.25, 2.3, gap) * (.55 + .75 * smoothstep(.35, .7, rough(vP.xz * .55))); tight = mix(30., 11., 1. - calm);
  /* The last of the day lies along the wet street. */
  vec3 R = reflect(-V, N); glow = vec3(.50, .235, .105) * pow(max(dot(R, normalize(vec3(0., .16, -1.))), 0.), 14.) * .34 * gap;
  /* What stands on it takes its light away. */
  float row = clamp(floor((-vP.z - ${FIRST.toFixed(3)}) / ${APART.toFixed(3)} + .5), 0., rows - 1.), hand = step(0., vP.x) * 2. - 1.;
  vec2 from = vP.xz - vec2(hand * ${ASIDE.toFixed(3)}, -(${FIRST.toFixed(3)} + row * ${APART.toFixed(3)}));
  float s = sin(hand * ${TURN.toFixed(3)}), k = cos(hand * ${TURN.toFixed(3)}); vec2 local = vec2(from.x * k + from.y * s, -from.x * s + from.y * k);
  float under = max(abs(local.x) - .98, abs(local.y) - .42);
  shade = mix(.20, 1., smoothstep(-.10, .42, under)) * (.45 + .55 * smoothstep(${WALL.toFixed(3)}, ${(WALL - 0.7).toFixed(3)}, abs(vP.x)));`;

const TILES = /* glsl */ `
  float col = vP.z * 5.2, line = vAt.y * 9.; float barrel = sin(fract(col) * 3.14159);
  c = mix(vec3(.17, .075, .048), vec3(.31, .135, .080), hash(vec2(floor(col), floor(line)))) * (.28 + .72 * barrel) * (.72 + .28 * smoothstep(.0, .22, fract(line)));
  N = normalize(N + vec3(0., 0., cos(fract(col) * 3.14159) * .7)); gloss = .10;`;

const SKY = /* glsl */ `
  varying vec3 vP; uniform vec3 eye; uniform float last;
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }
  void main() {
    vec3 d = normalize(vP - eye);
    float h = max(d.y, 0.), front = pow(max(-d.z, 0.), 6.);
    vec3 c = mix(vec3(.085, .098, .160), vec3(.012, .018, .042), smoothstep(.0, .62, h));
    c = mix(c, vec3(.62, .29, .115), exp(-h * 6.4) * (.10 + .74 * front));
    c = mix(c, vec3(.88, .56, .27), exp(-h * 17.) * .55 * front);
    float bank = smoothstep(.40, .80, noise(d.x * 5. + h * 21.) * .6 + noise(d.x * 13. + h * 34.) * .4) * smoothstep(.05, .13, h) * smoothstep(.36, .20, h);
    c = mix(c, mix(vec3(.060, .062, .096), vec3(.50, .20, .085), front * exp(-h * 5.)), bank * .55);
    gl_FragColor = vec4(pow(c, vec3(.80)), 1.);
  }`;

/** The church that closes the street: two towers against what is left of the day, and a lamp over its door. */
const CHURCH = /* glsl */ `
  varying vec2 at;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
  float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return max(d.x, d.y); }
  void main() {
    vec2 p = vec2((at.x - .5) * 11., at.y * 9.);
    vec2 t = vec2(abs(p.x) - 2.55, p.y);
    float body = box(p - vec2(0., 2.1), vec2(3.5, 2.1));
    float gable = p.y < 4.2 ? 9. : max(p.y - 4.2 - 1.05 * sqrt(max(0., 1. - pow(p.x / 1.75, 2.))), abs(p.x) - 1.75);
    float tower = box(t - vec2(0., 2.8), vec2(.92, 2.8));
    float belfry = box(t - vec2(0., 5.95), vec2(.74, .62));
    float dome = max(length(vec2(t.x, (t.y - 6.5) * .82)) - .70, 6.5 - t.y);
    float cross_ = min(box(t - vec2(0., 7.62), vec2(.030, .30)), box(t - vec2(0., 7.70), vec2(.13, .030)));
    cross_ = min(cross_, min(box(p - vec2(0., 5.62), vec2(.035, .36)), box(p - vec2(0., 5.72), vec2(.16, .035))));
    float all = min(min(min(body, gable), min(tower, belfry)), min(dome, cross_));
    float a = smoothstep(.015, -.015, all);
    if (a < .01) discard;
    vec3 c = vec3(.105, .090, .096) * (.75 + .5 * noise(p * 2.3)) * (.55 + .45 * smoothstep(0., 5., p.y));
    c = mix(c, vec3(.062, .056, .066), smoothstep(.03, .0, abs(tower)) * .7);
    c = mix(c, vec3(.060, .054, .064), step(abs(p.y - 4.2), .05) + step(abs(p.y - 2.7), .035));
    float bell = max(abs(t.x) - .30, max(5.62 - t.y, t.y - 6.02 - sqrt(max(0., .09 - t.x * t.x))));
    c = mix(c, vec3(.50, .245, .105), smoothstep(.02, -.02, bell) * .75);
    float door = max(abs(p.x) - .68, p.y - 1.55 - sqrt(max(0., .4624 - p.x * p.x)));
    c = mix(c, vec3(.50, .29, .125) * (.55 + .45 * noise(p * 5.)), smoothstep(.02, -.02, door));
    float niche = length(p - vec2(0., 3.42)) - .36; c = mix(c, vec3(.040, .038, .050), smoothstep(.02, -.02, niche));
    c += vec3(.95, .55, .24) * exp(-pow(length(p - vec2(0., .4)) / 1.7, 2.)) * .22;
    gl_FragColor = vec4(pow(c, vec3(.80)), a);
  }`;

const PICTURE = /* glsl */ `
  uniform sampler2D map; uniform float shown, ratio;
  void paint(vec2 at, out vec3 c) {
    const float WIDE = ${(1.42 / 1.12).toFixed(4)};
    vec2 uv = at + .5;
    uv = ratio > WIDE ? vec2((uv.x - .5) * WIDE / ratio + .5, uv.y) : vec2(uv.x, (uv.y - .5) * ratio / WIDE + .5);
    vec3 photo = pow(texture2D(map, uv).rgb, vec3(1.9));
    float weave = noise(at * vec2(190., 160.)) * .5 + noise(at * vec2(40., 9.)) * .5;
    c = mix(vec3(.085, .050, .038) * (.7 + .5 * weave), photo, shown);
  }`;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const hash = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const WOOD: [number, number, number] = [0.27, 0.15, 0.085];
const CLOTHS: ReadonlyArray<[number, number, number]> = [[0.30, 0.055, 0.050], [0.06, 0.20, 0.21], [0.42, 0.26, 0.07], [0.07, 0.12, 0.27], [0.14, 0.22, 0.09]];
const PRODUCE: ReadonlyArray<[number, number, number]> = [[0.62, 0.29, 0.05], [0.50, 0.065, 0.040], [0.22, 0.34, 0.06], [0.44, 0.17, 0.26], [0.55, 0.42, 0.08], [0.09, 0.15, 0.05]];
const BUNTING: ReadonlyArray<[number, number, number]> = [[0.55, 0.37, 0.12], [0.36, 0.07, 0.09], [0.06, 0.24, 0.25], [0.50, 0.44, 0.33]];

/** The awning: cloth pulled from the back of the stall to the front, hanging a little, with a wavy edge. */
function awning(): THREE.BufferGeometry {
  const [across, along] = [70, 7];
  const wide = 1.12;
  const point = (u: number, v: number): [number, number, number] => {
    const x = (u - 0.5) * 2 * wide;
    if (v <= 1) return [x, 2.56 - 0.44 * v - 0.055 * Math.sin(Math.PI * v), -0.52 + 1.42 * v];
    return [x, 2.12 - (v - 1) * (0.17 + 0.055 * Math.abs(Math.cos(u * Math.PI * 7))), 0.90 + (v - 1) * 0.02];
  };
  const shape = new THREE.PlaneGeometry(1, 1, across, along + 1);
  const at = shape.getAttribute('position');
  range(at.count).forEach((i) => { const row = Math.floor(i / (across + 1)); at.setXYZ(i, ...point((i % (across + 1)) / across, row <= along ? row / along : 2)); });
  shape.computeVertexNormals();
  return shape;
}

const flag = (): THREE.BufferGeometry => {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([-0.5, 0.5, 0, 0, -0.5, 0, 0.5, 0.5, 0]), 3));
  shape.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  return shape;
};

type Stand = { x: number; z: number; turn: number };
const standOf = (stall: number): Stand => { const side = stall % 2 ? 1 : -1; return { x: side * ASIDE, z: -(FIRST + Math.floor(stall / 2) * APART), turn: -side * TURN }; };
/** A place on a stall, in the street's own measures. */
function on({ x, z, turn }: Stand, at: readonly [number, number, number]): [number, number, number] {
  return [x + at[0] * Math.cos(turn) + at[2] * Math.sin(turn), at[1], z - at[0] * Math.sin(turn) + at[2] * Math.cos(turn)];
}

/** How far one looks around by tipping the phone: a step aside, and a turn of the head. */
const PEEK = { aside: 0.16, turn: 0.055, up: 0.035 };

export function createStreetScene(gl: Gl, width: number, height: number): StreetScene {
  const renderer = makeRenderer(gl, width, height);
  renderer.setClearColor(0x05070b, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(64, width / height, 0.08, 90);
  camera.rotation.order = 'YXZ';
  const taken = range(MOST).map(() => 0);
  const lit = range(MOST).map(() => 0);
  const wake = range(MOST).map(() => 0);
  const shared = { time: { value: 0 }, rows: { value: 1 }, last: { value: 0 }, eye: { value: new THREE.Vector3() }, taken: { value: lit } };
  const material = (paint: string, extra: THREE.ShaderMaterialParameters = {}, uniforms: Record<string, THREE.IUniform> = {}, head = '') => new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    uniforms: { ...shared, ...uniforms },
    fragmentShader: `${HEAD}${head}
      void main() {
        vec3 N = normalize(vN), V = normalize(eye - vP), c = vTint, glow = vec3(0.); float gloss = 0., tight = 40., shade = 1.;
        if (!gl_FrontFacing) N = -N;
        ${paint}
        gl_FragColor = seen((day(N, c) * 1.35 + lamps(vP, N, V, c, gloss, tight) * 1.25) * shade + glow, length(eye - vP));
      }`,
    ...extra,
  });

  const both = { side: THREE.DoubleSide };
  const wood = makePieces(new THREE.BoxGeometry(1, 1, 1), material(PAINT.wood), MOST * 22);
  const shutters = makePieces(new THREE.BoxGeometry(1, 1, 1), material(PAINT.wood), MOST);
  const cloth = makePieces(awning(), material(PAINT.cloth, both), MOST);
  const iron = makePieces(new THREE.CylinderGeometry(0.045, 0.17, 0.13, 22, 1, true), material(PAINT.iron, both), MOST);
  const bulb = makePieces(new THREE.SphereGeometry(0.046, 18, 14), material(PAINT.bulb), MOST);
  const fruit = makePieces(new THREE.SphereGeometry(0.5, 12, 9), material(PAINT.fruit), MOST * FRUITS);
  const flags = makePieces(flag(), material(PAINT.flag, { ...both, defines: { SWAYS: '' } }), MOST_ROWS * FLAGS);
  scene.add(wood.mesh, shutters.mesh, cloth.mesh, iron.mesh, bulb.mesh, fruit.mesh, flags.mesh);

  const long = FIRST + MOST_ROWS * APART + START + 16;
  const planes: Array<[string, THREE.Mesh]> = [];
  const plane = (w: number, h: number, paint: string, place: (mesh: THREE.Mesh) => void) => { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material(paint, both)); place(mesh); scene.add(mesh); planes.push([paint === STONES ? 'stones' : paint === WALLS ? 'walls' : 'tiles', mesh]); return mesh; };
  const middle = START + 5 - long / 2;
  plane(WALL * 2, long, STONES, (mesh) => { mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, 0, middle); });
  [-1, 1].forEach((side) => {
    plane(long, 4, WALLS, (mesh) => { mesh.rotation.y = -side * Math.PI / 2; mesh.position.set(side * WALL, 2, middle); });
    plane(long, 2.3, TILES, (mesh) => { mesh.rotation.order = 'YXZ'; mesh.rotation.set(-Math.PI / 2 + 0.62, -side * Math.PI / 2, 0); mesh.position.set(side * (WALL + 0.42), 4.38, middle); });
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 16), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = (projectionMatrix * viewMatrix * p).xyww; }', fragmentShader: SKY, uniforms: shared, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth }));
  // As far as can be, and last: it is only painted where no house is before it.
  sky.renderOrder = 10;
  const church = new THREE.Mesh(new THREE.PlaneGeometry(11, 9), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: CHURCH, transparent: true, depthWrite: false }));
  church.renderOrder = -1;
  scene.add(sky, church);

  const blank = new THREE.DataTexture(new Uint8Array([20, 14, 10, 255]), 1, 1);
  blank.needsUpdate = true;
  const pictures = range(MOST).map((stall) => {
    const own = { map: { value: blank as THREE.Texture }, shown: { value: 0 }, ratio: { value: 1 } };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.12), material(`paint(vAt.xy / vec2(1.42, 1.12), c); gloss = .05;
        /* A product has to be seen in its own colours: half of its light is white, from a second bulb over the picture. */
        glow = c * shown * (.52 + .26 * smoothstep(-.6, .6, vAt.y)); c *= mix(1., .30, shown);`, {}, own, PICTURE));
    const stand = standOf(stall);
    mesh.position.set(...on(stand, [0, 1.52, -0.36]));
    mesh.rotation.y = stand.turn;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, own, goal: 0, drop: null as (() => void) | null };
  });

  const watched = ((globalThis as { WATCH?: string[] }).WATCH ?? []);
  if (watched.length && !watched.includes('all')) {
    const kept = new Set(watched);
    const named: Array<[string, THREE.Object3D]> = [['wood', wood.mesh], ['shutters', shutters.mesh], ['cloth', cloth.mesh], ['iron', iron.mesh], ['bulb', bulb.mesh], ['fruit', fruit.mesh], ['flags', flags.mesh], ['sky', sky], ['church', church], ...planes.map(([name, mesh]) => [name, mesh] as [string, THREE.Object3D]), ...pictures.map(({ mesh }) => ['pictures', mesh] as [string, THREE.Object3D])];
    named.forEach(([name, mesh]) => { if (!kept.has(name)) scene.remove(mesh); });
  }
  console.warn(`[watch] street built: ${watched.join('.') || 'whole'}`);
  let count = 0;
  const body = { z: START, x: 0, turn: 0, tilt: AHEAD, speed: 0, spin: 0 };
  let held = false;
  let coming = 1;
  /** When the first sellers were known: the street lights up from then, however long their names took to arrive. */
  let opened: number | null = null;
  let visiting: number | null = null;
  let step = 0;
  const end = () => -(FIRST + (Math.ceil(count / 2) - 1) * APART) - 1.2;

  const plank = (stand: Stand, at: [number, number, number], size: [number, number, number], shade = 1, boards = 0): Piece => ({ at: on(stand, at), size, turn: stand.turn, tint: [WOOD[0] * shade, WOOD[1] * shade, WOOD[2] * shade], fact: [boards, 0, 0, 0] });

  /** One stall's wood: posts, counter and the frame of its picture, with its crates when somebody sells there. */
  const carpentry = (stall: number): Piece[] => {
    const stand = standOf(stall);
    const box = (at: [number, number, number], size: [number, number, number], shade = 1, boards = 0) => plank(stand, at, size, shade, boards);
    const posts = [[-0.98, -0.44, 2.54], [0.98, -0.44, 2.54], [-0.98, 0.72, 2.16], [0.98, 0.72, 2.16]].map(([x, z, tall]) => box([x!, tall! / 2, z!], [0.066, tall!, 0.066], 0.8));
    // Each front was painted once, in the owner's colour, and has worn since.
    const paint = CLOTHS[Math.floor(hash(stall * 4.3 + 1) * CLOTHS.length)]!;
    const front = { ...box([0, 0.42, 0.40], [1.96, 0.80, 0.56], 1, 1), tint: paint.map((value, i) => value * 0.62 + WOOD[i]! * 0.42) as [number, number, number] };
    const counter = [front, box([0, 0.845, 0.42], [2.08, 0.05, 0.68], 1.35)];
    const frame = [box([0, 2.11, -0.35], [1.54, 0.06, 0.05], 2.1), box([0, 0.93, -0.35], [1.54, 0.06, 0.05], 2.1), box([-0.74, 1.52, -0.35], [0.06, 1.24, 0.05], 2.1), box([0.74, 1.52, -0.35], [0.06, 1.24, 0.05], 2.1)];
    if (!taken[stall]) return [...posts, ...counter, ...frame];
    const crates = [-0.64, 0, 0.64].flatMap((x) => [box([x, 0.905, 0.62], [0.54, 0.09, 0.02], 1.5), box([x, 0.935, 0.22], [0.54, 0.15, 0.02], 1.5), box([x - 0.27, 0.92, 0.42], [0.02, 0.11, 0.40], 1.4), box([x + 0.27, 0.92, 0.42], [0.02, 0.11, 0.40], 1.4)]);
    return [...posts, ...counter, ...crates, ...frame];
  };
  /** What changes with the light: a lamp and the cloth over it, and the shutter of a free stall that wakes for a visitor. */
  const dress = () => {
    const stalls = range(count);
    const light = (stall: number) => lit[stall]!;
    shutters.place(stalls.filter((stall) => !taken[stall]).map((stall) => {
      const tall = SHUTTER.tall + (SHUTTER.rolled - SHUTTER.tall) * wake[stall]!;
      return plank(standOf(stall), [0, SHUTTER.top - tall / 2, 0.30], [1.92, tall, 0.05 + 0.07 * wake[stall]!], 0.62, 1);
    }));
    cloth.place(stalls.map((stall) => { const stand = standOf(stall); return { at: [stand.x, 0, stand.z], size: [1, 1, 1], turn: stand.turn, tint: CLOTHS[Math.floor(hash(stall * 1.9 + 4) * CLOTHS.length)]!, fact: [light(stall), 0, 0, 0] }; }));
    bulb.place(stalls.map((stall) => ({ at: on(standOf(stall), [0, LAMP.y + 0.115, LAMP.z]), size: [1, 0.8, 1], tint: [0, 0, 0], fact: [light(stall), 0, 0, 0] })));
  };
  const produce = (stall: number): Piece[] => {
    if (!taken[stall]) return [];
    const stand = standOf(stall);
    return range(FRUITS).map((i) => {
      const crate = Math.floor(i / 7);
      const kind = PRODUCE[Math.floor(hash(stall * 3.1 + crate) * PRODUCE.length)]!;
      const [col, line] = [(i % 7) % 4, Math.floor((i % 7) / 4)];
      const size = 0.125 + hash(stall + i * 1.7) * 0.03;
      return { at: on(stand, [(crate - 1) * 0.64 - 0.19 + col * 0.127 + line * 0.06, 0.90 + size / 2 + (hash(i + stall) > 0.7 ? 0.06 : 0), 0.32 + line * 0.17 + hash(i * 2.3 + stall) * 0.04]), size: [size, size * 0.92, size], turn: hash(i) * 6, tint: kind.map((value) => value * (0.8 + hash(i * 5.1 + stall) * 0.45)) as [number, number, number] };
    });
  };

  const build = () => {
    const stalls = range(count);
    const rows = Math.ceil(count / 2);
    shared.rows.value = Math.max(1, rows);
    wood.place(stalls.flatMap(carpentry));
    dress();
    iron.place(stalls.map((stall) => ({ at: on(standOf(stall), [0, LAMP.y + 0.10, LAMP.z]), size: [1, 1, 1], tint: [0.05, 0.05, 0.05] })));
    fruit.place(stalls.flatMap(produce));
    // Strings of paper flags from house to house, one between every two pairs of stalls.
    flags.place(range(rows).flatMap((row) => range(FLAGS).map((i): Piece => {
      const u = (i + 0.5) / FLAGS;
      const slant = (hash(row + 2) - 0.5) * 1.6;
      return { at: [(u - 0.5) * 2 * (WALL + 0.1), 3.62 - 0.62 * Math.sin(Math.PI * u) - 0.11, -(FIRST + (row - 0.42) * APART) + slant * (u - 0.5)], size: [0.27, 0.24, 0.27], turn: slant * 0.18, tint: BUNTING[(i + row) % BUNTING.length]! };
    })));
    pictures.forEach(({ mesh }, stall) => { mesh.visible = stall < count; });
    church.position.set(0, 4.35, end() - 11.5);
  };

  const spot = new THREE.Vector3();
  const project = (at: [number, number, number]): Spot | null => {
    spot.set(...at);
    const far = spot.distanceTo(camera.position);
    spot.project(camera);
    return spot.z < 1 && far > 0.4 ? { x: (spot.x + 1) / 2, y: (1 - spot.y) / 2, size: 1 / far } : null;
  };
  const SEEN = 10.5;

  return {
    setStalls(next) { count = Math.min(MOST, next.length); range(MOST).forEach((i) => { taken[i] = i < count && next[i] ? 1 : 0; }); if (taken.some(Boolean)) opened ??= shared.time.value; build(); },
    setPhoto(stall, picture, ratio) {
      const place = pictures[stall];
      if (!place) return;
      place.own.map.value.dispose();
      place.drop?.();
      const { map, drop } = bringPicture(gl, renderer, picture);
      place.drop = drop;
      place.own.map.value = map;
      place.own.ratio.value = ratio;
      place.own.shown.value = 0;
      place.goal = 1;
    },
    drag(x, y) {
      held = true;
      visiting = null;
      body.speed = 0;
      body.z = Math.max(end(), Math.min(START, body.z + y * 7.5));
      step += Math.abs(y) * 7.5;
      body.turn = Math.max(-1.45, Math.min(1.45, body.turn + x * 1.5));
    },
    release(x, y) { held = false; body.speed = Math.max(-5, Math.min(5, y * 7.5)); body.spin = Math.max(-1.6, Math.min(1.6, x * 1.1)); },
    visit(stall) { visiting = stall; held = false; body.speed = 0; body.spin = 0; },
    row: () => Math.max(0, Math.min(Math.ceil(count / 2) - 1, Math.round((-body.z - FIRST + 2.2) / APART))),
    sign(stall) {
      if (stall >= count) return null;
      const stand = standOf(stall);
      if (stand.z > camera.position.z - 0.2 && visiting !== stall) return null;
      const at = project(on(stand, [0, 2.74, 0.55]));
      return at && 1 / at.size < SEEN ? at : null;
    },
    frameOf: (stall) => (stall < count ? project(on(standOf(stall), [0, 1.52, -0.36])) : null),
    awake: (stall) => wake[stall] ?? 0,
    hit(x, y) {
      const near = range(count).flatMap((stall) => {
        const stand = standOf(stall);
        const middle = project(on(stand, [0, 1.35, 0.2]));
        const edge = project(on(stand, [1, 1.35, 0.2]));
        if (!middle || !edge) return [];
        const reach = Math.max(0.06, Math.abs(edge.x - middle.x) * 1.15);
        const away = Math.hypot((x - middle.x) / reach, (y - middle.y) / (reach * 1.35 * camera.aspect));
        return away < 1 ? [{ stall, size: middle.size }] : [];
      });
      return near.sort((a, b) => b.size - a.size)[0]?.stall ?? null;
    },
    frame(dt) {
      shared.time.value += dt;
      if (visiting !== null) {
        const stand = standOf(visiting);
        const [x, , z] = on(stand, [0, 0, BEFORE.far]);
        body.x = damp(body.x, x, 3.4, dt);
        body.z = damp(body.z, z, 3.4, dt);
        body.turn = damp(body.turn, stand.turn, 3.8, dt);
        body.tilt = damp(body.tilt, BEFORE.tilt, 4, dt);
      } else {
        body.z = Math.max(end(), Math.min(START, body.z + body.speed * dt));
        step += Math.abs(body.speed * dt);
        body.speed *= Math.exp(-2.6 * dt);
        body.turn = Math.max(-1.45, Math.min(1.45, body.turn + body.spin * dt));
        body.spin *= Math.exp(-3.4 * dt);
        body.x = damp(body.x, 0, 2.6, dt);
        body.tilt = damp(body.tilt, AHEAD, 4, dt);
        // Walking on, the eyes come back to the street by themselves.
        if (!held && Math.abs(body.speed) > 0.5) body.turn = damp(body.turn, 0, 1.1, dt);
      }
      coming = damp(coming, 0, 1.5, dt);
      const woken = (stall: number) => (visiting === stall && !taken[stall] ? 1 : 0);
      const dusk = (stall: number) => (taken[stall] && opened !== null && shared.time.value - opened > DUSK.first + Math.floor(stall / 2) * DUSK.next ? 1 : 0);
      const light = (stall: number) => Math.max(dusk(stall), wake[stall]! * WELCOME);
      if (range(count).some((stall) => Math.abs(wake[stall]! - woken(stall)) + Math.abs(lit[stall]! - light(stall)) > 0.003)) {
        range(count).forEach((stall) => { wake[stall] = damp(wake[stall]!, woken(stall), 2.4, dt); lit[stall] = damp(lit[stall]!, light(stall), 4, dt); });
        dress();
      }
      pictures.forEach((picture) => { picture.own.shown.value = damp(picture.own.shown.value, picture.goal, 3, dt); });
      const breath = Math.sin(shared.time.value * 0.9) * 0.006;
      camera.position.set(body.x + hand.x * PEEK.aside, EYE + breath + Math.abs(Math.sin(step * 2.1)) * 0.028 + coming * COMING.up, body.z + coming * COMING.back);
      camera.rotation.set(body.tilt + coming * COMING.tilt - hand.y * PEEK.up, body.turn - hand.x * PEEK.turn, 0);
      camera.updateMatrixWorld();
      shared.eye.value.copy(camera.position);
      sky.position.set(0, 0, body.z);
      renderer.render(scene, camera);
    },
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); },
    dispose() { pictures.forEach(({ drop }) => drop?.()); disposeTree(scene); blank.dispose(); renderer.dispose(); },
  };
}
