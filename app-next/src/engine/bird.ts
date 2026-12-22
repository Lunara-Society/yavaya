import * as THREE from 'three';

/**
 * A guardabarranco, the bird that carries a hug from one window to another, for the pictures a shader paints
 * (windowScene.ts, housesScene.ts). `q` is counted in birds: its body is about one long, and its feet stand at 0. It looks
 * towards positive x. `e` is how soft an edge is, in birds; `sun` and `air` are the light of the picture it is in.
 */
export const BIRD = /* glsl */ `
  const vec3 RUST = vec3(.56, .27, .10), MOSS = vec3(.090, .260, .150), TEAL = vec3(.090, .420, .430), DEEP = vec3(.045, .240, .280), BROW = vec3(.170, .740, .700), SOOT = vec3(.012, .013, .016);

  /* The head, the same standing and flying: green crown, black mask, and the turquoise brow it is known by. \`d\` starts in its middle. */
  void headOf(vec2 d, float e, vec3 sun, vec3 air, inout vec4 o) {
    float head = length(d * vec2(.96, 1.04)) - .350;
    vec3 face = mix(vec3(.500, .235, .095), vec3(.075, .250, .150), smoothstep(-.05, .12, d.y));
    float mask = length((d - vec2(.10, .03)) * vec2(.72, 1.9)) - .20;
    face = mix(face, SOOT, smoothstep(e, -e, mask));
    float brow = length((d - vec2(.02, .155)) * vec2(.70, 3.4)) - .20;
    face = mix(face, BROW, smoothstep(e, -e, brow));
    float curve = clamp(1. - length(d) / .36, 0., 1.);
    vec3 c = face * (air * 1.7 + sun * (.35 + .5 * smoothstep(-.2, .35, d.y))) + sun * smoothstep(.22, 0., curve) * smoothstep(-.1, .3, d.y) * .5;
    vec2 beak = d - vec2(.27, .0);
    float hook = max(abs(beak.y + beak.x * beak.x * .55) - .105 * (1. - beak.x / .46), max(-beak.x, beak.x - .46));
    o = mix(o, vec4(vec3(.030, .030, .034) * (air * 3. + sun) + sun * smoothstep(.0, .05, beak.y + beak.x * beak.x * .55) * .10, 1.), smoothstep(e, -e, hook));
    o = mix(o, vec4(c, 1.), smoothstep(e, -e, head));
    float eye = length(d - vec2(.115, .045));
    o.rgb = mix(o.rgb, vec3(.010), smoothstep(e, -e, eye - .062));
    o.rgb += (sun * .9 + .10) * smoothstep(e * 1.5, 0., length(d - vec2(.135, .070)) - .010) * o.a;
  }

  vec4 perched(vec2 q, float e, vec3 sun, vec3 air) {
    vec4 o = vec4(0.);
    /* The tail hangs in front of what it stands on: two bare shafts, each with its racket. */
    vec2 t = q - vec2(-.62, .16);
    float lean = t.y * -.30;
    float shaft = min(abs(t.x + lean * .9 + .02), abs(t.x + lean * .62 - .05)) - .030;
    shaft = max(shaft, max(t.y, -t.y - 2.02));
    float one = length((t - vec2(-.56, -2.02)) * vec2(1.15, .82)) - .185;
    float two = length((t - vec2(-.29, -2.10)) * vec2(1.15, .82)) - .185;
    float blades = max(max(abs(t.x + lean * .72) - .115, t.y), -t.y - 1.05);
    float tail = min(min(shaft, blades), min(one, two));
    float tip = smoothstep(-1.92, -2.10, t.y);
    vec3 blue = mix(vec3(.050, .300, .330), vec3(.110, .520, .500), smoothstep(-.1, .1, t.x + lean * .7));
    vec3 c = mix(blue, vec3(.020, .030, .045), tip * .8) * (air * 1.5 + sun * .55);
    o = mix(o, vec4(c, 1.), smoothstep(e, -e, tail));
    /* Body: rust below, green above, and the wing's blue. */
    vec2 b = q - vec2(-.10, .62);
    float s = sin(.62), k = cos(.62);
    vec2 m = vec2(b.x * k + b.y * s, -b.x * s + b.y * k);
    float body = length(m * vec2(.86, 1.34) + vec2(0., .10 * m.x)) - .60;
    float back = smoothstep(-.02, .22, m.y + .10 * m.x);
    float round_ = clamp(1. - length(m * vec2(.86, 1.34)) / .62, 0., 1.);
    vec3 coat = mix(RUST * mix(.90, 1.16, smoothstep(-.3, .4, m.x)), MOSS, back);
    float wing = length((m - vec2(-.20, .10)) * vec2(.92, 1.9)) - .40;
    float feather = .5 + .5 * sin((m.x * .6 + m.y) * 46.);
    coat = mix(coat, mix(DEEP, TEAL, feather), smoothstep(e, -e, wing));
    float rimLight = smoothstep(.16, 0., round_) * smoothstep(-.4, .5, m.y);
    c = coat * (air * 1.6 + sun * (.30 + .55 * smoothstep(-.35, .5, m.y))) + sun * rimLight * .55;
    o = mix(o, vec4(c, 1.), smoothstep(e, -e, body));
    headOf(q - vec2(.40, 1.30), e, sun, air, o);
    float feet = max(abs(abs(q.x - .02) - .10) - .035, max(q.y - .16, -q.y - .01));
    return mix(o, vec4(vec3(.05, .04, .04) * (air * 2. + sun), 1.), smoothstep(e, -e, feet) * (1. - o.a));
  }

  /* One wing, from the shoulder. \`beat\` goes from 1, up, to -1, down; in between it points at whoever looks, and is short. */
  void wingOf(vec2 q, vec2 shoulder, float beat, float dim, float e, vec3 sun, vec3 air, inout vec4 o) {
    float far = .42 + 1.22 * abs(beat);
    float turn = beat > 0. ? 1.92 + (1. - beat) * .30 : -1.98 - (1. + beat) * .30;
    vec2 d = q - shoulder;
    float s = sin(turn), k = cos(turn);
    vec2 m = vec2(d.x * k + d.y * s, (-d.x * s + d.y * k) * (beat > 0. ? -1. : 1.));
    m.x /= far;
    if (m.x < -.05 || m.x > 1.1) return;
    float u = clamp(m.x, 0., 1.);
    /* Straight in front; behind, the long feathers open like fingers towards the tip. */
    float front = .10 * sin(u * 3.1416) + .05 * (1. - u);
    float fingers = .055 * smoothstep(.25, 1., u) * abs(sin(u * 27.));
    float rear = -(.50 * pow(max(1. - u * u, 0.), .62) + .03) + fingers;
    float shape = max(max(m.y - front, rear - m.y), max(-m.x, m.x - 1.) * far);
    float across = clamp((front - m.y) / (front - rear), 0., 1.);
    float vane = .5 + .5 * sin(across * 13. + u * 20.);
    vec3 c = mix(mix(MOSS * 1.15, TEAL * 1.12, smoothstep(.05, .45, across + u * .35)), DEEP, vane * .45 * smoothstep(.2, .6, across));
    c = mix(c, SOOT * 2.4, smoothstep(.72, 1., across * .72 + u * .42));
    float under = beat > 0. ? .62 : 1.;
    c = c * (air * 1.7 + sun * (.62 * under + .25)) * dim + sun * smoothstep(.05, .0, front - m.y) * .28 * dim;
    o = mix(o, vec4(c, 1.), smoothstep(e, -e, shape));
  }

  /* On its way: stretched out, the tail streaming behind it with its two rackets. \`q\` starts in the middle of its body. */
  vec4 flying(vec2 q, float e, float flap, vec3 sun, vec3 air) {
    vec4 o = vec4(0.);
    float beat = sin(flap), late = sin(flap - .42);
    q.y += beat * .10;
    wingOf(q, vec2(.20, .16), late, .62, e, sun, air, o);
    vec2 t = q - vec2(-.55, -.02);
    float wave = .10 * sin(t.x * 2.1 + flap * .5) * smoothstep(0., -2., t.x);
    float shafts = min(abs(t.y + t.x * -.05 + wave), abs(t.y + t.x * .055 + wave)) - .028;
    shafts = max(shafts, max(t.x, -t.x - 2.05));
    float one = length((t - vec2(-2.10, -.105 - .10 * sin(-4.41 + flap * .5))) * vec2(.80, 1.15)) - .175;
    float two = length((t - vec2(-2.02, .110 - .10 * sin(-4.24 + flap * .5))) * vec2(.80, 1.15)) - .175;
    float blades = max(max(abs(t.y + wave) - .125 - .04 * t.x, t.x), -t.x - 1.10);
    float tail = min(min(shafts, blades), min(one, two));
    float tip = smoothstep(-1.95, -2.12, t.x);
    vec3 c = mix(mix(vec3(.050, .300, .330), vec3(.110, .520, .500), smoothstep(-.06, .08, t.y)), vec3(.020, .030, .045), tip * .8) * (air * 1.5 + sun * .60);
    o = mix(o, vec4(c, 1.), smoothstep(e, -e, tail));
    float body = length(q * vec2(.74, 1.58) + vec2(0., .10 * q.x)) - .60;
    float round_ = clamp(1. - length(q * vec2(.74, 1.58)) / .62, 0., 1.);
    vec3 coat = mix(RUST, MOSS, smoothstep(-.02, .16, q.y));
    c = coat * (air * 1.6 + sun * (.30 + .60 * smoothstep(-.25, .30, q.y))) + sun * smoothstep(.16, 0., round_) * smoothstep(-.2, .3, q.y) * .45;
    o = mix(o, vec4(c, 1.), smoothstep(e, -e, body));
    headOf(q - vec2(.80, .16), e, sun, air, o);
    wingOf(q, vec2(.12, .10), beat, 1., e, sun, air, o);
    return o;
  }
`;

