import * as THREE from 'three';
import type { Point } from './forge.ts';
import { damp, hand, type Gl, type Scene3D } from './kit.ts';
import type { Turnable } from './orbit.ts';
import { STUDIO } from './studioLight.ts';
import { makeTable, type Operator } from './table.ts';

/**
 * A machine of the house on black glass, that can be cut open and taken apart. It works: its water runs, its valve closes. A
 * blade of light eats away its front and leaves the cut walls edged in gold. What is wrong gives off ember. Each machine is one
 * file (insideToilet.ts, insideTap.ts, insideGas.ts) that says what it is made of and how it moves; the studio, the camera, the
 * blade, the glass floor and what a finger touches are decided once, here. How to add another: docs/hogar/INSIDE.md.
 */

/** Everything about a machine that can be set, from 0 to 1 unless its file says otherwise: how open its valve is, how far a piece is out. */
export type Pose = Readonly<Record<string, number>>;
/** From where something is seen. */
export type Seat = { at: Point; turn: number; tilt: number; far: number; /** Where else a finger finds it. */ more?: readonly Point[] };
export type Glow = 'wrong' | 'new';

/** What a machine is given to be built with. */
export type Bench = {
  /** A piece, in the place it has when all is put together. What comes back says how far it is from there, and may be changed. */
  piece: (shape: THREE.BufferGeometry, part?: string) => THREE.Matrix4;
  /** Something with a look of its own: a surface of water, a drop. */
  add: (thing: THREE.Object3D) => void;
  /** The number its shapes carry for one of its parts. */
  number: (part: string) => number;
  /** A drop fell on the glass here. */
  ripple: (x: number, z: number, much: number) => void;
};

export type Machine = {
  parts: readonly string[];
  /** Everything that can be set, and how it is when nobody says anything. */
  rest: Pose;
  /** How quickly each one gets where it is sent. */
  pace?: Pose;
  whole: Seat;
  apart: Seat;
  seats: Readonly<Record<string, Seat>>;
  /** Where the blade enters and where it stops, on z, and the height under which it cuts nothing. */
  blade: { from: number; to: number; above: number };
  /** What is seen where it was cut: GLSL with \`vec4 sectionAt(vec2 p)\`, on a sheet this large around its middle. */
  section: { glsl: string; at: Point; size: readonly [number, number]; uniforms: Record<string, THREE.IUniform> };
  /** The shade it throws: x, z, half as wide, half as deep. */
  shade: readonly (readonly [number, number, number, number])[];
  /** Builds it, and gives back what makes it work: called at every frame with how everything is now. */
  make: (bench: Bench) => (now: Readonly<Record<string, number>>, dt: number) => void;
};

/** Where a part is on the view, 0 to 1. */
export type Spot = { part: string; x: number; y: number };
export type InsideScene = Scene3D & Turnable & {
  /** How it should be: whatever is not said goes back to rest. */
  pose: (pose: Pose) => void;
  /** Comes close to a part, or steps back to see all of it. */
  choose: (part: string | null) => void;
  glow: (glows: Readonly<Record<string, Glow>>) => void;
  /** Works by itself for some seconds: it is flushed, or opened. */
  run: (seconds: number) => void;
  pick: (x: number, y: number) => string | null;
  spots: () => Spot[];
  /** Whoever films it takes the camera, and stands still what the finger would turn; null gives it back. */
  film: (operator: Operator | null) => void;
};

const PACE = 4.2;
const TOUCH = 0.12;
const LIGHT: Record<Glow, readonly [number, number, number, number]> = { wrong: [1, 0.13, 0.028, 1], new: [1, 0.62, 0.2, 0.62] };
const RIPPLES = 4;
const RIPPLE_S = 2.4;
const SHADES = 4;

