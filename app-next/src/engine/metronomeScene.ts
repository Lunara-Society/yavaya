import * as THREE from 'three';
import { damp, hand, voice, type Gl, type Scene3D } from './kit.ts';
import { makeQuad } from './quad.ts';

/**
 * A metronome of black lacquer and gold. While somebody answers it swings, slow and even, the pace of a calm voice. When they
 * finish, its weight slides to how fast they really spoke: up is slower and down is faster, as on a real one.
 */
export type MetronomeScene = Scene3D & {
  /** Somebody is answering. */
  listen: (on: boolean) => void;
  /** How fast they spoke, in words a minute; null puts the weight back in the middle of the calm part. */
  pace: (words: number | null) => void;
};

/** The ends of its scale, and the part of it where a voice is easy to follow. */
const SLOWEST = 80;
const FASTEST = 240;
const CALM = [120, 190] as const;
const along = (words: number) => Math.min(1, Math.max(0, (words - SLOWEST) / (FASTEST - SLOWEST)));

const FRAGMENT = /* glsl */ `
  uniform float swing, slide, lit; uniform vec2 hand, calm;
  const vec3 GOLD = vec3(1., .60, .20), PALE = vec3(1., .86, .56);
  const vec2 PIVOT = vec2(0., -.300);
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float grain(float a) { float i = floor(a), f = fract(a); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }
  float box(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
  /* Wide below, narrow above (I. Quilez). */
  float wedge(vec2 p, float low, float high, float tall) {
    vec2 k1 = vec2(high, tall), k2 = vec2(high - low, 2. * tall);
    p.x = abs(p.x);
    vec2 ca = vec2(p.x - min(p.x, p.y < 0. ? low : high), abs(p.y) - tall);
    vec2 cb = p - k1 + k2 * clamp(dot(k1 - p, k2) / dot(k2, k2), 0., 1.);
    float s = cb.x < 0. && ca.y < 0. ? -1. : 1.;
    return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
  }
  float body(vec2 p) { return wedge(p - vec2(0., .015), .262, .108, .395) - .012; }
  /* Gold seen from a slope that looks this way. */
  vec3 gold(vec3 n) {
    vec3 lamp = normalize(vec3(-.46 + hand.x * .5, .62 + hand.y * .35, .63));
    float hot = pow(max(0., dot(n, lamp)), 6.5);
    return GOLD * (.050 + .24 * max(0., n.y) + 1.05 * hot) + PALE * pow(hot, 2.6) * 1.1;
  }
  void main() {
    vec2 p = (at - .5) * vec2(aspect, 1.);
    p.x += aspect * .5 - .46;
    float px = 1.5 / 420.;
    float glow = exp(-pow((p.x - .25 - hand.x * .7) * 1.0, 2.)) * exp(-pow((p.y - .34 - hand.y * .12) * 2.2, 2.));
    vec3 c = vec3(.0014, .0021, .0040) + vec3(.0105, .0098, .0088) * glow + vec3(.0007) * grain(p.y * 260. + 9.) * grain(p.x * 3. + 2.);
    /* What it stands on, and its shadow, away from the lamp. */
    c *= 1. - .80 * exp(-pow(max(0., body(p - vec2(.050, -.030))) * 9., 2.));
    c *= 1. - .85 * exp(-pow(max(0., box(p - vec2(.012, -.455), vec2(.305, .012), .01)) * 22., 2.));
    float foot = box(p - vec2(0., -.420), vec2(.300, .022), .010);
    if (foot < px) {
      float y = (p.y + .420) / .022;
      vec3 wood = gold(normalize(vec3(0., y * .9 + .15, .8))) * (.55 + .45 * smoothstep(-.9, .4, y));
      c = mix(c, wood, smoothstep(px, -px, foot));
    }
    float d = body(p);
    if (d < px) {
      vec2 e = vec2(.003, 0.);
      vec2 g = normalize(vec2(body(p + e) - body(p - e), body(p + e.yx) - body(p - e.yx)) + 1e-5);
      /* Lacquer deep enough to hold the lamp as a long soft streak. */
      float streak = exp(-pow((p.x + .10 + p.y * .20 - hand.x * .22) * 13., 2.)) * smoothstep(-.42, .30, p.y);
      vec3 front = vec3(.0042, .0046, .0066) + vec3(.030, .028, .026) * streak + vec3(.006) * smoothstep(-.4, .4, p.y);
      float rim = smoothstep(-.0135, -.0085, d);
      front = mix(front, gold(normalize(vec3(g * .85, .55))), rim);
      /* The brass scale, brushed sideways, with a line for each step and the calm part brighter. */
      float plate = wedge(p - vec2(0., .060), .066, .044, .285) - .004;
      float up = (p.y + .225) / .570;
      float brush = grain(p.y * 420. + 3.) * .5 + grain(p.y * 150. + 7.) * .5;
      float inside = smoothstep(calm.x - .012, calm.x + .012, 1. - up) * smoothstep(calm.y + .012, calm.y - .012, 1. - up);
      vec3 brass = GOLD * (.050 + .075 * brush) + PALE * .10 * exp(-pow((p.x * 5. + p.y * 1.1 - .30 - hand.x * 1.2) * 1.5, 2.));
      brass += (GOLD * .20 + PALE * .10) * inside * (.45 + .55 * lit);
      float mark = abs(fract(up * 12. + .5) - .5) / 12. * .570;
      float reach = mod(floor(up * 12. + .5), 3.) < .5 ? .036 : .020;
      brass *= 1. - .82 * smoothstep(.0024 + px * .5, .0024 - px * .5, mark) * step(abs(p.x), reach) * step(.02, up) * step(up, .985);
      front *= 1. - .6 * smoothstep(.012, 0., abs(plate)) * step(0., plate);
      front = mix(front, brass, smoothstep(px, -px, plate));
      c = mix(c, front, smoothstep(px, -px, d));
    }
    /* The rod, its weight, and the shadow both throw on the front. */
    float s = sin(swing), o = cos(swing);
    vec2 rel = p - PIVOT; vec2 r = vec2(rel.x * o - rel.y * s, rel.x * s + rel.y * o);
    vec2 relS = rel - vec2(.020, -.018); vec2 rs = vec2(relS.x * o - relS.y * s, relS.x * s + relS.y * o);
    float high = mix(.545, .165, slide);
    float shade = min(box(rs - vec2(0., .325), vec2(.005, .325), .004), wedge(rs - vec2(0., high), .036, .050, .034));
    c *= 1. - .62 * exp(-pow(max(0., shade) * 48., 2.)) * smoothstep(.03, -.01, d);
    float rod = box(r - vec2(0., .325), vec2(.0056, .325), .005);
    if (rod < px) {
      float x = clamp(r.x / .0056, -1., 1.);
      vec3 n = vec3(x * o, -x * s, sqrt(max(0., 1. - x * x)));
      c = mix(c, gold(normalize(n + vec3(0., .12, 0.))) * 1.25 + GOLD * .05, smoothstep(px, -px, rod));
    }
    vec2 w = r - vec2(0., high);
    float weight = wedge(w, .036, .050, .034) - .004;
    if (weight < px) {
      vec2 e = vec2(.003, 0.);
      vec2 g = vec2(wedge(w + e, .036, .050, .034) - wedge(w - e, .036, .050, .034), wedge(w + e.yx, .036, .050, .034) - wedge(w - e.yx, .036, .050, .034));
      g = vec2(g.x * o + g.y * s, -g.x * s + g.y * o);
      float edge = smoothstep(-.016, 0., weight);
      vec3 n = normalize(vec3(g / max(length(g), 1e-4) * edge * 1.1 + vec2(0., .22), .85));
      vec3 face = gold(n) * 1.15 + GOLD * .055 + GOLD * .05 * grain(w.y * 500. + 5.);
      face *= 1. - .60 * smoothstep(.0032, .0012, abs(w.y)) * step(abs(w.x), .030);
      c = mix(c, face, smoothstep(px, -px, weight));
    }
    float hub = length(rel) - .026;
    if (hub < px) {
      vec2 n2 = rel / .026; float ring = smoothstep(.50, 1., length(n2));
      vec3 face = gold(normalize(vec3(n2 * ring, .75))) + GOLD * .04;
      face *= 1. - .6 * smoothstep(.0030, .0010, abs(length(rel) - .014));
      c = mix(c, face, smoothstep(px, -px, hub));
    }
    gl_FragColor = vec4(pow(c / (1. + c * .18), vec3(1. / 2.2)), 1.);
  }
`;