/** Puts it where `makeFlight` says, over `c`. `mask` is how much of it can be seen here while it is still outside. */
export const GUEST = /* glsl */ `
  uniform vec4 guest; uniform vec3 wings;
  void guestOver(vec2 p, float soft, float mask, vec3 sun, vec3 air, inout vec3 c) {
    if (wings.z < .5) return;
    vec2 q = (p - guest.xy) / guest.z;
    if (abs(q.x) > 3.4 || q.y < -2.6 || q.y > 3.) return;
    /* Turning around it is seen from the front for a moment, and is narrow. */
    q.x /= (guest.w < 0. ? -1. : 1.) * max(abs(guest.w), .34);
    float e = soft / guest.z * 1.2;
    vec4 o = vec4(0.);
    if (wings.y < 1.) { o = flying(q - vec2(0., .62), e, wings.x, sun, air); c = mix(c, o.rgb, o.a * mask * (1. - wings.y)); }
    if (wings.y > 0.) { o = perched(q, e, sun, air); c = mix(c, o.rgb, o.a * wings.y); }
  }
`;

/**
 * Its way from where it is first seen to the sill where it lands: a curve that comes in from one side and falls a little
 * before the end, the wings slower as it arrives. Then it folds them, and turns to look at whoever is there.
 */
export type Place = { x: number; y: number; size: number };
export type Flight = {
  /** Sends it off; with `at once` it is simply there. */
  go: (from: Place, to: Place, atOnce?: boolean) => void;
  gone: () => void;
  move: (dt: number) => void;
  /** How far it has landed, 0 to 1: its shadow comes with its feet. */
  landed: () => number;
};
/** What a picture with this bird needs among its uniforms, and how to move it. */
export const guestUniforms = () => ({ guest: { value: new THREE.Vector4(0, 0, 1, 1) }, wings: { value: new THREE.Vector3() } });

