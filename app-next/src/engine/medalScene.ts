import * as THREE from 'three';
import { damp, hand, type Gl, type Scene3D } from './kit.ts';
import { bringPicture, type Picture } from './picture.ts';
import { makeQuad } from './quad.ts';

/**
 * A pet's medal, hanging from its collar: its picture under glass, or black enamel, with the name raised in gold on one side,
 * and on the other solid gold with the family's phone cut into it. It hangs as a real one does: the phone is tipped and it
 * swings, a finger turns it round.
 */
export type MedalScene = Scene3D & {
  /** Both sides as one picture, white on black: the name on the left half, the phone on the right. The letters rise as they are read. */
  engrave: (picture: Picture) => void;
  /** The animal itself, in a square picture; null for the enamel alone. */
  portray: (picture: Picture | null) => void;
  /** How far round it is, in half turns. */
  at: () => number;
  /** Follows a finger that takes it so far round, and is let go of at a speed: says which side it will come to rest on. */
  hold: (halves: number) => void;
  release: (speed: number) => 'name' | 'phone';
  /** Goes to the side that is asked for. */
  show: (side: 'name' | 'phone') => void;
};

const FRAGMENT = /* glsl */ `
  uniform sampler2D marks, portrait; uniform float swing, yaw, cut, had, pictured; uniform vec2 hand;
  const float R = .286, H = .0125, L = .334, FAR = 2.7;
  const vec2 PIN = vec2(0., .300);
  const vec3 GOLD = vec3(1., .60, .20), PALE = vec3(1., .86, .56), COOL = vec3(.52, .70, .82);
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float grain(float a) { float i = floor(a), f = fract(a); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1.)), f.x), f.y); }
  vec3 lamp() { return normalize(vec3(-.50 + hand.x * .55, .58 + hand.y * .40, .64)); }
  /* What polished gold sees around it: a wide warm window above on the left, a thin cold one on the right, the dark room. */
  vec3 gold(vec3 n, vec3 v, float rough) {
    vec3 r = reflect(v, n);
    float window = smoothstep(.62 - rough, .97, dot(r, lamp()));
    float strip = smoothstep(.90 - rough * .4, .99, dot(r, normalize(vec3(.86, .12, .42))));
    float sky = .5 + .5 * r.y;
    return GOLD * (.034 + .150 * sky * sky + .95 * window) + PALE * pow(window, 3.) * .95 + COOL * strip * .16;
  }
  mat3 round2(float a, float b) { float s = sin(a), c = cos(a), t = sin(b), d = cos(b); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.) * mat3(d, 0., -t, 0., 1., 0., t, 0., d); }
  /* How high the letters stand (or how deep they are cut) at a place of the coin. Soft, so their sides catch the light. */
  float letters(vec2 q, float side, float blur) {
    /* Seen from behind, left is right. */
    vec2 uv = vec2(side > .5 ? -q.x : q.x, q.y) / R * .5 + .5;
    if (min(uv.x, uv.y) < 0. || max(uv.x, uv.y) > 1.) return 0.;
    return texture2D(marks, vec2(uv.x * .5 + side * .5, uv.y), blur).r;
  }
  /* The coin's own surface: its rim, a fine line inside it, and what is written. Colour comes back in c. */
  vec3 coin(vec2 q, float side, vec3 v, mat3 turn, float px) {
    float r = length(q);
    vec2 away = q / max(r, 1e-4);
    float read = (side > .5 ? -q.x : q.x) / R * .5 + .5;
    float seen = smoothstep(cut + .02, cut - .10, read) * had;
    float mark = letters(q, side, -.4);
    /* Which way their sides look: asked all around, near and a little farther, so that no step of the picture shows. */
    vec2 slope = vec2(0.);
    for (int i = 0; i < 8; i++) {
      vec2 way = vec2(cos(float(i) * .7854 + .39), sin(float(i) * .7854 + .39));
      slope += way * (letters(q + way * .0022, side, .4) * .5 + letters(q + way * .0044, side, 1.1) * .5);
    }
    slope *= .40 * seen;
    float face = side > .5 ? -1. : 1.;
    /* The rim is a half round; the line inside it a thin one. */
    float k = clamp((r - (R - .030)) / .030, 0., 1.) * 2. - 1.;
    float line = clamp((r - (R - .046)) / .0060, 0., 1.) * 2. - 1.;
    vec3 nRim = normalize(vec3(away * k * .92, sqrt(max(.06, 1. - k * k * .84))));
    vec3 nLine = normalize(vec3(away * line * .80, sqrt(max(.1, 1. - line * line * .64))));
    float isRim = smoothstep(px, -px, (R - .030) - r), isLine = smoothstep(px, -px, abs(r - (R - .043)) - .0030);
    vec3 colour;
    if (side < .5) {
      /* Enamel, or the picture, under a drop of glass, with the gold letters standing in it. */
      vec3 n = turn * normalize(vec3(q * .62 + vec2(noise(q * 9.), noise(q * 9. + 7.)) * .010, 1.));
      float seesLamp = dot(reflect(v, n), lamp());
      float window = smoothstep(.800, .816, seesLamp) * (.55 + .45 * smoothstep(.80, .99, seesLamp)) + .30 * smoothstep(.45, .95, seesLamp);
      float skin = pow(1. - max(0., dot(-v, n)), 3.);
      vec3 enamel = vec3(.0022, .0031, .0066) + vec3(.0040, .0066, .0128) * smoothstep(-.26, .26, q.y);
      if (pictured > 0.) {
        vec3 seen2 = pow(texture2D(portrait, q / (R - .046) * .5 + .5).rgb, vec3(2.2));
        /* Darker towards the rim, and below, where the name stands. */
        seen2 *= (1. - .62 * smoothstep(.150, .245, r)) * (1. - .90 * smoothstep(-.050, -.175, q.y));
        enamel = mix(enamel, seen2 * .92, pictured);
      }
      enamel += vec3(.115, .120, .135) * window * (.30 - .10 * pictured) + COOL * skin * .10;
      /* The rim's own shadow on it. */
      enamel *= 1. - .72 * smoothstep(.030, .0, (R - .047) - length(q - vec2(-.006, .008)));
      enamel *= 1. - .80 * smoothstep(.10, .85, letters(q - vec2(.0045, -.0060), side, 2.4)) * seen;
      vec3 raised = gold(turn * normalize(vec3(-slope * 1.5, 1.)), v, .22) * (.90 + .10 * grain(q.y * 900.)) * 1.12;
      colour = mix(enamel, raised, smoothstep(.36, .62, mark) * seen);
    } else {
      /* Solid gold, brushed in circles, with the letters cut into it and darkened with age. */
      float brushed = grain(r * 1500.) * .5 + grain(r * 430. + 5.) * .5;
      vec3 n = turn * normalize(vec3(away * (brushed - .5) * .11 + slope * .9, face));
      colour = gold(n, v, .42) * (.56 + .18 * brushed);
      float deep = smoothstep(.38, .62, mark) * seen;
      colour = mix(colour, colour * vec3(.085, .058, .036) + GOLD * .003, deep * .94);
    }
    colour = mix(colour, gold(turn * vec3(nLine.xy, nLine.z * face), v, .10) * .9, isLine);
    colour = mix(colour, gold(turn * vec3(nRim.xy, nRim.z * face), v, .10), isRim);
    /* While the letters rise, the light that goes before them. */
    return colour + PALE * .20 * exp(-pow((read - cut) * 26., 2.)) * had * step(cut, 1.1) * smoothstep(R, R * .8, r);
  }
  /* Where a line of sight meets the coin: 1 a face, 2 its edge. */
  float meets(vec3 o, vec3 d, out vec3 q, out float side) {
    float s = d.z < 0. ? 1. : -1.;
    float t = (s * H - o.z) / (abs(d.z) < 1e-4 ? -1e-4 : d.z);
    q = o + d * t;
    side = s > 0. ? 0. : 1.;
    if (length(q.xy) < R) return 1.;
    float a = dot(d.xy, d.xy), b = dot(o.xy, d.xy), c = dot(o.xy, o.xy) - R * R, h = b * b - a * c;
    if (h < 0. || a < 1e-6) return 0.;
    q = o + d * ((-b - sqrt(h)) / a);
    return abs(q.z) < H ? 2. : 0.;
  }
  /* A ring of round wire seen from the front: how near the middle of the wire, and which way it faces. */
  vec4 wire(vec2 p, vec2 c, vec2 size, float thick, float px) {
    vec2 q = (p - c) / size;
    float far = (length(q) - 1.) * min(size.x, size.y);
    float k = clamp(far / thick, -1., 1.);
    return vec4(normalize(vec3(normalize(q + 1e-5) * k, sqrt(max(.04, 1. - k * k)))), smoothstep(px, -px, abs(far) - thick));
  }
  void main() {
    vec2 p = (at - .5) * vec2(aspect, 1.);
    float px = 1.3 / 420.;
    /* The wall behind, and the pool of light on it. */
    float glow = exp(-pow((p.x + .10 - hand.x * .5) * .95, 2.)) * exp(-pow((p.y - .16 - hand.y * .1) * 1.7, 2.));
    vec3 c = vec3(.0014, .0021, .0040) + vec3(.0118, .0106, .0092) * glow;
    vec3 eye = normalize(vec3(p, -FAR));
    vec3 hung = vec3(PIN + vec2(sin(swing), -cos(swing)) * L, 0.);
    /* The coin's shadow on the wall: it stands off it, so it falls low, to the right, and soft. */
    vec2 dark = (p - hung.xy - vec2(.050, -.052)) / vec2(max(.20, abs(cos(yaw))), 1.);
    c *= 1. - .84 * smoothstep(R + .085, R - .085, length(dark));
    /* The collar: a band of black leather, with a seam of gold thread along each side. */
    float bend = .398 + p.x * p.x * .070, off = p.y - bend;
    const float HALF = .068;
    c *= 1. - .80 * smoothstep(.060, -.02, abs(off + .022) - HALF);
    if (abs(off) < HALF + px) {
      float s = off / HALF;
      float skin = noise(vec2(p.x * 60., off * 78.)) * .55 + noise(vec2(p.x * 150. + 3., off * 170.)) * .45;
      vec3 n = normalize(vec3((noise(vec2(p.x * 60. + .6, off * 78.)) - noise(vec2(p.x * 60. - .6, off * 78.))) * .30, s * abs(s) * .85 + (skin - .5) * .30, 1.));
      float lit = max(0., dot(n, lamp()));
      vec3 leather = vec3(.0105, .0080, .0066) * (.35 + lit) + vec3(.090, .072, .056) * pow(max(0., dot(reflect(eye, n), lamp())), 9.);
      leather *= .55 + .45 * smoothstep(1., .86, abs(s));
      /* The thread: short stitches, each with a rounded back, sunk a little in the hide. */
      float seam = abs(abs(off) - HALF * .70), step2 = p.x * 25.;
      float along = abs(fract(step2) - .5);
      float stitch = max(seam - .0062, (along - .34) * .040);
      leather *= 1. - .60 * smoothstep(.010, .0, stitch);
      float back2 = clamp((abs(off) - HALF * .70) / .0062, -1., 1.);
      vec3 thread = gold(normalize(vec3((fract(step2) - .5) * .9, back2 * .9 * sign(off), .75)), eye, .55) * .62;
      leather = mix(leather, thread, smoothstep(px, -px, stitch));
      c = mix(c, leather, smoothstep(px, -px, abs(off) - HALF));
    }
    /* The ring that goes round the collar: behind it above, in front of it below. */
    float lean = swing * .45;
    vec2 about = PIN + vec2(0., .042);
    vec2 inRing = p - PIN; inRing = vec2(inRing.x * cos(lean) + inRing.y * sin(lean), -inRing.x * sin(lean) + inRing.y * cos(lean)) + PIN;
    vec4 ring = wire(inRing, about, vec2(.047, .047), .0086, px);
    float before = smoothstep(.012, -.004, inRing.y - about.y - .012);
    c *= 1. - .55 * wire(inRing - vec2(.008, -.010), about, vec2(.047), .013, .012).w * before;
    c = mix(c, gold(ring.xyz, eye, .10), ring.w * before);
    /* The coin, and the eye it hangs by. */
    mat3 turn = round2(swing, yaw);
    vec3 o = (vec3(0., 0., FAR) - hung) * turn, d = eye * turn, q; float side;
    /* The eye is flat with the coin and turns with it. */
    float t = -o.z / (abs(d.z) < 1e-3 ? -1e-3 : d.z);
    vec2 onCoin = (o + d * t).xy;
    float thin = max(.16, abs(cos(yaw)));
    vec4 eyelet = wire(onCoin * vec2(1., 1.), vec2(0., R + .021), vec2(.025), .0082, px / thin);
    vec3 eyeGold = gold(turn * vec3(eyelet.xy, eyelet.z * (cos(yaw) < 0. ? -1. : 1.)), eye, .10);
    c = mix(c, eyeGold, eyelet.w * step(.05, abs(cos(yaw))));
    /* Seen from its edge it is only the wire. */
    vec2 stem = vec2(dot(p - hung.xy, vec2(cos(swing), sin(swing))), dot(p - hung.xy, vec2(-sin(swing), cos(swing))));
    float post = max(abs(stem.x) - .0072, abs(stem.y - R - .022) - .030);
    c = mix(c, gold(normalize(vec3(stem.x / .0082, .1, .8)), eye, .10), smoothstep(px, -px, post) * smoothstep(.22, .10, abs(cos(yaw))));
    /* Its outline, asked at four places inside each dot, so that it is smooth while it turns. */
    float whole = 0.;
    vec2 g = vec2(px * .5, px * .19); vec3 no; float ns;
    whole += step(.5, meets(o, normalize(vec3(p + g, -FAR)) * turn, no, ns));
    whole += step(.5, meets(o, normalize(vec3(p - g, -FAR)) * turn, no, ns));
    whole += step(.5, meets(o, normalize(vec3(p + vec2(-g.y, g.x), -FAR)) * turn, no, ns));
    whole += step(.5, meets(o, normalize(vec3(p + vec2(g.y, -g.x), -FAR)) * turn, no, ns));
    if (whole > 0.) {
      float hit = meets(o, d, q, side);
      vec3 body;
      if (hit > 1.5 || hit < .5) {
        vec3 n = turn * normalize(vec3(q.xy, 0.));
        body = gold(n, eye, .24) * (.72 + .28 * step(.32, fract(atan(q.y, q.x) * 38.)));
      } else body = coin(q.xy, side, eye, turn, px / thin);
      c = mix(c, body, whole * .25);
    }
    /* The front of the ring passes through the eye, over it. */
    float over = smoothstep(.004, -.010, inRing.y - PIN.y) * step(0., inRing.x - PIN.x + .5);
    c = mix(c, gold(ring.xyz, eye, .10), ring.w * over * smoothstep(-.002, .010, inRing.x - PIN.x));
    gl_FragColor = vec4(pow(c / (1. + c * .16), vec3(1. / 2.2)), 1.);
  }
`;

