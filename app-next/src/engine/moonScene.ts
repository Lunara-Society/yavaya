import * as THREE from 'three';
import { damp, hand, type Gl, type Scene3D } from './kit.ts';
import { bringPicture, type Picture } from './picture.ts';
import { makeQuad } from './quad.ts';

/**
 * The moon as it will be on a given night, over a lake with two volcanoes. Its face and its mountains are the
 * real ones (tools/moon/bake.py), lit by a sun that stands where it stands that night: going through the days,
 * the shadow crosses it and every crater rises out of the dark by itself. The water is as bright as the night is.
 */
export type MoonNight = {
  /** 0 is new, 0.5 is full. */
  part: number;
  /** How much of it is lit, 0 to 1. */
  lit: number;
  /** How far its north leans from straight up, in degrees. */
  lean: number;
};
export type MoonScene = Scene3D & {
  setFace: (picture: Picture) => void;
  /** Goes to a night, passing through the ones between. */
  setNight: (night: MoonNight) => void;
};

/** The picture holds three discs side by side; the disc stops this far from the picture's edge. */
const SIDE = 768;
const EDGE = 3;
/** The steepest ground the picture can hold, as in the tool that made it. */
const LEAN = 0.9;

const FRAGMENT = /* glsl */ `
  uniform float time, lit, lean, shown; uniform sampler2D face; uniform vec3 sun; uniform vec2 hand;
  const float HORIZON = .235;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y); }
  float rough(vec2 p) { return noise(p) * .54 + noise(p * 2.1 + 5.) * .28 + noise(p * 4.7 + 11.) * .18; }
  float radius() { return min(.262, aspect * .315); }
  /* Tipping the phone, what is near moves more than what is far: the island, then the moon, and the clouds hardly. */
  vec2 middle() { return vec2(-hand.x * .010, .620 - hand.y * .006); }

  /* What comes from the moon at this place of its disc: rgb, and how much of the view it covers. */
  vec4 moon(vec2 p) {
    float R = radius();
    vec2 q = (p - middle()) / R;
    float r = length(q);
    if (r > 1.) return vec4(0.);
    float s = sin(lean), k = cos(lean);
    vec2 f = vec2(q.x * k + q.y * s, -q.x * s + q.y * k);
    float z = sqrt(max(1. - r * r, .0004));
    vec2 uv = f * ${((SIDE - EDGE * 2) / SIDE / 2).toFixed(5)} + .5;
    float ground = texture2D(face, vec2(uv.x / 3., uv.y)).r;
    float east = (texture2D(face, vec2((uv.x + 1.) / 3., uv.y)).r - .5) * ${(LEAN * 2).toFixed(2)};
    float north = (texture2D(face, vec2((uv.x + 2.) / 3., uv.y)).r - .5) * ${(LEAN * 2).toFixed(2)};
    vec3 N = vec3(f, z);
    float up = sqrt(max(1. - f.y * f.y, .02));
    vec3 n = normalize(N + (vec3(z, 0., -f.x) / up * east + vec3(-f.y * f.x / up, up, -f.y * z / up) * north) * smoothstep(.02, .30, z));
    float facing = dot(N, sun);
    float into = max(dot(n, sun), 0.) * smoothstep(-.10, .12, facing);
    /* Dust does not shine like a ball: at full moon the edge is as bright as the middle. */
    float light = mix(into, 2. * into / (into + z + .02), .72);
    vec3 dust = mix(vec3(1., .952, .862), vec3(.93, .95, 1.), .18) * pow(ground, 1.55) * 1.18;
    vec3 c = dust * light;
    /* The earth lights its night a little, most when the moon is thin. */
    c += dust * vec3(.52, .64, .86) * .060 * (1. - lit) * (1. - smoothstep(-.05, .2, facing));
    return vec4(c * shown, smoothstep(1., 1. - .0035 / R, r));
  }

  /* Two volcanoes on one island: a sharp one and an old, wide one. */
  float land(float x) {
    x += hand.x * .022;
    float a = abs(x + .150), b = abs(x - .185);
    float sharp = .158 * exp(-pow(a / .098, 1.08)); sharp = min(sharp, .139 - .006 * exp(-pow((x + .150) / .010, 2.)));
    float old = .098 * exp(-pow(b / .112, 1.5)); old = min(old, .090 + (noise(vec2(x * 60., 3.)) - .5) * .004);
    float shore = .010 + noise(vec2(x * 9., 1.)) * .007 + noise(vec2(x * 41., 7.)) * .003;
    float rock = (noise(vec2(x * 52., 0.)) - .5) * .006 * smoothstep(.02, .07, max(sharp, old));
    return max(max(sharp, old) + rock, shore);
  }
  vec3 sky(vec2 p) {
    vec2 to = p - middle();
    float near = length(vec2(to.x, to.y)) / radius();
    vec3 c = mix(vec3(.0030, .0052, .0115), vec3(.0125, .0210, .0390), lit) * (1.35 - .62 * p.y);
    /* Around a bright moon the air itself is lit, and so is the thin cloud that passes. */
    c += vec3(.052, .064, .086) * lit * exp(-max(near - 1., 0.) * 1.15) * .85;
    float veil = smoothstep(.47, .82, rough(vec2(p.x * 2.3 + time * .012, p.y * 6.2 - time * .003))) * smoothstep(.30, .50, p.y);
    c += vec3(.105, .112, .128) * veil * (.05 + lit * (.30 + 1.1 * exp(-max(near - 1., 0.) * 1.7)));
    return c;
  }
  vec3 world(vec2 p, float blur) {
    vec3 c = sky(p);
    /* On the water the moon is not a second disc but a road of light, laid below. */
    if (blur == 0.) { vec4 m = moon(p); c = mix(c, m.rgb + c * .4, m.a); }
    float top = HORIZON + land(p.x);
    float in_ = smoothstep(.0022 + blur, -blur, p.y - top);
    vec3 rock = mix(vec3(.0030, .0042, .0074), vec3(.0120, .0165, .0265), lit) * (.72 + .5 * noise(p * vec2(70., 46.)));
    rock += vec3(.040, .047, .060) * lit * smoothstep(.016, .0, top - p.y) * smoothstep(.0, .05, p.y - HORIZON) * (1. - blur * 9.);
    /* Mist where the island meets the water. */
    rock = mix(rock, mix(vec3(.010, .014, .024), vec3(.040, .050, .070), lit), smoothstep(.045, .0, p.y - HORIZON) * .55);
    return mix(c, rock, in_);
  }
  /* Up and down it goes into the page it stands on (#04060A), with no edge. */
  void show(vec3 c) {
    float page = max(smoothstep(.90, 1., at.y), smoothstep(.075, .0, at.y));
    gl_FragColor = vec4(mix(pow(max(c, 0.), vec3(.62)), vec3(.0157, .0235, .0392), page), 1.);
  }
  void main() {
    vec2 p = vec2((at.x - .5) * aspect, at.y);
    if (p.y > HORIZON) { show(world(p, 0.)); return; }
    float down = HORIZON - p.y;
    float far = 1. / (.030 + down);
    vec2 w = vec2(p.x * far, far);
    float near = smoothstep(16., 4., far);
    vec2 slope = vec2(.9, .5) * cos(dot(w, vec2(1.7, .9)) + time * .50) * .016;
    slope += vec2(-.6, .8) * cos(dot(w, vec2(-1.3, 2.1)) + time * .66) * .014;
    slope += vec2(.4, 1.) * cos(dot(w, vec2(.6, 3.9)) - time * .92) * .013;
    slope += vec2(.8, -.4) * cos(dot(w, vec2(5.1, -2.3)) + time * 1.18) * .008;
    slope += vec2(-.3, 1.) * cos(dot(w, vec2(-3.1, 8.9)) - time * 1.56) * .010 * near;
    slope += vec2(.5, 1.) * cos(dot(w, vec2(7.7, 14.3)) + time * 1.9) * .009 * near;
    /* The island and the sky, upside down and broken by the swell. */
    vec2 m = vec2(p.x + slope.x * .9, HORIZON + down * (1.35 - slope.y * 9.) + slope.y * .5 + .001);
    vec3 c = world(m, .012 + down * .06) * .70;
    /* The road of light the moon lays on the water, from the shore to whoever looks at it: each ripple that
       leans the right way catches it, so it is made of long flat pieces, wider and more broken as it comes. */
    float wide = .022 + down * .50;
    float off = (p.x - middle().x + slope.x * (1.2 + 5. * down)) / wide;
    float lane = exp(-off * off);
    vec2 r = vec2(w.x * 2.1, w.y * 6.2);
    float ripple = noise(r + vec2(time * .21, -time * .62)) * .6 + noise(r * vec2(2.3, 2.1) + vec2(-time * .33, -time * .95)) * .4;
    float caught = smoothstep(.62 - .26 * lane, .74 - .10 * lane, ripple + slope.y * 2.2);
    float calm = smoothstep(.0, .035, down);
    vec3 gold = vec3(1., .955, .865);
    c += gold * lane * mix(.55, caught, calm) * (.62 + .5 * down) * pow(lit, 1.1) * shown;
    c += gold * lane * .075 * pow(lit, 1.1) * shown;
    c *= 1. - .35 * smoothstep(.06, .235, down);
    show(c);
  }
`;