const LASTS = 3.3;
const LANDS = 0.22;
/** It stands for a moment before it turns, and turns quickly, as birds do. */
const LOOKS = 0.55;
const TURNS = 0.2;
/** Wing beats, in turns of the circle: quick on the way, and slow ones to stop. */
const QUICK = 21;
const SLOW = 11;
const BOW = 0.16;
const DIP = 0.05;
/** How much it slows down before it lands: 1 would be not at all. */
const ARRIVES = 1.6;

export function makeFlight({ guest, wings }: ReturnType<typeof guestUniforms>): Flight {
  let from: Place = { x: 0, y: 0, size: 1 };
  let to: Place = from;
  let way = 0;
  let stood = 0;
  let here = false;
  let beat = 0;
  const part = (after: number, lasts: number) => Math.min(1, Math.max(0, (stood - after) / lasts));
  const write = () => {
    // It flies at its own pace through the distance there is, and is seen as large as that distance lets it be.
    const distance = 1 + (to.size / from.size - 1) * (1 - way) ** ARRIVES;
    const size = to.size / distance;
    const near = (size - from.size) / (to.size - from.size);
    const heading = Math.sign(to.x - from.x) || 1;
    const curve = (Math.sin(Math.PI * way) * BOW - Math.sin(Math.PI * way * way) * DIP) * Math.abs(to.x - from.x) * Math.min(1, size / to.size);
    guest.value.set(from.x + (to.x - from.x) * near, from.y + (to.y - from.y) * near + curve, size, heading * (1 - 2 * part(LANDS + LOOKS, TURNS)));
    wings.value.set(beat, part(0, LANDS), here ? 1 : 0);
  };
  return {
    go(start, end, atOnce = false) {
      from = start;
      to = end;
      way = atOnce ? 1 : 0;
      stood = atOnce ? LANDS + LOOKS + TURNS : 0;
      here = true;
      write();
    },
    gone() { here = false; write(); },
    move(dt) {
      if (!here) return;
      if (way >= 1) stood += dt;
      way = Math.min(1, way + dt / LASTS);
      beat += (QUICK + (SLOW - QUICK) * way * way) * dt;
      write();
    },
    landed: () => (here ? part(0, LANDS) : 0),
  };
}
