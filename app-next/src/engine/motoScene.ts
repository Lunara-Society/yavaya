import * as THREE from 'three';
import { damp, hand, type Gl, type Scene3D } from './kit.ts';
import { chainRoad, makeBody, makeFrontSprocket, makeLinks, makeStand, makeWheel, numberOf, PARTS, PITCH, SPROCKET, STAND, WHEEL, type Part } from './motoShape.ts';
import type { Turnable } from './orbit.ts';
import { makeTable } from './table.ts';

/**
 * A motorcycle on black glass, as it would stand in a studio at night. What needs care gives off light: ember when it is
 * late, gold when it is time. Touched, a part comes close and the rest steps back into the dark. It can ride: the wheels
 * turn, the chain runs link by link, the lamp is lit and the road goes by.
 */
export type Mood = 'late' | 'now' | 'soon' | 'fine' | 'unknown';
export type MotoScene = Scene3D & Turnable & {
  /** How each part is doing. */
  tell: (moods: Partial<Record<Part, Mood>>) => void;
  /** A new coat of paint, that runs from its lamp to its tail. */
  paint: (colour: readonly [number, number, number]) => void;
  /** Comes close to a part, or steps back to see all of it. */
  choose: (part: Part | null) => void;
  /** Rides for some seconds. */
  ride: (seconds: number) => void;
  /** Comes riding, and stops here: only then does what it needs light up. */
  arrive: () => void;
  /** Lights the lamp, or puts it out. */
  light: (on: boolean) => void;
  /** The part under a finger, if any. */
  pick: (x: number, y: number) => Part | null;
};

/** What the light of each mood is like: its colour, and how much of it. What can still wait is not lit: it would only look dirty. */
const LIGHT: Record<Mood, readonly [number, number, number, number]> = {
  late: [1, 0.13, 0.028, 1], now: [1, 0.55, 0.14, 0.8], soon: [0, 0, 0, 0], fine: [0, 0, 0, 0], unknown: [0.36, 0.62, 1, 0.26],
};

/** Where each part is, from which side it is seen best, and how close one has to be. */
type Seat = { at: readonly [number, number, number]; more?: readonly (readonly [number, number, number])[]; turn: number; tilt: number; far: number };
const SEATS: Record<Part, Seat> = {
  chain: { at: [0.4, 0.33, 0.12], more: [[0.24, 0.36, 0.12], [0.55, 0.32, 0.12], [0.66, 0.3, 0.12]], turn: -0.34, tilt: 0.1, far: 1.75 },
  oil: { at: [-0.075, 0.356, 0.13], more: [[-0.15, 0.42, 0.11], [-0.03, 0.3, 0.1]], turn: 0.3, tilt: 0.12, far: 1.3 },
  brakes: { at: [WHEEL.front, WHEEL.high, 0.06], more: [[WHEEL.front + 0.1, WHEEL.high + 0.05, 0.07]], turn: 0.62, tilt: 0.1, far: 1.7 },
  air: { at: [0.15, 0.6, 0.09], turn: -0.1, tilt: 0.12, far: 1.25 },
  plug: { at: [-0.08, 0.612, 0.12], turn: 0.5, tilt: 0.16, far: 1.1 },
  valves: { at: [-0.09, 0.665, 0.04], turn: 0.62, tilt: 0.34, far: 1.2 },
  fluid: { at: [-0.292, 1.04, -0.176], turn: 0.95, tilt: 0.42, far: 1.35 },
  tyres: { at: [WHEEL.front, 0.27, 0], more: [[WHEEL.front, 0.03, 0], [WHEEL.rear, 0.03, 0], [WHEEL.front - 0.28, 0.3, 0], [WHEEL.rear + 0.28, 0.3, 0]], turn: 0.8, tilt: 0.05, far: 1.75 },
  lights: { at: [-0.5, 0.84, 0], more: [[0.72, 0.81, 0]], turn: 1.05, tilt: 0.1, far: 1.6 },
};
const WHOLE = { at: [0.02, 0.545, 0] as const, turn: 0.56, tilt: 0.12, far: 3.72 };
/** How near a finger has to be, as a share of the view's height. */
const TOUCH = 0.13;
const FASTEST = 6.2;
const RIDE = { start: 1.7, stop: 1.15 };
/** Faster than this, it rides: nothing is lit on it, and its stand is up. */
const RIDES = 0.12;
const ARRIVING_S = 0.5;
/** Where a coat of paint begins and ends, along the motorcycle, and how many metres of it are painted in a second. */
const COAT = { from: -0.75, to: 0.85, speed: 2.1 };
const SLACK = { fine: 0.006, late: 0.021 };
/** How far the stand folds back, and how quickly. */
const FOLDED = { turn: 1.36, speed: 5 };
const LINKS = Math.floor(chainRoad(() => 0).long / (PITCH * 2));

