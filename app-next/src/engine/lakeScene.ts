import * as THREE from 'three';
import { damp, type Gl, type Scene3D } from './kit.ts';
import { makeQuad } from './quad.ts';

/**
 * A lake at first light under a volcano, to breathe with: the light on the water comes to your feet
 * as you breathe in and goes back to the shore as you breathe out. Touching the water moves it.
 */
export type Phase = 'in' | 'hold' | 'out';
export type LakeScene = Scene3D & {
  /** Starts the breaths over, from a breath in. */
  begin: (elapsed?:number) => void;
  /** Lets the lake be: no breath to follow. */
  rest: () => void;
  /** A finger on the water, 0 to 1 across and down. */
  touch: (x: number, y: number) => void;
  /** What to do now, and how far into it (0 to 1). Null while resting. */
  now: () => { phase: Phase; part: number } | null;
};

/** In for four, hold for two, out for six: slower out than in is what settles a body. */
const BREATH: ReadonlyArray<{ phase: Phase; seconds: number }> = [{ phase: 'in', seconds: 4 }, { phase: 'hold', seconds: 2 }, { phase: 'out', seconds: 6 }];
const WHOLE = BREATH.reduce((sum, part) => sum + part.seconds, 0);
const RESTING = 0.42;
const RINGS = 5;
const RING_SECONDS = 5;

const FRAGMENT = /* glsl */ `
  uniform float time, breath;
  uniform vec3 rings[${RINGS}];
  const float HORIZON = .56;
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }
  float rough(float x) { return noise(x) * .55 + noise(x * 2.7) * .28 + noise(x * 6.9) * .17; }
  /* The volcano and the island beside it: how high the land is at x. */
  float land(float x) {
    /* A cone that was poured: steep at the crater, long and gentle at the foot. */
    float d = abs(x + .052);
    float big = .262 * exp(-pow(d / .118, 1.06)) + (rough(x * 34.) - .5) * .009 * smoothstep(.30, .02, d);
    big = min(big, .211 + (x + .052) * .10 - .010 * exp(-pow((x + .049) / .012, 2.)) + (rough(x * 90.) - .5) * .006);
    float e = abs(x - .172);
    float small = .070 * exp(-pow(e / .040, 1.1)) + (rough(x * 60. + 9.) - .5) * .003;
    float far = .008 + rough(x * 7. + 3.) * .012;
    return max(max(big, small), far);
  }
  vec3 sky(vec2 p) {
    float h = clamp(p.y, 0., 1.);
    vec3 night = vec3(.006, .011, .024);
    vec3 deep = vec3(.020, .040, .072);
    vec3 dawn = vec3(.52, .27, .115);
    vec3 pale = vec3(.86, .60, .33);
    float side = exp(-pow((p.x - .13) * 1.9, 2.));
    vec3 c = mix(deep, night, smoothstep(.05, .44, h));
    c = mix(c, dawn, exp(-h * 9.5) * (.34 + .62 * side));
    c = mix(c, pale, exp(-h * 24.) * .56 * side);
    /* One long bank of cloud, lit from below. */
    float cloud = smoothstep(.45, .78, rough(p.x * 2.1 + h * 9. + time * .004)) * smoothstep(.10, .17, h) * smoothstep(.34, .20, h);
    return mix(c, mix(vec3(.055, .060, .085), dawn * .72, exp(-h * 7.) * side), cloud * .5);
  }
  vec3 world(vec2 p, float blur) {
    float top = land(p.x);
    float edge = smoothstep(-blur, .0028 + blur, p.y - top);
    vec3 rock = mix(vec3(.090, .062, .050), vec3(.012, .015, .022), smoothstep(.0, .13, p.y));
    /* Only the flank that faces the light catches it, and barely. */
    float lit = smoothstep(.0045, .0, top - p.y) * smoothstep(-.04, .10, p.x) * step(blur, .001);
    rock += vec3(.26, .14, .06) * lit * .7;
    return mix(rock, sky(p), edge);
  }
  void main() {
    vec2 p = vec2((at.x - .5) * aspect, at.y - HORIZON);
    if (p.y > 0.) { gl_FragColor = vec4(pow(world(p, 0.), vec3(.86)), 1.); return; }
    float far = 1. / (.055 - p.y);
    vec2 w = vec2(p.x * far, far);
    float calm = smoothstep(18., 2.5, far);
    vec2 slope = vec2(0.);
    slope += vec2(.9, .5) * cos(dot(w, vec2(1.9, 1.1)) + time * .62) * .017;
    slope += vec2(-.6, .8) * cos(dot(w, vec2(-1.6, 2.7)) + time * .81) * .014;
    slope += vec2(.3, 1.) * cos(dot(w, vec2(.7, 4.9)) - time * 1.12) * .012;
    slope += vec2(.8, -.4) * cos(dot(w, vec2(6.7, -2.9)) + time * 1.43) * .007;
    slope += vec2(-.2, 1.) * cos(dot(w, vec2(-2.4, 11.3)) - time * 1.9) * .006;
    float near = smoothstep(8., 1.7, far);
    slope += vec2(.4, 1.) * cos(dot(w, vec2(7.3, 19.1)) + time * 1.7) * .020 * near;
    slope += vec2(-.5, 1.) * cos(dot(w, vec2(-12.7, 27.3)) - time * 2.1) * .015 * near;
    slope += vec2(.7, .8) * cos(dot(w, vec2(23.9, 36.1)) + time * 2.7) * .011 * near;
    slope += vec2(-.9, .6) * cos(dot(w, vec2(-37.3, 51.7)) - time * 3.1) * .007 * near;
    /* The swell a breath makes: long, and coming to the feet. */
    slope.y += cos(w.y * 1.05 + time * .35 + breath * 4.2) * .020 * (.4 + breath);
    for (int i = 0; i < ${RINGS}; i++) {
      float age = rings[i].z;
      if (age < 0.) continue;
      float off = .055 - (rings[i].y - HORIZON);
      vec2 c = vec2((rings[i].x - .5) * aspect / off, 1. / off);
      vec2 d = w - c;
      float r = length(d) + .001;
      float wave = sin(r * 13. - age * 7.4) * exp(-pow((r - age * .56) * 2.3, 2.)) * exp(-age * .72);
      slope += d / r * wave * .16;
    }
    vec2 m = vec2(p.x + slope.x * 1.5 * (.35 + calm), -p.y * (1. - slope.y * 5.5) - slope.y * (.55 * calm + 1.9 * near) + .001);
    vec3 c = world(vec2(m.x, abs(m.y) * .92), near * .07);
    /* The path of light: as long as the breath. */
    float reach = mix(.10, .60, breath);
    float along = smoothstep(reach + .10, reach - .16, -p.y);
    float wide = .040 + -p.y * .26;
    float lane = exp(-pow((p.x - .10 + slope.x * 2.6) / wide, 2.));
    float broken = mix(smoothstep(-.012, .030, slope.y + slope.x * .35) * .75 + .25, smoothstep(.006, .040, slope.y + slope.x * .2) * 1.5, near);
    c += vec3(.95, .62, .30) * lane * along * broken * (.16 + .34 * breath);
    float dark = smoothstep(.02, .56, -p.y);
    c = mix(c, vec3(.005, .011, .020), dark * (.55 - .16 * breath));
    c += vec3(.030, .052, .076) * near * smoothstep(.0, .05, slope.y) * .5;
    c += vec3(.10, .15, .20) * pow(1. - smoothstep(0., .10, -p.y), 3.) * .10;
    gl_FragColor = vec4(pow(max(c, 0.), vec3(.86)), 1.);
  }
`;

