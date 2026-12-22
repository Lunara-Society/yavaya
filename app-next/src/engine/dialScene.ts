import * as THREE from 'three';
import { damp, hand, type Gl, type Scene3D } from './kit.ts';
import { makeQuad } from './quad.ts';

/**
 * The instrument a reading is told to: a brass case, a face of black enamel under glass, and hands with weight. Around it are
 * inlaid the stretches that are well, a little off, high and dangerous; the one the hand stands in is lit. For blood pressure
 * there are two of everything: gold for the upper number, silver for the lower.
 */
/** -1 too low, 0 well, 1 a little off, 2 high, 3 dangerous, 4 not judged: a child's pressure, or minutes that go by. */
export type Tone = -1 | 0 | 1 | 2 | 3 | 4;
/** Until which part of the scale (0 to 1) a stretch goes, from the left. */
export type Stretch = { to: number; tone: Tone };
export type DialLook = {
  /** Large marks along the scale, and how many small ones between two of them. */
  marks: number;
  between: number;
  outer: readonly Stretch[];
  /** The ring of the second hand, if there is one. */
  inner?: readonly Stretch[];
};
export type DialScene = Scene3D & {
  face: (look: DialLook) => void;
  /** Where the hands go, 0 to 1. Null: it rests before the scale begins. */
  point: (upper: number | null, lower?: number | null) => void;
  /** Where the first hand is on its way now: what ticks as it passes. */
  at: () => number;
};

/** The scale goes from the lower left, over the top, to the lower right. In turns of the circle, from the top. */
export const SWEEP = 0.75;
export const angleOf = (part: number): number => (part - 0.5) * SWEEP * 2 * Math.PI;
/** Where the case stands in the picture, in heights of it: what is written on the face is put by it. */
export const CASE = { radius: 0.468, numbers: 0.272 };

const MOST = 6;
const REST = -0.055;