const VERTEX = /* glsl */ `
  attribute vec3 tint; attribute vec4 fact;
  uniform mat4 own; uniform float under; uniform vec4 mood[${PARTS.length + 1}];
  varying vec3 vNormal, vEye, vTint, vPlace, vShape; varying vec4 vFact, vMood;
  void main() {
    #ifdef USE_INSTANCING
      mat4 set = own * instanceMatrix;
    #else
      mat4 set = own;
    #endif
    vec4 p = set * vec4(position, 1.);
    vec3 n = mat3(set) * normal;
    vPlace = p.xyz; vShape = position; vTint = tint; vFact = fact; vMood = mood[int(fact.z + .5)];
    if (under > .5) { p.y = -p.y; n.y = -n.y; }
    vec4 seen = modelViewMatrix * p;
    vNormal = normalMatrix * n; vEye = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }`;

/** The floor: black glass, the shade of what stands on it, the road when it rides and the light it throws ahead. */
const FLOOR = /* glsl */ `
  uniform float go, gone, beam;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
  vec4 floorAt(vec2 p) {
    float r = length(p * vec2(.86, 1.)) / 1.75;
    vec3 c = mix(vec3(.0086, .0098, .0135), vec3(.0014, .0020, .0036), smoothstep(.05, .80, r));
    c += vec3(.017, .013, .008) * exp(-pow((p.x * .55 + p.y + .30) * 2.6, 2.)) * smoothstep(.95, .1, r);
    float wheels = exp(-dot((p - vec2(${WHEEL.front}, .0)) * vec2(7., 15.), (p - vec2(${WHEEL.front}, .0)) * vec2(7., 15.))) + exp(-dot((p - vec2(${WHEEL.rear}, .0)) * vec2(7., 13.), (p - vec2(${WHEEL.rear}, .0)) * vec2(7., 13.)));
    float body = exp(-dot((p - vec2(.02, -.02)) * vec2(1.35, 4.4), (p - vec2(.02, -.02)) * vec2(1.35, 4.4)));
    c *= (1. - .93 * min(1., wheels)) * (1. - .70 * body);
    /* The road: its grain, and the paint in its middle. */
    vec2 q = vec2(p.x - gone, p.y);
    c += vec3(.012, .012, .013) * go * (noise(q * vec2(7., 60.)) * .6 + noise(q * vec2(2.4, 24.)) * .4) * smoothstep(1., .3, r);
    float dash = smoothstep(.024, .016, abs(p.y + .50)) * smoothstep(.02, .05, .30 - abs(fract(q.x * .78) - .5));
    c += vec3(.66, .47, .22) * dash * go * .42 * smoothstep(1., .35, r);
    float ahead = -p.x - .46, wide = .055 + max(ahead, 0.) * .36;
    c += vec3(1., .80, .52) * beam * .34 * smoothstep(.02, .42, ahead) * exp(-pow(p.y / wide, 2.)) * exp(-max(ahead, 0.) * .85);
    return vec4(c, smoothstep(1., .52, r));
  }`;

