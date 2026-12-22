import * as THREE from 'three';
import type { Dot, Stroke } from '../letters/shapes.ts';
import { headingAt, isDone, pointAt, pouredAt, roadOf, spotAt, type Road, type Spot } from '../letters/trace.ts';
import { damp, hand, makeRenderer, type Gl, type Scene3D } from './kit.ts';

/**
 * A slab of polished obsidian with a word cut into it, and gold that is poured along the cut behind a finger. The cut is
 * worked out for every point of the picture from the strokes themselves, so its sides, its shadow and the gold's round back
 * are exact at any size. Where the gold is still hot it lights the stone around it; as it cools it is only polished.
 */
type Cut = {
  road: Road;
  /** Half as wide as a letter's cut is, and how wide each stroke is next to that. */
  thick: number;
  sizes?: readonly number[];
  /** Heights of the lines one writes on. */
  lines: readonly number[];
};
export type SlabScene = Scene3D & {
  /** Something else is cut: the stone closes over what was there, and opens again. */
  cut: (word: Cut | null) => void;
  /** How far the gold goes. It keeps up with a finger; or it takes so many seconds, evenly; or none, when it was already there. */
  pour: (to: Spot, seconds?: number) => void;
  /** Written freely, on a stone where nothing is cut: every stroke so far, the last one still under the finger. */
  ink: (strokes: readonly Stroke[], thick: number) => void;
  /** Where a finger is, or null: a light under it. */
  touch: (at: Dot | null) => void;
  /** Whether the way is shown: an arrow where to begin, and a light that runs down the cut. */
  guide: (on: boolean) => void;
  /** Whether what has no gold yet is steel, and so can be read, or is empty and waits to be filled. */
  steel: (on: boolean) => void;
  /** A light goes over all of it, once. */
  shine: () => void;
  /** A place of the picture, 0 to 1 across and down, as a place on the stone. */
  at: (x: number, y: number) => Dot;
};

/** What is left free around the stone, in widths of the picture. */
const EDGE = 0.02;
/** How tall the stone is for its width, in a picture of this size: whoever writes on it has to know. */
export const tallOf = (width: number, height: number): number => (height / width - EDGE * 2) / (1 - EDGE * 2);

/** How far from the middle of a cut something of it is still seen, in halves of its width: to where its lip ends. */
const REACH = 1.42;
/** A turn sharper than this is a corner, not a curve. */
const CORNER = Math.cos(28 * (Math.PI / 180));
const FAR = -9;
/** Two places that are one, and the mark of an end that meets its own beginning. */
const SAME = 1e-6;
const RING = 2;