const HALF_TURN = Math.PI;
/** How far it hangs from straight down when the phone is tipped all the way, in radians. */
const LEANS = 0.34;
const PULL = 34;
const AIR = 2.1;
/** The turn's own spring: it comes to rest with one side to the eye. */
const TURN_PULL = 26;
const TURN_AIR = 5.2;
/** Seconds the light takes to pass while the letters rise. */
const CUT_S = 1.5;
const CUT_END = 1.15;
/** Springs are worked out in steps no longer than this, or they would fly apart. */
const STEP_S = 1 / 120;

/** Seconds the picture takes to come up through the glass. */
const APPEAR = 3.2;

export function createMedalScene(gl: Gl, width: number, height: number): MedalScene {
  const nothing = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  nothing.needsUpdate = true;
  const quad = makeQuad(gl, width, height, FRAGMENT, { marks: { value: nothing as THREE.Texture }, portrait: { value: nothing as THREE.Texture }, pictured: { value: 0 }, swing: { value: 0 }, yaw: { value: 0 }, cut: { value: -0.1 }, had: { value: 0 }, hand: { value: new THREE.Vector2() } });
  const u = quad.uniforms;
  let drop: (() => void) | null = null;
  let dropPortrait: (() => void) | null = null;
  let swingSpeed = 0;
  let turn = { at: 0, speed: 0, goal: 0, held: false };
  let push = 0;
  const now: { marks: Picture | null; portrait: Picture | null } = { marks: null, portrait: null };

  const move = (dt: number) => {
    const lean = Math.max(-1, Math.min(1, hand.x)) * LEANS;
    swingSpeed += (-(u.swing.value - lean) * PULL - swingSpeed * AIR + push) * dt;
    u.swing.value += swingSpeed * dt;
    push *= Math.exp(-dt * 12);
    if (!turn.held) {
      turn.speed += (-(turn.at - turn.goal) * TURN_PULL - turn.speed * TURN_AIR) * dt;
      turn.at += turn.speed * dt;
    }
  };

  return {
    engrave(picture) {
      // Told the same again, the letters do not rise a second time.
      if (picture === now.marks) return;
      now.marks = picture;
      drop?.();
      const marks = bringPicture(gl, quad.renderer, picture);
      drop = marks.drop;
      u.marks.value = marks.map;
      u.had.value = 1;
      u.cut.value = -0.1;
    },
    portray(picture) {
      if (picture === now.portrait) return;
      now.portrait = picture;
      dropPortrait?.();
      dropPortrait = null;
      u.pictured.value = 0;
      u.portrait.value = nothing;
      if (!picture) return;
      const portrait = bringPicture(gl, quad.renderer, picture);
      dropPortrait = portrait.drop;
      u.portrait.value = portrait.map;
    },
    at: () => turn.at,
    hold(halves) {
      turn = { ...turn, at: halves, speed: 0, held: true };
    },
    release(speed) {
      // Thrown hard it goes on for another half turn; let go of gently, it falls to the nearest side.
      turn = { at: turn.at, speed, goal: Math.round(turn.at + Math.max(-1, Math.min(1, speed * 0.22))), held: false };
      push = speed * 0.9;
      return Math.abs(turn.goal % 2) === 0 ? 'name' : 'phone';
    },
    show(side) {
      const wanted = side === 'name' ? 0 : 1;
      const near = Math.round(turn.goal);
      if (Math.abs(near % 2) === wanted) return;
      turn = { ...turn, goal: near + 1, held: false };
      push = 1.6;
    },
    frame(dt) {
      const steps = Math.max(1, Math.ceil(dt / STEP_S));
      Array.from({ length: steps }).forEach(() => move(dt / steps));
      u.yaw.value = turn.at * HALF_TURN;
      u.cut.value = Math.min(CUT_END, u.cut.value + (dt * (CUT_END + 0.1)) / CUT_S);
      if (dropPortrait) u.pictured.value = damp(u.pictured.value, 1, APPEAR, dt);
      u.hand.value.x = damp(u.hand.value.x, hand.x, 14, dt);
      u.hand.value.y = damp(u.hand.value.y, hand.y, 14, dt);
      quad.draw();
    },
    resize: quad.resize,
    dispose() { drop?.(); dropPortrait?.(); nothing.dispose(); quad.dispose(); },
  };
}