const soft = (x: number) => x * x * (3 - 2 * x);

export function createLakeScene(gl: Gl, width: number, height: number): LakeScene {
  const rings = Array.from({ length: RINGS }, () => new THREE.Vector3(0, 0, -1));
  const quad = makeQuad(gl, width, height, FRAGMENT, { time: { value: 0 }, breath: { value: RESTING }, rings: { value: rings } });
  let clock: number | null = null;
  let next = 0;

  const now: LakeScene['now'] = () => {
    if (clock === null) return null;
    const into = clock % WHOLE;
    const before = BREATH.map((_, i) => BREATH.slice(0, i).reduce((sum, part) => sum + part.seconds, 0));
    const index = before.findLastIndex((start) => into >= start);
    const part = BREATH[index]!;
    return { phase: part.phase, part: (into - before[index]!) / part.seconds };
  };
  const wanted = (): number => {
    const at = now();
    if (!at) return RESTING;
    if (at.phase === 'hold') return 1;
    return at.phase === 'in' ? soft(at.part) : 1 - soft(at.part);
  };

  return {
    begin(elapsed=0) { clock = elapsed; },
    rest() { clock = null; },
    touch(x, y) {
      if (y < 1 - 0.55) return;
      rings[next % RINGS]!.set(x, 1 - y, 0);
      next += 1;
    },
    now,
    frame(dt) {
      quad.uniforms.time.value += dt;
      if (clock !== null) clock += dt;
      quad.uniforms.breath.value = damp(quad.uniforms.breath.value, wanted(), 6, dt);
      rings.forEach((ring) => { if (ring.z >= 0) ring.z = ring.z > RING_SECONDS ? -1 : ring.z + dt; });
      quad.draw();
    },
    resize: quad.resize,
    dispose: quad.dispose,
  };
}