const VERTEX = /* glsl */ `
  attribute vec4 ends, ways, runs; attribute vec3 caps;
  uniform vec2 room; uniform float tall;
  varying vec2 at; varying vec4 vEnds, vWays, vRuns; varying vec3 vCaps;
  void main() {
    at = position.xy; vEnds = ends; vWays = ways; vRuns = runs; vCaps = caps;
    gl_Position = vec4((position.xy - vec2(.5, tall * .5)) * room, 0., 1.);
  }
`;
const FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 at; varying vec4 vEnds, vWays, vRuns; varying vec3 vCaps;
  uniform float tall, thick, open, poured, heat, run, guide, sweep, px, time, steel; uniform vec2 tip, way, hand; uniform vec3 finger, lines; uniform vec2 now;
  const vec3 GOLD = vec3(1., .60, .20), PALE = vec3(1., .86, .56), COOL = vec3(.52, .70, .82), HOT = vec3(1., .46, .13);
  const vec3 LAMP = vec3(-.50, .58, .64);
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
  vec3 lamp() { return normalize(LAMP + vec3(hand.x * .42, hand.y * .32, 0.)); }
  /* Polished gold in a dark room: a warm window above on the left, a thin cold one on the right. */
  vec3 gold(vec3 n, float rough) {
    vec3 r = reflect(vec3(0., 0., -1.), n);
    float window = smoothstep(.60 - rough, .97, dot(r, lamp()));
    float strip = smoothstep(.88 - rough * .4, .99, dot(r, normalize(vec3(.86, .12, .42))));
    float sky = .5 + .5 * r.y;
    return GOLD * (.050 + .20 * sky * sky + .95 * window) + PALE * pow(window, 3.) * .95 + COOL * strip * .20;
  }
  /* The light of what is hot, and of a finger, on a surface that looks towards n. */
  vec3 lit(vec3 n, vec2 p) {
    vec3 a = vec3(tip - p, .050), b = vec3(finger.xy - p, .085);
    float ra = dot(a, a), rb = dot(b, b);
    return HOT * max(dot(n, a) / sqrt(ra), 0.) * heat * .0030 / (ra + .0030) + PALE * max(dot(n, b) / sqrt(rb), 0.) * finger.z * .0011 / (rb + .0070);
  }
  float box(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_ + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  /* The stone's face: black glass, with the window lying across it, very faint. A grain finer than the eye keeps its darks from showing steps. */
  vec3 stone(vec2 p, vec3 n) {
    vec3 L = lamp();
    float lean = dot(vec2(p.x, p.y / tall), vec2(-.62, .78)) + hand.x * .10 - hand.y * .08;
    /* The window has an edge: that is what says that this is glass and not cloth. */
    float window = smoothstep(.185, .205, lean) * (.30 + .85 * smoothstep(.16, .60, lean)) + smoothstep(-.15, .60, lean) * .22;
    vec3 c = vec3(.0026, .0033, .0050) + PALE * window * .0098 + vec3(.0009) * (hash(gl_FragCoord.xy) - .4);
    float turned = dot(n, L) - L.z;
    c += PALE * max(turned, 0.) * .085 + COOL * max(dot(n, normalize(vec3(.8, -.3, .5))) - .505, 0.) * .030;
    return c * (1. - .75 * clamp(-turned * 2.2, 0., 1.));
  }
  void main() {
    vec2 p = at;
    float T = thick * vCaps.z, R = T * open;
    vec2 ab = vEnds.zw - vEnds.xy, ap = p - vEnds.xy;
    float k = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-9), 0., 1.);
    vec2 off = ap - ab * k;
    float d = length(off), s = mix(vRuns.x, vRuns.y, k);
    /* A ring that is full has neither beginning nor end. */
    vec2 ends = vCaps.xy * step(vCaps.xy, vec2(1.5)) + step(1.5, vCaps.xy) * step(poured, vRuns.w - 1e-4);
    bool round_ = (k <= 0. && ends.x > .5) || (k >= 1. && ends.y > .5);
    vec2 t = normalize(mix(vWays.xy, vWays.zw, k) + 1e-6), side = vec2(-t.y, t.x);
    vec2 out_ = round_ ? off / max(d, 1e-5) : side * (dot(off, side) < 0. ? -1. : 1.);
    /* What lies deeper moves against the face when the phone is tipped. */
    float shift = dot(hand, out_) * R;
    float level = clamp(d + shift * .10, 0., 9.), deep = clamp(d + shift * .34, 0., 9.);

    /* The gold: what was poured, and its round front where the finger is. */
    float full = R * .955, mine = step(vRuns.z - 1e-4, now.x) * step(now.x, vRuns.z + 1e-4);
    float back = s < poured - 1e-5 ? 1. : 0.;
    vec2 ahead = p - tip; float dt = length(ahead), cap = full * smoothstep(0., T * .9, now.y) * mine;
    bool front = back < .5 && dt < cap;
    bool golden = (back > .5 && level < full) || front;
    vec2 gOut = front ? ahead / max(dt, 1e-5) : out_;
    float g = front ? dt / max(cap, 1e-5) : level / max(full, 1e-5);
    bool plain = steel > .01 && !golden && level < full;
    gl_FragDepth = plain ? .30 + min(d / (T * 2.6), 1.) * .1 : golden ? min(d / (T * 2.6), 1.) * .3 : .4 + min(d / (T * 2.6), 1.) * .5;

    vec3 face = vec3(0., 0., 1.);
    /* The stone's own edge, rounded off and polished. */
    vec2 mid = vec2(.5, tall * .5);
    float rim = box(p - mid, mid, .060);
    float bend = smoothstep(-.013, -.001, rim);
    /* Which way out of it is: straight, but at its round corners. */
    vec2 q0 = abs(p - mid) - mid + .060;
    vec2 g2 = bend > 0. ? sign(p - mid) * normalize(max(q0, 1e-4)) : vec2(0.);
    vec3 n = normalize(vec3(g2 * bend * 1.5, 1.));
    vec3 colour = stone(p, n) + PALE * bend * smoothstep(.0, 1., dot(g2, normalize(LAMP.xy))) * .150 + COOL * bend * smoothstep(.2, 1., dot(g2, normalize(vec2(.9, -.4)))) * .040;
    /* The lines one writes on: hair-thin, cut with a needle. */
    vec3 far_ = abs(vec3(p.y) - lines);
    float reach_ = smoothstep(.070, .110, p.x) * smoothstep(.930, .890, p.x) * open;
    float hair = min(min(far_.x, far_.y), far_.z);
    float under = min(min(abs(p.y - lines.x + px * 1.5), abs(p.y - lines.y + px * 1.5)), abs(p.y - lines.z + px * 1.5));
    colour = mix(colour, colour * .35, smoothstep(px * 1.6, px * .4, hair) * reach_ * .8) + PALE * smoothstep(px * 1.5, px * .3, under) * reach_ * .010;
    colour += lit(n, p) * .5;

    if (open > .02 && d < R * 1.45) {
      /* The lip of the cut: its far side looks at the lamp. */
      float lip = R * .36, on = smoothstep(lip, 0., d - R) * smoothstep(-px, px, d - R);
      vec3 nLip = normalize(vec3(-out_ * on * 1.35, 1.));
      vec3 edge = stone(p, nLip) * (1. + on * .4) + PALE * pow(max(dot(nLip, normalize(lamp() + face)), 0.), 30.) * on * .235 + lit(nLip, p) * on * 1.6;
      colour = mix(colour, edge, on);
      /* Down in it: steep sides, a soft round floor, and the shadow of the side nearest the lamp. */
      float w = deep / max(R, 1e-5), wall = smoothstep(.72, .97, w);
      vec3 nIn = normalize(vec3(-out_ * (w * .50 + wall * 2.2), 1.));
      float dark = smoothstep(-.30, .62, dot(out_, normalize(lamp().xy)) * w);
      vec3 inside = vec3(.0014, .0017, .0026) + PALE * max(dot(nIn, lamp()), 0.) * (.012 + wall * .105) * (1. - dark) * (1. - dark) + lit(nIn, p) * 1.2;
      float turn = step(vRuns.z - 1e-4, now.x) * step(now.x, vRuns.w + 1e-4);
      /* The one whose turn it is has a floor of dull brass, so that it is seen where to go. */
      inside += GOLD * guide * turn * (1. - wall * .8) * (.006 + .042 * (1. - dark) * (1. - .45 * w));
      inside += PALE * guide * turn * exp(-pow((s - run) / .050, 2.)) * (1. - wall) * (1. - w * w * .8) * .24 * step(poured, s);
      colour = mix(colour, inside, smoothstep(px, -px, d - R));

      if (golden) {
        float x = clamp(g, 0., 1.), near = exp(-max(poured - s, 0.) / .15) * heat;
        if (front) near = heat;
        vec2 wave = vec2(noise(p * 34. + time * 1.3), noise(p * 34. - time * 1.1 + 7.)) - .5;
        vec3 nG = normalize(vec3(gOut * (x * .24 + pow(x, 3.2) * 1.25) + wave * (.030 + near * .24), 1.));
        vec3 metal = gold(nG, .16) * (1. - .55 * smoothstep(.90, 1., x));
        metal *= 1. + 1.9 * exp(-pow((dot(p, vec2(.80, .60)) - sweep) / .075, 2.));
        metal = mix(metal, mix(HOT, PALE, near) * (.42 + 1.05 * near), near * .82);
        float mask = smoothstep(1., 1. - px * 2.2 / max(full, 1e-5), x);
        colour = mix(colour, metal, mask);
      }
      if (plain) {
        /* The same metal without its colour: it can be read, and it is not done. */
        float x = clamp(g, 0., 1.);
        vec3 nS = normalize(vec3(out_ * (x * .30 + pow(x, 3.0) * 1.2), 1.));
        vec3 cold = vec3(dot(gold(nS, .30), vec3(.30, .55, .15))) * vec3(.66, .74, .86) * .62 + lit(nS, p) * 1.4;
        colour = mix(colour, cold, steel * smoothstep(1., 1. - px * 2.2 / max(full, 1e-5), x));
      }
    }
    if (guide > .01) {
      /* The arrow is the same for every piece it lies over, so none of them can cut it. */
      float A = max(thick, .034);
      vec2 q = ahead - way * mix(A * .42, thick * .95 + A * .90, smoothstep(0., thick * .8, now.y)); float u = dot(q, way), v = abs(dot(q, vec2(-way.y, way.x)));
      float arrow = smoothstep(px, -px, abs(u + v * .90) - A * .155) * smoothstep(px, -px, v - A * .60) * guide;
      colour = mix(colour, gold(normalize(vec3(way * -.25 + vec2(-.12, .16), 1.)), .3) * .85, arrow);
    }
    float seen = smoothstep(px, -px, rim);
    colour = pow(clamp(colour / (1. + colour * .16), 0., 1.), vec3(.4545));
    gl_FragColor = vec4(colour * seen, seen);
  }
