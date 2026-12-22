import { damp, hand, type Gl, type Scene3D } from './kit.ts';
import { makeQuad } from './quad.ts';

/**
 * One candle in a niche cut into old stone. Its flame is the only light: how far it reaches, the
 * wax it shows through, the wall behind and the table under it all come from the same place. It
 * leans away from a finger that passes near, as a flame does, and the wax is as low as the hours
 * that went by.
 */
export type CandleScene = Scene3D & {
  setLit: (lit: boolean) => void;
  /** What is left of the wax, 1 to 0. */
  setLeft: (left: number) => void;
  /** A finger holding on the wick: how close it is to catching, 0 to 1. */
  setWarm: (warm: number) => void;
  /** A finger near the flame, 0 to 1 across and down, or null when it leaves. */
  setAir: (at: { x: number; y: number } | null) => void;
  /** Where the wick is now, 0 to 1 across and down. */
  wick: () => { x: number; y: number };
};

const TABLE = 0.2;
const TALLEST = 0.4;
const SHORTEST = 0.045;
/** Where the camera stands makes the wick a little above the wax. */
const WICK = 0.026;

const FRAGMENT = /* glsl */ `
  uniform float time, lit, left, warm; uniform vec2 lean;
  const float TABLE = ${TABLE.toFixed(3)};
  const float R = .078;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
  float rough(vec2 p) { return noise(p) * .5 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.7 + 3.) * .14 + noise(p * 10.3) * .08; }
  /* The niche: a round arch. Below zero inside. */
  float arch(vec2 p) { vec2 q = vec2(abs(p.x), p.y - .60); return q.y > 0. ? length(q) - .30 : max(q.x - .30, -(p.y - TABLE)); }
  void main() {
    vec2 p = vec2((at.x - .5) * aspect, at.y);
    float top = TABLE + mix(${SHORTEST.toFixed(3)}, ${TALLEST.toFixed(3)}, left);
    /* The air in a closed room: slow, and never twice the same. */
    float breath = noise(vec2(time * .9, 3.)) * .6 + noise(vec2(time * 2.3, 9.)) * .4;
    float power = lit * (.90 + .13 * breath) + (1. - lit) * warm * .10;
    vec2 flame = vec2(lean.x * .030, top + .072);
    vec3 fire = vec3(1.0, .60, .26);
    float away = length((p - flame) * vec2(1., .92));
    float reach = power / (1. + pow(away / .17, 2.) * 1.35);

    /* Stone. The relief is read as slope, so the light grazes it. */
    float d = arch(p);
    /* Limewash over stone: laid on with a wide brush, in long uneven strokes. */
    vec2 grain = p * vec2(7., 9.) + vec2(noise(p * 5.) * 1.6, noise(p * 4. + 5.) * 1.2);
    float h = rough(grain) * .7 + noise(p * vec2(46., 21.) + rough(grain) * 5.) * .3;
    float hx = rough(grain + vec2(.10, 0.)) * .7 + noise((p + vec2(.012, 0.)) * vec2(46., 21.) + rough(grain) * 5.) * .3;
    float hy = rough(grain + vec2(0., .10)) * .7 + noise((p + vec2(0., .012)) * vec2(46., 21.) + rough(grain) * 5.) * .3;
    vec2 slope = vec2(h - hx, h - hy) * 1.35;
    vec2 to = normalize(flame - p + 1e-4);
    float graze = clamp(.62 + dot(slope, to) * 1.15, 0., 1.5);
    vec3 stone = mix(vec3(.17, .145, .125), vec3(.25, .215, .18), h);
    /* While nothing burns, a little of the night comes in from the upper left. */
    vec3 night = vec3(.030, .037, .052) * (.55 + .45 * smoothstep(-.4, .5, -p.x + p.y * .6)) * (1. + 1.7 * (1. - lit));
    vec3 inside = stone * (night * 1.1 + fire * reach * graze * 1.30);
    /* The wall outside the niche stands nearer, so the flame hardly reaches it; its cut edge does catch it. */
    vec3 outside = stone * (night * 1.55 + fire * reach * graze * .17);
    float blocks = min(abs(fract(p.y * 5.2 + .1) - .5), abs(fract(p.x * 3.1 + step(.5, fract(p.y * 2.6 + .05)) * .5) - .5));
    outside *= .72 + .28 * smoothstep(.0, .035, blocks);
    vec3 c = mix(inside * smoothstep(.0, -.10, d) * .55 + inside * .45, outside, smoothstep(-.004, .004, d));
    float rim = smoothstep(.026, .0, abs(d - .010));
    c += stone * fire * rim * reach * 1.15 * step(TABLE, p.y) * smoothstep(-.3, .3, dot(normalize(vec2(p.x, p.y - .6) + 1e-4), -to) + .8);

    /* The candle's shadow on the wall behind, soft and wide. */
    float behind = smoothstep(R * 1.9, R * .5, abs(p.x)) * smoothstep(top + .02, top - .10, p.y) * step(TABLE, p.y);
    c *= 1. - behind * .55 * lit;

    /* The table: old polished wood, seen from just above. */
    if (p.y < TABLE) {
      float depth = (TABLE - p.y) / TABLE;
      vec2 w = vec2(p.x / (.55 + depth * .9), depth * 1.3);
      float vein = rough(vec2(w.x * 3. + rough(w * 2.) * .8, w.y * 34.));
      vec3 wood = mix(vec3(.105, .058, .034), vec3(.20, .115, .062), vein);
      float under = power / (1. + pow(length(vec2(p.x, (TABLE - p.y) * 2.1 + (top - TABLE) * .55)) / .20, 2.) * 1.2);
      c = wood * (night * 1.5 + fire * under * 1.25);
      /* What the polish gives back of the flame and the wax. */
      float mirror = exp(-pow(p.x / (.030 + depth * .055), 2.)) * smoothstep(.0, .25, depth) * smoothstep(1.15, .30, depth);
      c += fire * mirror * power * .20 * (.75 + .5 * vein);
      float foot = length(vec2(p.x / (R * 1.42), (TABLE - .004 - p.y) / .040));
      c *= mix(.16, 1., smoothstep(.62, 1.35, foot));
    }

    /* The wax: a cylinder with runs down its side, lit from inside at the top. */
    float runs = noise(vec2(p.x * 62., 4.)) * smoothstep(.0, .14, top - p.y + noise(vec2(p.x * 40., 1.)) * .09 - .05);
    float r = R * (1. + .055 * (noise(vec2(p.x * 38., p.y * 5.)) - .5));
    float ellipse = .017;
    vec2 e = vec2(p.x / r, (p.y - top) / ellipse);
    vec2 b = vec2(p.x / r, (p.y - TABLE) / ellipse);
    bool body = abs(p.x) < r && p.y < top && (p.y > TABLE || dot(b, b) < 1.);
    bool pool = dot(e, e) < 1.;
    if (body || pool) {
      float nx = clamp(p.x / r, -1., 1.);
      float nz = sqrt(1. - nx * nx);
      vec3 wax = vec3(.88, .80, .66);
      float deep = top - p.y;
      float through = exp(-deep * 9.) * (.55 + .45 * nz);
      vec3 lightIn = fire * vec3(1., .82, .55) * through * power * 1.35;
      float shade = .26 + .74 * nz;
      vec3 body3 = wax * (night * 3.4 * (.5 + .5 * smoothstep(1., -1., nx)) + lightIn + fire * power * .11 * shade * exp(-deep * 1.8));
      /* What the table and the walls send back. */
      body3 += wax * fire * power * .040 * shade;
      body3 += wax * fire * runs * power * .13 * exp(-deep * 5.) * nz;
      body3 += vec3(.9, .8, .62) * pow(max(0., 1. - abs(nx + .46) * 4.2), 3.) * (.05 + power * .10);
      c = body3 * (.60 + .40 * smoothstep(0., .05, p.y - TABLE + .012));
      if (pool) {
        float ring = dot(e, e);
        vec3 melted = wax * (night * 3. + fire * power * mix(1.18, .74, ring));
        melted += vec3(1., .86, .58) * exp(-pow((e.x + .22) * 2.6, 2.) - pow((e.y - .15) * 2.2, 2.)) * power * .30;
        c = mix(melted, wax * (night * 3.4 + fire * power * .95), smoothstep(.72, .96, ring));
      }
    }

    /* The wick, with its ember. */
    float up = (p.y - top - .001) / ${WICK.toFixed(3)};
    float bend = .0035 * up * up + lean.x * .004 * up;
    float thread = smoothstep(.0030, .0016, abs(p.x - bend)) * step(0., up) * step(up, 1.);
    vec3 burnt = mix(vec3(.05, .038, .030), vec3(1., .36, .10) * 1.1, smoothstep(.55, 1., up) * max(lit, warm * warm));
    c = mix(c, burnt, thread);

    /* The flame. Height, belly and lean all from the same air. */
    float tall = (.142 + .016 * (breath - .5)) * mix(.35 * warm * step(.55, warm), 1., lit);
    float y = (p.y - top - .012) / max(tall, .001);
    if (tall > .002 && y > -.12 && y < 1.15) {
      float sway = (lean.x * .050 + (noise(vec2(time * 1.7, y * 1.6)) - .5) * .009) * y * y + .0025 * smoothstep(-.1, .2, y);
      float x = p.x - sway;
      float yy = clamp(y, 0., 1.);
      float belly = .0205 * pow(yy + .02, .55) * pow(1. - yy, .82) * 2.05;
      float edge = abs(x) / max(belly, .0006);
      float shape = smoothstep(1.12, .55, edge) * smoothstep(-.03, .05, y) * smoothstep(1.02, .90, y);
      float core = smoothstep(.92, .05, edge) * smoothstep(.02, .26, y) * smoothstep(.98, .42, y);
      vec3 outer = mix(vec3(1., .47, .11), vec3(1., .66, .25), yy);
      vec3 heart = vec3(1., .93, .72);
      vec3 col = mix(outer, heart, core);
      /* Around the wick it burns blue, and there it can be seen through. */
      float blue = smoothstep(.24, .0, y) * smoothstep(1.1, .4, edge);
      col = mix(col, vec3(.16, .26, .62), blue * .72);
      float solid = shape * mix(.62, 1., smoothstep(.02, .34, y));
      c = mix(c, col * mix(1., 1.12, core), solid * max(lit, warm));
    }
    /* The air close to it, warmed: barely there. */
    c += fire * exp(-pow(away / .085, 2.)) * power * .11;
    float corner = length((at - vec2(.5, .52)) * vec2(.95, .80));
    c *= 1. - .55 * smoothstep(.34, .78, corner);
    c += (hash(gl_FragCoord.xy + time) - .5) * .006;
    gl_FragColor = vec4(pow(max(c, 0.), vec3(.80)), 1.);
  }
`;

