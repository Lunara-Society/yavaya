import * as THREE from 'three';
import { damp, hand, voice, type Gl, type Scene3D } from './kit.ts';
import { makeQuad } from './quad.ts';

/**
 * One gold string stretched over black lacquer, like an instrument's. It is still until somebody speaks, then it swings as
 * far as the voice goes, and the eye sees what it sees of a real one: a veil, brighter where the string turns back. When a
 * phrase was understood, light runs along it once.
 */
export type StringScene = Scene3D & {
  /** Touches it: the phone is saying a word. */
  pluck: (strength: number) => void;
  /** Everything was understood. */
  shine: () => void;
};

const FRAGMENT = /* glsl */ `
  uniform float time, swing, run; uniform vec2 hand;
  const float PI = 3.14159265;
  const vec3 GOLD = vec3(1., .60, .20), PALE = vec3(1., .86, .56);
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float grain(float a) { float i = floor(a), f = fract(a); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }
  /* A round thing of this half-width, lit from the upper left: dark under, a line of lamp above its middle. */
  vec3 rod(float y, float wide, float shine) {
    float n = clamp(y / wide, -1., 1.), up = sqrt(max(0., 1. - n * n));
    float lamp = pow(max(0., n * .62 + up * .78), 9.);
    float sky = max(0., n) * .30 + .10;
    return GOLD * (sky * 1.2 + lamp * 1.1 * shine) + PALE * pow(lamp, 2.) * 1.1 * shine;
  }
  void main() {
    vec2 p = (at - .5) * vec2(aspect, 1.);
    float px = 1.4 / 420.;
    float end = aspect * .5 - .16, u = clamp((p.x + end) / (2. * end), 0., 1.);
    /* Lacquer: nearly black, with the long soft reflection of the lamp, which follows the hand. */
    float lamp = exp(-pow((p.x - hand.x * .9 + aspect * .16) * .9, 2.)) * exp(-pow((p.y - .30 - hand.y * .12) * 2.6, 2.));
    vec3 c = vec3(.0014, .0021, .0040) + vec3(.0098, .0092, .0084) * lamp + vec3(.0007) * grain(p.y * 260. + 9.) * grain(p.x * 3. + 2.);
    /* How far it swings here: the whole of it most, its halves a little. */
    float reach = swing * (.235 * sin(PI * u) + .055 * abs(sin(2. * PI * u)) * (.6 + .4 * sin(time * 1.7)));
    float wide = .0105;
    float inside = step(-end, p.x) * step(p.x, end);
    /* The lamp along it, moving with the hand; and the light of a phrase well said, once from the middle to both ends. */
    float shine = .62 + .75 * exp(-pow((p.x + aspect * .14 - hand.x * .8) * 1.5, 2.));
    float gone = run * (end + .5);
    shine += 5.5 * exp(-pow((abs(p.x) - gone) * 4., 2.)) * smoothstep(1., .55, run) * step(.001, run);
    /* Its shadow on the lacquer, wider and softer as it swings. */
    float far = abs(p.y + .052);
    c *= 1. - .78 * inside * exp(-pow(far / (.018 + reach * .72), 2.)) * (1. - swing * .45);
    /* The veil: a string is seen most where it is slowest, at both ends of its swing. */
    float away = abs(p.y) / max(reach, .0001);
    float veil = smoothstep(wide * .8, wide * 2.6, reach) * (wide * 2.1 / (max(reach, .0001) * sqrt(max(.035, 1. - away * away)))) * smoothstep(1. + px / max(reach, .0001) * 1.5, 1. - px / max(reach, .0001) * 1.5, away);
    c += inside * min(veil, 1.6) * mix(GOLD, PALE, smoothstep(.35, 1.5, veil) * .5) * (.16 + .42 * shine);
    /* The string itself: whole at rest, and as a few quick glimpses while it swings. */
    float still = 1. - smoothstep(.0, .05, reach);
    vec3 body = rod(p.y, wide, shine);
    c = mix(c, body, inside * still * smoothstep(wide + px, wide - px, abs(p.y)));
    for (int i = 0; i < 3; i++) {
      float y = reach * sin(time * (31. + float(i) * 11.3) + float(i) * 2.4);
      c += inside * (1. - still) * .42 * rod(p.y - y, wide, shine) * smoothstep(wide + px, wide - px, abs(p.y - y));
    }
    /* Two pegs it is wound on. */
    vec2 q = vec2(abs(p.x) - end, p.y);
    float peg = length(q) - .046;
    c *= 1. - .75 * smoothstep(.075, .0, length(q - vec2(.010 * sign(p.x), -.026)) - .040) * smoothstep(-.004, .004, peg);
    if (peg < px) {
      vec2 n2 = q * vec2(sign(p.x), 1.) / .046; float up = sqrt(max(0., 1. - min(1., dot(n2, n2))));
      vec3 n = normalize(vec3(n2 * smoothstep(.45, 1., length(n2)), up + .25));
      float hot = pow(max(0., dot(n, normalize(vec3(-.50 + hand.x * .5, .58 + hand.y * .4, .64)))), 7.);
      vec3 gold = GOLD * (.05 + .16 * max(0., n.y) + .95 * hot) + PALE * pow(hot, 3.) * .9;
      gold *= 1. - .55 * smoothstep(.0022, .0, abs(length(q) - .029));
      gold *= 1. - .85 * smoothstep(.0035, .0015, abs(q.x * sign(p.x) * .7 + q.y * .7)) * step(length(q), .021);
      c = mix(c, gold, smoothstep(px, -px, peg));
    }
    gl_FragColor = vec4(pow(c / (1. + c * .18), vec3(1. / 2.2)), 1.);
  }
`;

const LOUDEST = 1;
const RISE = 16;
const FALL = 4.6;
/** A word of the phone's lasts about this long. */
const PLUCK_FALL = 5;
const RUN_SECONDS = 1.1;

export function createStringScene(gl: Gl, width: number, height: number): StringScene {
  const quad = makeQuad(gl, width, height, FRAGMENT, { time: { value: 0 }, swing: { value: 0 }, run: { value: 0 }, hand: { value: new THREE.Vector2() } });
  let plucked = 0;
  return {
    pluck(strength) { plucked = Math.max(plucked, strength); },
    shine() { quad.uniforms.run.value = 0.001; },
    frame(dt) {
      const u = quad.uniforms;
      u.time.value += dt;
      plucked = damp(plucked, 0, PLUCK_FALL, dt);
      const goal = Math.min(LOUDEST, Math.max(voice.level, plucked));
      u.swing.value = damp(u.swing.value, goal, goal > u.swing.value ? RISE : FALL, dt);
      if (u.run.value > 0) u.run.value = u.run.value >= 1 ? 0 : u.run.value + dt / RUN_SECONDS;
      u.hand.value.set(hand.x, hand.y);
      quad.draw();
    },
    resize: quad.resize,
    dispose: quad.dispose,
  };
}