`;

type Buffers = { position: number[]; ends: number[]; ways: number[]; runs: number[]; caps: number[]; index: number[] };
const minus = ([ax, ay]: Dot, [bx, by]: Dot): Dot => { const long = Math.hypot(ax - bx, ay - by) || 1; return [(ax - bx) / long, (ay - by) / long]; };
const between = (a: Dot, b: Dot): Dot => minus([a[0] + b[0], a[1] + b[1]], [0, 0]);

/** One piece for every little part of a stroke, side by side along a curve, and one for the whole stone behind them all. `past`: its gold is long cold. */
function shapeOf(road: Road | null, thick: number, tall: number, sizes: readonly number[] = [], past = false): THREE.BufferGeometry {
  const all: Buffers = { position: [], ends: [], ways: [], runs: [], caps: [], index: [] };
  const add = (corners: readonly Dot[], ends: readonly number[], ways: readonly number[], runs: readonly number[], caps: readonly number[]) => {
    const first = all.position.length / 3;
    corners.forEach(([x, y]) => {
      all.position.push(x, y, 0);
      all.ends.push(...ends); all.ways.push(...ways); all.runs.push(...runs); all.caps.push(...caps);
    });
    all.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  /** The two corners at one end of a piece: in the middle of the turn where the curve goes on, beyond the end where it does not. */
  const sides = ([x, y]: Dot, own: Dot, way: Dot, reach: number, beyond: number): [Dot, Dot] => {
    const wide = reach / Math.max(0.5, own[0] * way[0] + own[1] * way[1]);
    const [cx, cy] = [x + own[0] * beyond, y + own[1] * beyond];
    return [[cx - way[1] * wide, cy + way[0] * wide], [cx + way[1] * wide, cy - way[0] * wide]];
  };
  add([[-EDGE, -EDGE], [1 + EDGE, -EDGE], [1 + EDGE, tall + EDGE], [-EDGE, tall + EDGE]], [FAR, FAR, FAR, FAR], [1, 0, 1, 0], [FAR, FAR, FAR, FAR], [1, 1, 1]);
  road?.strokes.reduce((before, { points, along, length }, n) => {
    const last = points.length - 1;
    const size = sizes[n] ?? 1;
    const reach = thick * size * REACH;
    const ring = last > 1 && Math.hypot(points[0]![0] - points[last]![0], points[0]![1] - points[last]![1]) < SAME;
    points.slice(1).forEach((b, i) => {
      const a = points[i]!;
      const own = minus(b, a);
      const [first, final] = [i === 0, i + 1 === last];
      const into = !first ? minus(a, points[i - 1]!) : ring ? minus(a, points[last - 1]!) : null;
      const away = !final ? minus(points[i + 2]!, b) : ring ? minus(points[1]!, b) : null;
      const goesOn = (other: Dot | null): other is Dot => other !== null && other[0] * own[0] + other[1] * own[1] > CORNER;
      const [wayA, wayB] = [goesOn(into) ? between(own, into) : own, goesOn(away) ? between(own, away) : own];
      const [opens, ends] = [first || !goesOn(into), final || !goesOn(away)];
      const [[la, ra], [lb, rb]] = [sides(a, own, opens ? own : wayA, reach, opens ? -reach : 0), sides(b, own, ends ? own : wayB, reach, ends ? reach : 0)];
      const capOf = (here: boolean, joined: boolean) => (!here ? 0 : joined ? RING : 1);
      add([la, ra, rb, lb], [...a, ...b], [...wayA, ...wayB], past ? [FAR, FAR, FAR, FAR] : [before + along[i]!, before + along[i + 1]!, before, before + length], [capOf(opens, first && ring), capOf(ends, final && ring), size]);
    });
    return before + length;
  }, 0);
  const shape = new THREE.BufferGeometry();
  ([['position', 3], ['ends', 4], ['ways', 4], ['runs', 4], ['caps', 3]] as const).forEach(([name, size]) => shape.setAttribute(name, new THREE.Float32BufferAttribute(all[name], size)));
  shape.setIndex(all.index);
  return shape;
}

/** How fast it closes and opens, how fast gold flows (stones a second), and how it cools. */
const CLOSES = 9;
const OPENS = 5.5;
const FLOWS = 1.9;
const CATCHES_UP = 9;
const WARMS = 14;
const COOLS = 1.15;
/** The light that runs down the cut: how fast, and how long it rests before it does so again. */
const RUNS = 0.85;
const RESTS = 1.6;
const STEELS = 7;
const SWEEPS = 1.5;
/** How soon a finger that writes makes it hot: all of it after a fifth of the stone. */
const INKS = 5;
const GONE = 2.4;
const SHUT = 0.03;
const OPEN = 0.8;

export function createSlabScene(gl: Gl, width: number, height: number): SlabScene {
  const renderer = makeRenderer(gl, width, height);
  const size = { tall: tallOf(width, height), px: 1 / (width * (1 - EDGE * 2)) };
  const roomOf = (w: number, h: number) => new THREE.Vector2((1 - EDGE * 2) * 2, ((1 - EDGE * 2) * 2 * w) / h);
  const U = {
    room: { value: roomOf(width, height) }, tall: { value: size.tall }, thick: { value: 0.05 }, open: { value: 0 }, poured: { value: 0 }, heat: { value: 0 }, run: { value: FAR }, guide: { value: 0 },
    sweep: { value: FAR }, px: { value: size.px }, time: { value: 0 }, steel: { value: 0 }, tip: { value: new THREE.Vector2(FAR, FAR) }, way: { value: new THREE.Vector2(1, 0) }, hand: { value: new THREE.Vector2() },
    finger: { value: new THREE.Vector3(FAR, FAR, 0) }, lines: { value: new THREE.Vector3(FAR, FAR, FAR) }, now: { value: new THREE.Vector2(FAR, 0) },
  };
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: U, depthFunc: THREE.LessDepth, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(shapeOf(null, 0, size.tall), material);
  mesh.frustumCulled = false;
  /** What a finger is writing now, over what it wrote before. */
  const fresh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  fresh.frustumCulled = false;
  fresh.visible = false;
  const scene = new THREE.Scene();
  scene.add(mesh, fresh);
  const camera = new THREE.Camera();

  type Word = Cut | null;
  const word: { now: Word; next: Word | undefined } = { now: null, next: undefined };
  /** `pace`: how much of it flows in a second, when it is not led by a finger. */
  const gold = { to: 0, at: 0, start: 0, heat: 0, pace: 0 };
  const written = { free: false, kept: -1, long: 0 };
  const sight = { steel: false, guide: false, run: FAR, rest: 0, sweep: FAR, press: 0, finger: [FAR, FAR] as Dot };

  const engrave = (next: Word) => {
    word.now = next;
    word.next = undefined;
    mesh.geometry.dispose();
    mesh.geometry = shapeOf(next?.road ?? null, next?.thick ?? 0, size.tall, next?.sizes);
    fresh.visible = false;
    Object.assign(written, { free: false, kept: -1, long: 0 });
    U.thick.value = next?.thick ?? 0.05;
    const [a = FAR, b = FAR, c = FAR] = next?.lines ?? [];
    U.lines.value.set(a, b, c);
    Object.assign(gold, { at: gold.start, heat: 0 });
    Object.assign(sight, { run: FAR, rest: 0, sweep: FAR });
  };
  const flow = (dt: number) => {
    // Nothing is poured into a cut that is still opening.
    const left = U.open.value < OPEN ? 0 : gold.to - gold.at;
    const led = Math.min(left * (1 - Math.exp(-CATCHES_UP * dt)), FLOWS * dt);
    const step = left > 0 ? Math.min(left, gold.pace > 0 ? gold.pace * dt : led) : left;
    gold.at += Math.abs(left) < 1e-4 ? left : step;
    gold.heat = damp(gold.heat, left > 1e-3 ? 1 : 0, left > 1e-3 ? WARMS : COOLS, dt);
    U.poured.value = gold.at;
    U.heat.value = gold.heat;
    const road = word.now?.road;
    if (written.free || !road || road.strokes.length === 0) return;
    const spot = spotAt(road, gold.at);
    // At the end of a stroke the next one is waiting: its arrow is where that one begins.
    const waits = spot.at >= road.strokes[spot.stroke]!.length - 1e-4 && spot.stroke + 1 < road.strokes.length && gold.to - gold.at < 1e-3 ? { stroke: spot.stroke + 1, at: 0 } : spot;
    const [x, y] = pointAt(road, waits);
    const [wx, wy] = headingAt(road, waits);
    U.tip.value.set(x, y);
    if (wx !== 0 || wy !== 0) U.way.value.set(wx, wy);
    U.now.value.set(pouredAt(road, { stroke: waits.stroke, at: 0 }), waits.at);
  };
  const showWay = (dt: number) => {
    const road = word.now?.road;
    const wanted = sight.guide && road && gold.to < road.length - 1e-3 && word.next === undefined;
    U.guide.value = damp(U.guide.value, wanted ? 1 - sight.press * 0.55 : 0, 6, dt);
    if (!road || !wanted) return;
    const { stroke } = spotAt(road, gold.at + 1e-3);
    const end = pouredAt(road, { stroke, at: road.strokes[stroke]!.length });
    if (sight.press > 0.5) Object.assign(sight, { run: FAR, rest: 0 });
    else if (sight.run >= 0) Object.assign(sight, sight.run > end + 0.12 ? { run: FAR, rest: 0 } : { run: sight.run + RUNS * dt });
    else Object.assign(sight, sight.rest > RESTS ? { run: gold.at } : { rest: sight.rest + dt });
    U.run.value = sight.run;
  };

  return {
    cut(next) {
      word.next = next;
      gold.to = gold.start = 0;
      if (U.open.value <= SHUT) engrave(next);
    },
    pour(to, seconds) {
      const road = (word.next ?? word.now)?.road;
      if (!road) return;
      const from = word.next === undefined ? gold.at : gold.start;
      gold.to = isDone(road, to) ? road.length : pouredAt(road, to);
      gold.pace = seconds ? Math.max(0, gold.to - from) / seconds : 0;
      if (seconds !== 0) return;
      gold.start = gold.to;
      if (word.next === undefined) gold.at = gold.to;
    },
    ink(strokes, thick) {
      const last = strokes.at(-1);
      const before = strokes.slice(0, -1);
      if (written.kept !== before.length) {
        mesh.geometry.dispose();
        mesh.geometry = shapeOf(roadOf({ strokes: before, thick, tall: size.tall, lines: [0, 0] }), thick, size.tall, [], true);
        written.kept = before.length;
      }
      const road = roadOf({ strokes: last ? [last] : [], thick, tall: size.tall, lines: [0, 0] });
      fresh.geometry.dispose();
      fresh.geometry = shapeOf(road, thick, size.tall);
      fresh.visible = Boolean(last);
      word.now ??= { road, thick, lines: [] };
      word.next = undefined;
      written.free = true;
      // The first line is there under the finger, not a moment later.
      U.open.value = 1;
      U.thick.value = thick;
      // It is where the finger is, not on its way there.
      gold.heat = Math.min(1, gold.heat + Math.max(0, road.length - written.long) * INKS);
      written.long = road.length;
      Object.assign(gold, { to: road.length + SAME * 10, at: road.length + SAME * 10, pace: 0 });
      const tip = last?.at(-1);
      if (tip) U.tip.value.set(tip[0], tip[1]);
      U.now.value.set(0, road.length);
    },
    touch(at) { sight.press = at ? 1 : 0; if (at) sight.finger = at; },
    guide(on) { sight.guide = on; },
    steel(on) { sight.steel = on; if (word.next !== undefined || !word.now) U.steel.value = on ? 1 : 0; },
    shine() { sight.sweep = -0.2; },
    at: (x, y) => [(x - EDGE) / (1 - EDGE * 2), size.tall + EDGE / (1 - EDGE * 2) - (y * (size.tall * (1 - EDGE * 2) + EDGE * 2)) / (1 - EDGE * 2)],
    frame(dt) {
      U.time.value += dt;
      U.hand.value.set(damp(U.hand.value.x, hand.x, 6, dt), damp(U.hand.value.y, hand.y, 6, dt));
      const closing = word.next !== undefined;
      U.open.value = damp(U.open.value, closing || !word.now ? 0 : 1, closing ? CLOSES : OPENS, dt);
      if (closing && U.open.value <= SHUT) engrave(word.next ?? null);
      if (!closing) flow(dt);
      showWay(dt);
      U.steel.value = damp(U.steel.value, sight.steel ? 1 : 0, STEELS, dt);
      if (sight.sweep > FAR) { sight.sweep += SWEEPS * dt; if (sight.sweep > GONE) sight.sweep = FAR; }
      U.sweep.value = sight.sweep;
      U.finger.value.set(...sight.finger, damp(U.finger.value.z, sight.press, sight.press ? 16 : 5, dt));
      renderer.render(scene, camera);
    },
    resize(w, h) {
      Object.assign(size, { tall: tallOf(w, h), px: 1 / (w * (1 - EDGE * 2)) });
      U.room.value.copy(roomOf(w, h)); U.tall.value = size.tall; U.px.value = size.px;
      renderer.setSize(w, h, false);
      engrave(word.next ?? word.now);
    },
    dispose() { mesh.geometry.dispose(); fresh.geometry.dispose(); material.dispose(); renderer.dispose(); },
  };
}