const NEAR = 0.24;

const UPRIGHT = 1.15;
export function createCandleScene(gl: Gl, width: number, height: number): CandleScene {
  const quad = makeQuad(gl, width, height, FRAGMENT, { time: { value: 0 }, lit: { value: 0 }, left: { value: 1 }, warm: { value: 0 }, lean: { value: [0, 0] as [number, number] } });
  const goal = { lit: 0, left: 1, warm: 0 };
  let air: { x: number; y: number } | null = null;
  let aspect = width / height;
  let speed = 0;
  const top = () => TABLE + SHORTEST + (TALLEST - SHORTEST) * quad.uniforms.left.value;

  return {
    setLit(lit) { goal.lit = lit ? 1 : 0; },
    setLeft(left) { goal.left = Math.max(0, Math.min(1, left)); },
    setWarm(warm) { goal.warm = warm; },
    setAir(at) { air = at; },
    wick: () => ({ x: 0.5, y: 1 - (top() + WICK) }),
    frame(dt) {
      const u = quad.uniforms;
      u.time.value += dt;
      u.lit.value = damp(u.lit.value, goal.lit, goal.lit ? 5 : 3, dt);
      u.left.value = damp(u.left.value, goal.left, 2.4, dt);
      u.warm.value = damp(u.warm.value, goal.warm, 14, dt);
      // A flame gives way and comes back past its place, once or twice: a soft spring.
      const across = air ? (air.x - 0.5) * aspect : 0;
      const close = air ? Math.max(0, 1 - Math.hypot(across, 1 - air.y - top() - 0.07) / NEAR) : 0;
      // Fire points up: tip the phone and it leans the other way.
      const wanted = -Math.sign(across || 1) * close * 1.5 - hand.x * UPRIGHT;
      const step = Math.min(dt, 0.034);
      speed += ((wanted - u.lean.value[0]) * 70 - speed * 6.5) * step;
      u.lean.value[0] += speed * step;
      quad.draw();
    },
    resize(w, h) { aspect = w / h; quad.resize(w, h); },
    dispose: quad.dispose,
  };
}