const FRAGMENT = /* glsl */ `
  uniform vec3 paint, before, eye; uniform float under, focus, chosen, coat; uniform vec2 sway;
  varying vec3 vNormal, vEye, vTint, vPlace, vShape; varying vec4 vFact, vMood;
  ${FLOOR}
  /* One lamp of the studio, long as a door, seen in what shines. \`soft\` is how rough the thing is. */
  float lamp(vec3 R, vec3 D, vec3 along, vec2 size, float soft) {
    vec3 A = normalize(along - D * dot(along, D)), B = cross(D, A);
    float d = dot(R, D);
    vec2 q = abs(vec2(dot(R, A), dot(R, B))) / max(d, .08);
    return step(0., d) * smoothstep(size.x + soft, size.x - soft, q.x) * smoothstep(size.y + soft, size.y - soft, q.y);
  }
  void main() {
    vec3 N = normalize(vNormal), V = normalize(vEye);
    if (dot(N, V) < 0.) N = -N;
    float gloss = vFact.x, metal = max(vFact.y, 0.), nv = max(dot(N, V), 0.);
    vec3 base = mix(vTint, mix(paint, before, smoothstep(coat - .06, coat + .06, vPlace.x)), vFact.w);
    float shade = 1.;
    /* Rubber is cut: a line around the middle and slanted ones to both sides. */
    if (vFact.y < -.5) {
      float far = length(vShape.xy), side = abs(vShape.z), tread = smoothstep(.276, .284, far);
      float slant = abs(fract(atan(vShape.y, vShape.x) * 11.5 + side * 21.) - .5);
      float cut = max(smoothstep(.17, .10, slant) * smoothstep(.006, .010, side), smoothstep(.0034, .0018, side));
      shade *= 1. - .82 * cut * tread;
      base *= 1. + .5 * smoothstep(.0020, .0008, abs(far - .247)) ;
    }
    /* The disc of the front brake is drilled, and worn in circles where it is held. */
    if (abs(vFact.z - ${numberOf('brakes').toFixed(1)}) < .5 && vShape.z > .0615 && vShape.z < .064) {
      float far = length(vShape.xy), turn = atan(vShape.y, vShape.x) / 6.2831853;
      float hole = min(length(vec2(far - .092, (fract(turn * 18.) - .5) * 6.2831853 * .092 / 18.)), length(vec2(far - .109, (fract(turn * 18. + .5) - .5) * 6.2831853 * .109 / 18.)));
      base *= (.62 + .16 * sin(far * 2600.)) * (1. - .93 * smoothstep(.0047, .0036, hole));
    }
    /* A line of gold leaf along the tank. */
    float line = vPlace.y - (.786 + .026 * sin((vPlace.x + .34) * 6.4));
    float leaf = vFact.w * smoothstep(.0042, .0024, abs(line)) * step(-.312, vPlace.x) * step(vPlace.x, .070) * smoothstep(.05, .07, abs(vPlace.z));
    base = mix(base, vec3(.95, .66, .30), leaf); metal = mix(metal, 1., leaf);

    /* The headlamp: ribs in its glass, and behind it a bright bowl around a bulb. */
    float lens = step(abs(vFact.z - ${numberOf('lights').toFixed(1)}), .5), clear = lens * step(.55, vTint.b);
    vec2 q = vec2(vPlace.z, vPlace.y - .8405) / .088;
    float bowl = length(q);
    base *= mix(1., (.10 + .55 * smoothstep(.16, 1., bowl)) * (.62 + .38 * sin(q.x * 38.)) * (.80 + .20 * step(.0, sin(q.y * 11.))), clear);
    base = mix(base, vec3(.9, .92, .95), clear * smoothstep(.17, .13, bowl) * .6);

    /* The studio: a long lamp above on the left, one behind that draws the edges, a cool strip on the right, a low one on the
       left, and a white wall behind whoever looks. */
    vec3 key = normalize(vec3(-.40 + sway.x * .55, .78, .48 + sway.y * .2)), rear = normalize(vec3(.12, .62, -.78)), cool = normalize(vec3(.95, .14, .26)), low = normalize(vec3(-.84, .05, .52)), wall = normalize(vec3(-.16, .16, .97));
    float soft = mix(.62, .022, gloss * gloss);
    vec3 R = reflect(-V, N);
    vec3 seen = mix(vec3(.006, .007, .010), vec3(.030, .035, .048), smoothstep(-.5, .9, R.y));
    seen += vec3(1.04, .93, .78) * lamp(R, key, vec3(1., 0., .1), vec2(1.05, .19), soft) * mix(.8, 9., gloss * gloss);
    seen += vec3(1.02, .92, .78) * lamp(R, rear, vec3(1., 0., 0.), vec2(1.5, .16), soft) * mix(.5, 5.5, gloss * gloss);
    seen += vec3(1., .82, .58) * lamp(R, low, vec3(0., 1., 0.), vec2(.62, .07), soft) * mix(.2, 3., gloss * gloss);
    seen += vec3(.42, .61, .90) * lamp(R, cool, vec3(0., 1., .1), vec2(.85, .10), soft) * mix(.3, 3.6, gloss * gloss);
    seen += vec3(.23, .22, .21) * smoothstep(.55, 1., dot(R, wall)) * mix(1.5, .8, gloss);
    seen += vec3(.20, .165, .12) * exp(-pow((R.y + .05) * mix(3., 15., gloss), 2.)) * (.35 + .65 * max(R.z, 0.));
    float edge = pow(1. - nv, 5.);
    vec3 mirror = mix(vec3(.045), base, metal);
    mirror += (1. - mirror) * edge * mix(.12, .85, gloss);
    float warm = max(dot(N, key), 0.), cold = max(dot(N, cool), 0.), back = max(dot(N, rear), 0.), up = N.y * .5 + .5;
    vec3 c = base * (1. - metal) * (.13 + .24 * up + .20 * max(N.z, 0.) + 1.35 * warm * vec3(1.1, .97, .80) + .42 * cold * vec3(.6, .8, 1.1) + .5 * back);
    c += seen * mirror + base * metal * (.022 + .045 * up);
    c *= shade * (.42 + .58 * smoothstep(-.02, .28, vPlace.y));

    /* What was not asked for steps back. */
    float own = 1. - step(.5, abs(vFact.z - chosen));
    c *= mix(1., mix(.20, 1.25, own), focus);
    float mine = vMood.a * mix(1., mix(.16, 1.15, own), focus);
    c = mix(c, c * mix(vec3(1.), vMood.rgb, .72) * .55 + vMood.rgb * shade * (.050 + .20 * warm + .06 * up + .66 * pow(1. - nv, 2.2) + .55 * min(1., dot(seen, vec3(.33)))), min(1., mine));
    /* The lamp, lit from behind its glass. */
    c += lens * beam * mix(vTint * (.4 + 1.3 * nv * nv), vec3(1., .84, .58) * (.42 + .5 * smoothstep(1., .3, bowl) + 2.4 * exp(-bowl * bowl * 14.)) * (.86 + .14 * sin(q.x * 38.)), clear);

    float a = 1.;
    if (under > .5) {
      /* Seen in the glass: fainter the higher it is, over the floor it is seen through. */
      float t = eye.y / (eye.y + vPlace.y);
      vec4 glass = floorAt(eye.xz + (vPlace.xz - eye.xz) * t);
      c = glass.rgb + min(c, vec3(1.6)) * .50 * exp(-vPlace.y * 3.1);
      a = glass.a;
    }
    gl_FragColor = vec4(pow(c / (1. + max(c.r, max(c.g, c.b)) * .22), vec3(1. / 2.2)), a);
  }`;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export function createMotoScene(gl: Gl, width: number, height: number): MotoScene {
  const view = makeTable(gl, width, height, { far: WHOLE.far, high: WHOLE.at[1], turn: WHOLE.turn, tilt: WHOLE.tilt, lowest: 0.03, highest: 1.1 });
  const model = new THREE.Group();
  view.table.add(model);

  const mood = range(PARTS.length + 1).map(() => new THREE.Vector4());
  const shared = {
    mood: { value: mood }, paint: { value: new THREE.Vector3(0.3, 0.012, 0.014) }, before: { value: new THREE.Vector3() }, coat: { value: COAT.to }, eye: { value: new THREE.Vector3() }, sway: { value: new THREE.Vector2() },
    focus: { value: 0 }, chosen: { value: -1 }, go: { value: 0 }, gone: { value: 0 }, beam: { value: 0 },
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 at; void main() { at = vec2(position.x, -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 at; ${FLOOR} void main() { vec4 f = floorAt(at); gl_FragColor = vec4(pow(f.rgb / (1. + max(f.r, max(f.g, f.b)) * .22), vec3(1. / 2.2)), f.a); }`,
    uniforms: shared, transparent: true, depthWrite: false,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -2;
  model.add(floor);

  /** One piece of it, and the same piece again as the glass shows it. */
  const place = (shape: THREE.BufferGeometry, own = new THREE.Matrix4(), many = 0) => {
    const pair = [0, 1].map((under) => {
      const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, own: { value: own }, under: { value: under } }, side: THREE.DoubleSide, transparent: under > 0 });
      const mesh = many ? new THREE.InstancedMesh(shape, material, many) : new THREE.Mesh(shape, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = under ? -1 : 0;
      model.add(mesh);
      return mesh;
    });
    return { own, pair };
  };
  place(makeBody());
  const wheels = [
    { ...place(makeWheel('front')), x: WHEEL.front, y: WHEEL.high, z: 0, radius: WHEEL.radius },
    { ...place(makeWheel('rear')), x: WHEEL.rear, y: WHEEL.high, z: 0, radius: WHEEL.radius },
    { ...place(makeFrontSprocket()), x: SPROCKET.front.x, y: SPROCKET.front.y, z: SPROCKET.z, radius: (WHEEL.radius * SPROCKET.front.radius) / SPROCKET.rear.radius },
  ];
  const { own: stand } = place(makeStand());
  // The glass does not show the chain: nobody would miss it, and it has more corners than all the rest.
  const chain = new THREE.InstancedMesh(makeLinks(), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, own: { value: new THREE.Matrix4() }, under: { value: 0 } }, side: THREE.DoubleSide }), LINKS);
  chain.frustumCulled = false;
  model.add(chain);

  let slack = SLACK.fine;
  let loose = SLACK.fine;
  const road = chainRoad(() => slack);
  const [matrix, turn, at, one] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(1, 1, 1)];
  const Z = new THREE.Vector3(0, 0, 1);
  /** Lays the chain with its first link this far along its road. */
  const lay = (far: number) => {
    const step = road.long / LINKS;
    range(LINKS).forEach((i) => {
      const spot = road.at(far + i * step);
      chain.setMatrixAt(i, matrix.compose(at.set(spot.x, spot.y, SPROCKET.z), turn.setFromAxisAngle(Z, spot.turn), one));
    });
    chain.instanceMatrix.needsUpdate = true;
  };

  let laid = '';
  let gone = 0;
  let speed = 0;
  let riding = 0;
  let lit = false;
  let folded = 0;
  let picked: Part | null = null;
  let painted = false;
  const moods: Partial<Record<Part, Mood>> = {};
  const goal = { x: 0, z: 0 };

  return {
    drag: view.orbit.drag,
    release: view.orbit.release,
    tell(next) { PARTS.forEach((part) => { moods[part] = next[part] ?? 'fine'; }); loose = moods.chain === 'late' ? SLACK.late : SLACK.fine; },
    paint(colour) {
      const [r, g, b] = colour;
      const { x, y, z } = shared.paint.value;
      if (r === x && g === y && b === z) return;
      // The first is how it came; the ones after are painted over it.
      if (painted) { shared.before.value.copy(shared.paint.value); shared.coat.value = COAT.from; }
      shared.paint.value.set(r, g, b);
      painted = true;
    },
    choose(part) {
      picked = part;
      const { at: [x, y, z], turn: aim, tilt, far } = part ? SEATS[part] : WHOLE;
      Object.assign(goal, { x: -x, z: -z });
      view.orbit.aim(aim, tilt);
      view.look({ far, high: y });
      if (part) shared.chosen.value = numberOf(part);
    },
    ride(seconds) { riding = seconds; },
    arrive() { riding = ARRIVING_S; speed = 1; folded = FOLDED.turn; shared.beam.value = 1; },
    light(on) { lit = on; },
    pick(x, y) {
      const near = PARTS.flatMap((part) => {
        const { at: middle, more = [] } = SEATS[part];
        return [middle, ...more].map(([a, b, c]) => { const spot = view.project(a + model.position.x, b, c + model.position.z); return { part, far: Math.hypot((spot.x - x) * (width / height), spot.y - y) }; });
      }).sort((a, b) => a.far - b.far)[0];
      return near && near.far < TOUCH ? near.part : null;
    },
    frame(dt) {
      riding = Math.max(0, riding - dt);
      speed = damp(speed, riding > 0 ? 1 : 0, riding > 0 ? RIDE.start : RIDE.stop, dt);
      if (speed < 0.004 && riding === 0) speed = 0;
      const step = speed * FASTEST * dt;
      gone += step;
      slack = damp(slack, loose, 5, dt);
      wheels.forEach(({ own, x, y, z, radius }) => own.makeRotationZ(gone / radius).setPosition(x, y, z));
      const rides = riding > 0 || speed > RIDES;
      folded = damp(folded, rides ? FOLDED.turn : 0, FOLDED.speed, dt);
      shared.coat.value = Math.min(COAT.to, shared.coat.value + COAT.speed * dt);
      stand.makeRotationZ(folded).setPosition(STAND.x, STAND.y, STAND.z);
      // The chain is only laid again when it has moved.
      const key = `${gone.toFixed(4)}|${slack.toFixed(4)}`;
      if (key !== laid) { laid = key; lay((gone / WHEEL.radius) * SPROCKET.rear.radius); }
      PARTS.forEach((part) => {
        const [r, g, b, most] = LIGHT[moods[part] ?? 'fine'];
        const a = rides ? 0 : most;
        const light = mood[numberOf(part)]!;
        // A colour is changed while it cannot be seen, or glides to the next one.
        if (light.w < 0.02) light.set(r, g, b, light.w);
        light.set(a ? damp(light.x, r, 6, dt) : light.x, a ? damp(light.y, g, 6, dt) : light.y, a ? damp(light.z, b, 6, dt) : light.z, damp(light.w, a, 6, dt));
      });
      shared.focus.value = damp(shared.focus.value, picked ? 1 : 0, 5, dt);
      shared.go.value = speed;
      shared.gone.value = gone % 1000;
      shared.beam.value = damp(shared.beam.value, lit || riding > 0 || picked === 'lights' ? 1 : 0, 7, dt);
      shared.sway.value.set(hand.x, hand.y);
      model.position.x = damp(model.position.x, goal.x, 4.2, dt);
      model.position.z = damp(model.position.z, goal.z, 4.2, dt);
      model.position.y = Math.sin(gone * 9) * 0.0012 * speed;
      model.updateWorldMatrix(true, false);
      model.worldToLocal(shared.eye.value.copy(view.eye()));
      view.draw(dt);
    },
    resize: view.resize,
    dispose: view.dispose,
  };
}