const VERTEX = (parts: number) => /* glsl */ `
  attribute vec3 tint; attribute vec4 fact;
  uniform mat4 own; uniform float under; uniform vec4 mood[${parts + 1}];
  varying vec3 vNormal, vEye, vTint, vPlace; varying vec4 vFact, vMood;
  void main() {
    vec4 p = own * vec4(position, 1.);
    vec3 n = mat3(own) * normal;
    vPlace = p.xyz; vTint = tint; vFact = fact; vMood = mood[int(fact.z + .5)];
    if (under > .5) { p.y = -p.y; n.y = -n.y; }
    vec4 seen = modelViewMatrix * p;
    vNormal = normalMatrix * n; vEye = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }`;

/** Black glass, the shade of what stands on it, and the rings a drop leaves. */
const FLOOR = /* glsl */ `
  uniform vec4 shade[${SHADES}], ripple[${RIPPLES}];
  vec4 floorAt(vec2 p) {
    float r = length(p * vec2(.90, 1.)) / 1.55;
    vec3 c = mix(vec3(.0092, .0104, .0142), vec3(.0014, .0020, .0036), smoothstep(.05, .80, r));
    c += vec3(.018, .014, .009) * exp(-pow((p.x * .55 + p.y + .24) * 2.6, 2.)) * smoothstep(.95, .1, r);
    for (int i = 0; i < ${SHADES}; i++) { vec2 q = (p - shade[i].xy) / max(shade[i].zw, .001); c *= 1. - .90 * step(.001, shade[i].z) * exp(-dot(q, q) * .85); }
    for (int i = 0; i < ${RIPPLES}; i++) {
      float d = length(p - ripple[i].xy), age = ripple[i].z;
      float ring = exp(-pow((d - age * .21) / (.010 + age * .013), 2.)) * exp(-age * 1.7) * ripple[i].w;
      c += vec3(.72, .80, .90) * ring * .26 * (.45 + .55 * smoothstep(-.2, .2, (p.x - ripple[i].x) * -.7 + (p.y - ripple[i].y)));
    }
    return vec4(c, smoothstep(1., .52, r));
  }`;

const FRAGMENT = /* glsl */ `
  uniform vec3 eye; uniform float under, focus, chosen, blade, cutting, above; uniform vec2 sway;
  varying vec3 vNormal, vEye, vTint, vPlace; varying vec4 vFact, vMood;
  ${FLOOR}
  ${STUDIO}
  void main() {
    float shell = vFact.w * step(above, vPlace.y);
    if (shell > .5 && vPlace.z > blade) discard;
    vec3 N = normalize(vNormal), V = normalize(vEye);
    if (dot(N, V) < 0.) N = -N;
    float nv = max(dot(N, V), 0.);
    vec3 seen; float warm, up;
    vec3 c = studioLit(vTint, vFact.x, vFact.y, N, V, sway, seen, warm, up);
    c *= .50 + .50 * smoothstep(-.02, .22, vPlace.y);
    /* Where the blade is passing, the edge it leaves is hot. */
    c += vec3(1., .62, .24) * shell * cutting * 1.5 * smoothstep(.016, .0, blade - vPlace.z);

    float own = 1. - step(.5, abs(vFact.z - chosen));
    c *= mix(1., mix(.24, 1.22, own), focus);
    float mine = vMood.a * mix(1., mix(.20, 1.10, own), focus);
    c = mix(c, c * mix(vec3(1.), vMood.rgb, .72) * .62 + vMood.rgb * (.055 + .22 * warm + .07 * up + .62 * pow(1. - nv, 2.2) + .50 * min(1., dot(seen, vec3(.33)))), min(1., mine));

    float a = 1.;
    if (under > .5) {
      float t = eye.y / (eye.y + vPlace.y);
      vec4 glass = floorAt(eye.xz + (vPlace.xz - eye.xz) * t);
      c = glass.rgb + min(c, vec3(1.6)) * .44 * exp(-vPlace.y * 3.2);
      a = glass.a;
    }
    gl_FragColor = vec4(developed(c), a);
  }`;