const RATE = 3.6;
/** From one point of a circle to another by the short way. */
const short = (from: number, to: number, whole: number) => ((((to - from) % whole) + whole * 1.5) % whole) - whole / 2;

export function createMoonScene(gl: Gl, width: number, height: number): MoonScene {
  const sun = new THREE.Vector3(0, 0, 1);
  const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  blank.needsUpdate = true;
  const quad = makeQuad(gl, width, height, FRAGMENT, { time: { value: 0 }, lit: { value: 0 }, lean: { value: 0 }, shown: { value: 0 }, face: { value: blank as THREE.Texture }, sun: { value: sun }, hand: { value: new THREE.Vector2() } });
  const now: MoonNight = { part: 0, lit: 0, lean: 0 };
  let goal: MoonNight | null = null;
  let drop: (() => void) | null = null;
  let seen = 0;

  return {
    setFace(picture) {
      drop?.();
      const face = bringPicture(gl, quad.renderer, picture);
      drop = face.drop;
      quad.uniforms.face.value = face.map;
      seen = 1;
    },
    setNight(night) {
      // The first night is simply there; the next ones are gone to.
      if (!goal) Object.assign(now, night);
      goal = night;
    },
    frame(dt) {
      quad.uniforms.time.value += dt;
      quad.uniforms.hand.value.set(hand.x, hand.y);
      if (goal) {
        now.part = (now.part + short(now.part, goal.part, 1) * (1 - Math.exp(-RATE * dt)) + 1) % 1;
        now.lean += short(now.lean, goal.lean, 360) * (1 - Math.exp(-RATE * dt));
        now.lit = damp(now.lit, goal.lit, RATE, dt);
      }
      const angle = now.part * Math.PI * 2;
      sun.set(Math.sin(angle), 0, -Math.cos(angle));
      quad.uniforms.lit.value = now.lit;
      quad.uniforms.lean.value = (now.lean * Math.PI) / 180;
      quad.uniforms.shown.value = damp(quad.uniforms.shown.value, seen, 2.4, dt);
      quad.draw();
    },
    resize: quad.resize,
    dispose() { drop?.(); blank.dispose(); quad.dispose(); },
  };
}