const FRAGMENT = /* glsl */ `
  uniform vec2 outer[${MOST}], inner[${MOST}];
  uniform float marks, between, second, first, other, awake; uniform vec2 lean;
  const float PI = 3.14159265, SWEEP = ${(SWEEP * 2 * Math.PI).toFixed(5)};
  const vec3 GOLD = vec3(1., .60, .20), PALE = vec3(1., .86, .56), STEEL = vec3(.80, .83, .88);
  /* The page it stands on, #04060A: its edges are not seen. */
  const vec3 PAGE = vec3(.00011, .00026, .00081);
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float grain(float a) { float i = floor(a), f = fract(a); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }
  vec3 lamp() { return normalize(vec3(-.46 + lean.x * .5, .62 + lean.y * .35, .63)); }
  vec3 metal(vec3 n, vec3 base, vec3 shine) {
    float hot = pow(max(0., dot(n, lamp())), 6.5), cold = pow(max(0., dot(n, normalize(vec3(.82, .05, .35)))), 9.);
    return base * (.045 + .22 * max(0., n.y) + 1.05 * hot) + shine * pow(hot, 2.6) * 1.1 + vec3(.30, .42, .50) * cold * .12;
  }
  /* A hand: broad where it is held, a point where it reads, with a ridge along the middle. x runs along it. */
  float blade(vec2 q, float reach, float wide) {
    float along = clamp(q.x / reach, -.24, 1.);
    float half_ = along < 0. ? wide * (1.15 + along * .5) : wide * mix(1.15, .16, along);
    return max(abs(q.y) - half_, max(q.x - reach, -q.x - reach * .24));
  }
  vec2 turned(vec2 p, float part) { float a = PI * .5 - (part - .5) * SWEEP; float s = sin(a), k = cos(a); return vec2(p.x * k + p.y * s, -p.x * s + p.y * k); }
  vec3 enamel(float tone) {
    if (tone < -.5) return vec3(.100, .300, .640);
    if (tone < .5) return vec3(.030, .460, .360);
    if (tone < 1.5) return vec3(.900, .560, .110);
    if (tone < 2.5) return vec3(.880, .220, .055);
    if (tone < 3.5) return vec3(.560, .018, .030);
    return vec3(.430, .310, .150);
  }
  /* One inlaid ring. Its stretch under the hand is lit from behind; the others wait. */
  void ring(vec2 stops[${MOST}], float part, float reads, float r, float from, float to, float px, inout vec3 c) {
    float half_ = (to - from) * .5, d = abs(r - (from + to) * .5) - half_;
    float ends = max(-part, part - 1.) * SWEEP * r;
    float edge = max(d, ends);
    if (edge > .012) return;
    float begin = 0., tone = 0., start = 0., stop = 1., lit = 0.;
    for (int i = 0; i < ${MOST}; i++) {
      float end = stops[i].x;
      if (part >= begin && part < end) { tone = stops[i].y; start = begin; stop = end; lit = step(begin, reads) * step(reads, end + step(.9999, end)); }
      begin = end;
    }
    float gap = min(part - start, stop - part) * SWEEP * r;
    float seam = smoothstep(.0008, .0042, gap);
    vec3 glass = enamel(tone);
    float across = (r - from) / (to - from);
    vec3 dull = glass * (.10 + .10 * across) + PALE * .010;
    vec3 bright = glass * (.66 + .40 * exp(-pow((part - reads) * 9., 2.))) + PALE * .07 * exp(-pow((across - .5) * 3., 2.));
    vec3 inlay = mix(dull, bright, lit * awake) * seam;
    /* Brass wire holds it on both sides. */
    float wire = smoothstep(.0050, .0022, abs(edge));
    inlay = mix(inlay, metal(normalize(vec3(0., sign(r - (from + to) * .5) * .5, .85)), GOLD, PALE) * .62, wire);
    c = mix(c, inlay, smoothstep(px, -px, edge - .0040));
  }
  void main() {
    vec2 p = (at - .5) * vec2(aspect, 1.);
    float px = 1.5 / 640., r = length(p);
    float glow = exp(-pow((p.x + .10 - lean.x * .6) * 1.15, 2.)) * exp(-pow((p.y - .32 - lean.y * .12) * 1.7, 2.));
    vec3 c = PAGE + vec3(.0120, .0108, .0092) * glow * smoothstep(.64, .47, r);
    const float RIM = ${CASE.radius}, FACE = .404;
    c *= 1. - .88 * exp(-pow(max(0., length(p - vec2(.030, -.036)) - RIM) * 15., 2.));
    vec2 way = p / max(r, 1e-4);
    float around = atan(p.x, p.y), part = around / SWEEP + .5;
    if (r < RIM + px) {
      /* The case: a milled edge for the fingers, a broad polished bevel, and a bright lip that holds the glass. */
      float k = clamp((r - FACE) / (RIM - FACE), 0., 1.);
      float mill = smoothstep(.80, .84, k);
      float teeth = sin(around * 190.);
      float slope = mix(mix(-.85, .30, smoothstep(.0, .22, k)), mix(.42, .95, smoothstep(.30, .98, k)), smoothstep(.20, .34, k));
      vec3 n = normalize(vec3(way * slope + vec2(-way.y, way.x) * teeth * .55 * mill, .62));
      vec3 ring_ = metal(n, GOLD, PALE) * (.86 + .14 * grain(around * 120. + 40.));
      ring_ *= mix(1., .55 + .45 * smoothstep(-.6, .8, teeth), mill);
      ring_ *= 1. - .70 * smoothstep(.030, .0, abs(k - .22)) - .55 * smoothstep(.022, .0, abs(k - .80));
      c = mix(c, ring_, smoothstep(px, -px, r - RIM));
    }
    if (r < FACE + px) {
      /* Black enamel, polished in circles: the light lies on it as two soft fans. */
      float fan = pow(abs(cos(around - 1.05 - lean.x * .5)), 14.) + .5 * pow(abs(cos(around + .85)), 20.);
      vec3 f = vec3(.0034, .0040, .0058) + vec3(.0125, .0118, .0108) * fan * smoothstep(.02, .30, r) + vec3(.0030) * grain(r * 420.);
      /* The glass is set deep: the case throws its shadow on the upper part of the face. */
      f *= 1. - .78 * smoothstep(.060, .0, FACE - r - .020 * max(0., way.y));
      ring(outer, part, first, r, .346, .372, px, f);
      if (second > .5) ring(inner, part, other, r, .208, .226, px, f);
      /* Engraved marks, filled with pale gold. */
      if (part > -.004 && part < 1.004) {
        float each = marks * between, near = floor(part * each + .5) / each;
        float big = step(abs(fract(near * marks + .5) - .5), .001);
        float off = abs(part - near) * SWEEP * r;
        float mark = max(off - mix(.0010, .0022, big), abs(r - mix(.328, .320, big)) - mix(.0085, .0165, big));
        f = mix(f, PALE * mix(.24, .62, big) * (.8 + .4 * max(0., way.y)), smoothstep(px, -px, mark));
      }
      /* The hands, each with its own shadow under it. */
      vec2 sh = vec2(.012, -.016);
      for (int i = 0; i < 2; i++) {
        bool top = i == 1;
        if (!top && second < .5) continue;
        float reads = top ? first : other, reach = top ? .318 : .196, wide = top ? .0125 : .0135;
        vec2 q = turned(p, reads), s = turned(p - sh, reads);
        f *= 1. - .62 * smoothstep(.016, -.008, blade(s, reach, wide));
        float d = blade(q, reach, wide);
        float side = sign(q.y);
        float a = PI * .5 - (reads - .5) * SWEEP;
        vec2 out_ = vec2(-sin(a), cos(a)) * side;
        vec3 n = normalize(vec3(out_ * .80, .66));
        /* Whichever way it points, some of the room is seen in it: a hand is never lost on the black. */
        vec3 m = top ? metal(n, GOLD * 1.15, PALE * 1.1) + GOLD * .17 : metal(n, STEEL * .95, vec3(1.)) + STEEL * .15;
        m += (top ? PALE : vec3(1.)) * .20 * smoothstep(.0016, .0, abs(q.y));
        f = mix(f, m, smoothstep(px, -px, d));
      }
      /* The cap that holds them, turned on a lathe. */
      float cap = r - .034;
      f *= 1. - .60 * smoothstep(.020, .0, length(p - sh) - .036);
      if (cap < px) {
        float k = r / .034;
        vec3 n = normalize(vec3(way * (k > .55 ? .75 : -.30) * smoothstep(.0, .3, k), .8));
        f = mix(f, metal(n, GOLD, PALE) * (.80 + .20 * sin(r * 1700.)), smoothstep(px, -px, cap));
      }
      c = mix(c, f, smoothstep(px, -px, r - FACE));
      /* The glass over it: a window seen in it, sliding with the hand, and a thin bright edge. */
      vec2 w = p - vec2(-.105 - lean.x * .10, .175 - lean.y * .07);
      float pane = smoothstep(.02, -.02, max(abs(w.x + w.y * .32) - .115, abs(w.y) - .125)) * smoothstep(FACE, FACE - .05, r);
      float bar = smoothstep(.003, .008, abs(w.x + w.y * .32)) * smoothstep(.003, .008, abs(w.y));
      c += vec3(.0300, .0330, .0370) * pane * bar * (.45 + .55 * smoothstep(-.12, .12, w.y));
      c += vec3(.050, .060, .070) * smoothstep(.010, .0, abs(r - FACE + .010)) * max(0., dot(way, normalize(vec2(-.6 + lean.x, .8))));
    }
    vec2 side = smoothstep(vec2(0.), vec2(.16, .045), vec2(min(at.x, 1. - at.x), min(at.y, 1. - at.y)));
    c = mix(PAGE, c, side.x * side.y);
    gl_FragColor = vec4(pow(max(c, 0.), vec3(1. / 2.2)), 1.);
  }
`;