/** What every section is drawn with: boxes and round things on a sheet, and the gold line around what was cut. */
const SECTION = /* glsl */ `
  uniform float opened, focus, time; varying vec2 at;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  float limb(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
  /* A wall that was cut through: its matter, with fine slanted strokes, and polished along the edge. */
  vec4 cutWall(float d, vec3 matter) {
    float w = fwidth(d) + .0004;
    float stroke = smoothstep(.30, .10, abs(fract((at.x + at.y) * 62.) - .5));
    vec3 c = matter * (.80 + .20 * stroke) * (.82 + .30 * smoothstep(.0, 1., at.y));
    c = mix(c, vec3(1., .72, .34) * 1.15, smoothstep(.0052 + w, .0036, -d));
    return vec4(c, smoothstep(w, -w, d));
  }
  /* Laid over what is behind it. */
  vec4 over(vec4 top, vec4 under) { float a = top.a + under.a * (1. - top.a); return vec4((top.rgb * top.a + under.rgb * under.a * (1. - top.a)) / max(a, .0001), a); }`;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const mixed = (a: number, b: number, part: number) => a + (b - a) * part;
const between = (a: Seat, b: Seat, part: number): Seat => ({ at: a.at.map((value, i) => mixed(value, b.at[i]!, part)) as unknown as Point, turn: mixed(a.turn, b.turn, part), tilt: mixed(a.tilt, b.tilt, part), far: mixed(a.far, b.far, part) });