const TURN = Math.PI * 2;
/** There and back in this long: a calm breath of a rhythm. */
const SECONDS = 2.1;
const WIDEST = 0.40;
/** It never stops while they think: it is waiting for them. */
const QUIETEST = 0.17;
const RISE = 1.6;
const FALL = 1.1;
const SLIDE = 2.6;
const LIGHT = 3;
const MIDDLE = 150;

export function createMetronomeScene(gl: Gl, width: number, height: number): MetronomeScene {
  const quad = makeQuad(gl, width, height, FRAGMENT, {
    swing: { value: 0 }, slide: { value: along(MIDDLE) }, lit: { value: 0 }, hand: { value: new THREE.Vector2() }, calm: { value: new THREE.Vector2(along(CALM[0]), along(CALM[1])) },
  });
  let open = false;
  let turn = 0;
  let wide = 0;
  let goal = along(MIDDLE);
  let light = 0;
  return {
    listen(on) { open = on; },
    pace(words) {
      goal = along(words ?? MIDDLE);
      light = words !== null && words >= CALM[0] && words <= CALM[1] ? 1 : 0;
    },
    frame(dt) {
      const u = quad.uniforms;
      const target = open ? QUIETEST + (WIDEST - QUIETEST) * voice.level : 0;
      wide = damp(wide, target, target > wide ? RISE : FALL, dt);
      turn = (turn + (dt / SECONDS) * TURN) % TURN;
      u.swing.value = Math.sin(turn) * wide;
      u.slide.value = damp(u.slide.value, goal, SLIDE, dt);
      u.lit.value = damp(u.lit.value, light, LIGHT, dt);
      u.hand.value.set(hand.x, hand.y);
      quad.draw();
    },
    resize: quad.resize,
    dispose: quad.dispose,
  };
}