/** A hand has weight: it swings past where it goes, once, and comes back. */
const STIFF = 46;
const HEAVY = 9.2;
const WAKES = 3.2;
const FOLLOW = 5.5;

type Swing = { at: number; speed: number; to: number };
function swing(one: Swing, dt: number): void {
  one.speed += ((one.to - one.at) * STIFF - one.speed * HEAVY) * dt;
  // The pin below the scale stops it.
  one.at = Math.max(REST - 0.01, Math.min(1.03, one.at + one.speed * dt));
}

export function createDialScene(gl: Gl, width: number, height: number): DialScene {
  const blank = () => Array.from({ length: MOST }, () => new THREE.Vector2(1, 0));
  const lean = new THREE.Vector2();
  const quad = makeQuad(gl, width, height, FRAGMENT, { outer: { value: blank() }, inner: { value: blank() }, marks: { value: 9 }, between: { value: 2 }, second: { value: 0 }, first: { value: REST }, other: { value: REST }, awake: { value: 0 }, lean: { value: lean } });
  const { uniforms } = quad;
  const upper: Swing = { at: REST, speed: 0, to: REST };
  const lower: Swing = { at: REST, speed: 0, to: REST };
  const lay = (into: THREE.Vector2[], stretches: readonly Stretch[]) => into.forEach((stop, i) => { const one = stretches[i]; stop.set(one?.to ?? 1, one?.tone ?? stretches.at(-1)?.tone ?? 0); });

  return {
    face(look) {
      uniforms.marks.value = look.marks;
      uniforms.between.value = look.between;
      uniforms.second.value = look.inner ? 1 : 0;
      lay(uniforms.outer.value, look.outer);
      if (look.inner) lay(uniforms.inner.value, look.inner);
    },
    point(first, second = null) {
      upper.to = first ?? REST;
      lower.to = second ?? REST;
    },
    at: () => upper.at,
    frame(dt) {
      swing(upper, dt);
      swing(lower, dt);
      uniforms.first.value = upper.at;
      uniforms.other.value = lower.at;
      uniforms.awake.value = damp(uniforms.awake.value, upper.to > 0 ? 1 : 0, WAKES, dt);
      lean.set(damp(lean.x, hand.x, FOLLOW, dt), damp(lean.y, hand.y, FOLLOW, dt));
      quad.draw();
    },
    resize: quad.resize,
    dispose: quad.dispose,
  };
}