export function createInsideScene(machine: Machine) {
  const { parts, rest, pace = {}, whole, apart, seats, blade, section, shade } = machine;
  const number = (part: string) => parts.indexOf(part) + 1;
  return (gl: Gl, width: number, height: number): InsideScene => {
    const view = makeTable(gl, width, height, { far: whole.far, high: whole.at[1], turn: whole.turn, tilt: whole.tilt, lowest: 0.02, highest: 1.15 });
    const model = new THREE.Group();
    view.table.add(model);

    const mood = range(parts.length + 1).map(() => new THREE.Vector4(0, 0, 0, 0));
    const rings = range(RIPPLES).map(() => new THREE.Vector4(0, 0, RIPPLE_S * 9, 0));
    const shared = {
      mood: { value: mood }, eye: { value: new THREE.Vector3() }, sway: { value: new THREE.Vector2() }, focus: { value: 0 }, chosen: { value: -1 },
      blade: { value: blade.from }, cutting: { value: 0 }, above: { value: blade.above }, opened: { value: 0 }, time: { value: 0 },
      ripple: { value: rings }, shade: { value: range(SHADES).map((i) => new THREE.Vector4(...(shade[i] ?? [0, 0, 0, 0]))) },
    };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 at; void main() { at = vec2(position.x, -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 at; ${FLOOR} ${STUDIO} void main() { vec4 f = floorAt(at); gl_FragColor = vec4(developed(f.rgb), f.a); }`,
      uniforms: shared, transparent: true, depthWrite: false,
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.renderOrder = -2;
    model.add(floor);

    /** How far each part is from its place. */
    const moved = new Map<string, THREE.Matrix4>();
    const live = machine.make({
      number,
      add: (thing) => model.add(thing),
      ripple: (x, z, much) => { const oldest = rings.reduce((a, b) => (b.z > a.z ? b : a)); oldest.set(x, z, 0, much); },
      piece: (shape, part) => {
        const own = new THREE.Matrix4();
        range(2).forEach((under) => {
          const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ vertexShader: VERTEX(parts.length), fragmentShader: FRAGMENT, uniforms: { ...shared, own: { value: own }, under: { value: under } }, side: THREE.DoubleSide, transparent: under > 0 }));
          mesh.frustumCulled = false;
          mesh.renderOrder = under ? -1 : 0;
          model.add(mesh);
        });
        if (part && !moved.has(part)) moved.set(part, own);
        return own;
      },
    });

    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(...section.size).translate(...section.at), new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `${SECTION} ${STUDIO} ${section.glsl} void main() { vec4 s = sectionAt(at); s.a *= smoothstep(.90, 1., opened); if (s.a < .004) discard; gl_FragColor = vec4(developed(s.rgb * mix(1., .42, focus)), s.a); }`,
      uniforms: { ...shared, ...section.uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }));
    sheet.renderOrder = 2;
    model.add(sheet);

    const now: Record<string, number> = { act: 0, open: 0, apart: 0, ...rest };
    const goal: Record<string, number> = { ...now };
    const glows: Record<string, Glow> = {};
    const place = new THREE.Vector3();
    /** Where a point of a part is, with the part wherever it is by now. */
    const placeOf = (part: string, at: Point) => { place.set(...at); const own = moved.get(part); return own ? place.applyMatrix4(own) : place; };
    let picked: string | null = null;
    let running = 0;
    let filmed = false;

    const aim = (seat: Seat) => view.orbit.aim(seat.turn, seat.tilt);
    const onView = (part: string, at: Point) => { const spot = placeOf(part, at); return view.project(spot.x + model.position.x, spot.y, spot.z + model.position.z); };
    return {
      drag: view.orbit.drag,
      release: view.orbit.release,
      pose(next) {
        const before = goal.apart ?? 0;
        Object.keys(now).forEach((key) => { goal[key] = next[key] ?? rest[key] ?? 0; });
        if (!picked && before !== goal.apart) aim(goal.apart ? apart : whole);
      },
      choose(part) {
        if (part === picked) return;
        picked = part;
        aim(part ? seats[part]! : goal.apart ? apart : whole);
        if (part) shared.chosen.value = number(part);
      },
      glow(next) { parts.forEach((part) => { const kind = next[part]; if (kind) glows[part] = kind; else delete glows[part]; }); },
      run(seconds) { running = seconds; },
      pick(x, y) {
        const near = parts.flatMap((part) => [seats[part]!.at, ...(seats[part]!.more ?? [])].map((at) => { const spot = onView(part, at); return { part, far: Math.hypot((spot.x - x) * (width / height), spot.y - y) }; })).sort((a, b) => a.far - b.far)[0];
        return near && near.far < TOUCH ? near.part : null;
      },
      film(operator) { filmed = operator !== null; if (filmed) model.position.set(0, 0, 0); view.film(operator); },
      spots: () => parts.map((part) => ({ part, ...onView(part, seats[part]!.at) })),
      frame(dt) {
        running = Math.max(0, running - dt);
        goal.act = running > 0 ? 1 : 0;
        Object.keys(now).forEach((key) => { now[key] = damp(now[key]!, goal[key]!, pace[key] ?? PACE, dt); });
        shared.time.value = (shared.time.value + dt) % 1000;
        const open = now.open!;
        shared.blade.value = mixed(blade.from, blade.to, Math.min(1, open * 1.02));
        shared.cutting.value = Math.min(1, 4.4 * open * (1 - open));
        shared.opened.value = open;
        live(now, dt);
        rings.forEach((ring) => { ring.z += dt; });
        parts.forEach((part) => {
          const [r, g, b, a] = glows[part] ? LIGHT[glows[part]] : [0, 0, 0, 0];
          const light = mood[number(part)]!;
          // A colour is changed while it cannot be seen, or glides to the next one.
          if (light.w < 0.02 && a) light.set(r, g, b, light.w);
          light.set(a ? damp(light.x, r, 6, dt) : light.x, a ? damp(light.y, g, 6, dt) : light.y, a ? damp(light.z, b, 6, dt) : light.z, damp(light.w, a, 5, dt));
        });
        shared.focus.value = damp(shared.focus.value, picked ? 1 : 0, 4.5, dt);
        shared.sway.value.set(hand.x, hand.y);
        const seat = picked ? seats[picked]! : between(whole, apart, now.apart!);
        const { x, y, z } = picked ? placeOf(picked, seat.at) : place.set(...seat.at);
        view.look({ far: seat.far, high: y });
        if (!filmed) { model.position.x = damp(model.position.x, -x, 4, dt); model.position.z = damp(model.position.z, -z, 4, dt); }
        model.updateWorldMatrix(true, false);
        model.worldToLocal(shared.eye.value.copy(view.eye()));
        view.draw(dt);
      },
      resize: view.resize,
      dispose: view.dispose,
    };
  };
}
