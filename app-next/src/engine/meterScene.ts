import * as THREE from 'three';
import { damp, hand, type Gl, type Scene3D } from './kit.ts';
import { makeQuad } from './quad.ts';

/**
 * The electricity meter on the wall of every house, in brass and glass: the more there is switched on, the faster its disc
 * turns. A real one turns once for each few watts used in an hour; this one turns as many times faster as the eye can follow.
 */
export type MeterScene = Scene3D & {
  /** How much is being used now, in watts. */
  draw: (watts: number) => void;
};

const FRAGMENT = /* glsl */ `
  uniform float turn, warm; uniform vec2 hand;
  const float PI = 3.14159265;
  const vec3 GOLD = vec3(1., .60, .20), PALE = vec3(1., .86, .56), STEEL = vec3(.78, .80, .84);
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float grain(float a) { float i = floor(a), f = fract(a); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }
  float box(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
  vec3 lamp() { return normalize(vec3(-.46 + hand.x * .5, .62 + hand.y * .35, .63)); }
  vec3 gold(vec3 n) {
    float hot = pow(max(0., dot(n, lamp())), 6.5);
    return GOLD * (.050 + .24 * max(0., n.y) + 1.05 * hot) + PALE * pow(hot, 2.6) * 1.1;
  }
  vec3 steel(vec3 n) {
    float hot = pow(max(0., dot(n, lamp())), 7.);
    return STEEL * (.030 + .13 * max(0., n.y) + .60 * hot) + vec3(1.) * pow(hot, 4.) * .7;
  }
  void main() {
    vec2 p = (at - .5) * vec2(aspect, 1.);
    p.x += aspect * .5 - .52;
    float px = 1.5 / 420.;
    float glow = exp(-pow((p.x - .30 - hand.x * .7) * 1., 2.)) * exp(-pow((p.y - .34 - hand.y * .12) * 2.2, 2.));
    vec3 c = vec3(.0014, .0021, .0040) + vec3(.0105, .0098, .0088) * glow + vec3(.0007) * grain(p.y * 260. + 9.) * grain(p.x * 3. + 2.);
    float r = length(p);
    const float RIM = .445, GLASS = .398;
    c *= 1. - .86 * exp(-pow(max(0., length(p - vec2(.040, -.034)) - RIM) * 13., 2.));
    /* The brass ring it is closed with. */
    if (r < RIM + px) {
      float k = clamp((r - GLASS) / (RIM - GLASS), 0., 1.) * 2. - 1.;
      vec2 out2 = p / max(r, 1e-4);
      vec3 n = normalize(vec3(out2 * k * .95, sqrt(max(.05, 1. - k * k * .85))));
      vec3 ring = gold(n) * (.80 + .20 * grain(atan(p.y, p.x) * 90. + 40.));
      ring *= 1. - .55 * smoothstep(.10, .0, abs(k + .92));
      c = mix(c, ring, smoothstep(px, -px, r - RIM));
    }
    if (r < GLASS + px) {
      /* The face: deep black, a brass plate for the numbers above, the window of the disc in the middle, a name plate below. */
      vec3 face = vec3(.0036, .0040, .0056) + vec3(.0090) * smoothstep(-.3, .4, p.y);
      face *= 1. - .70 * smoothstep(.055, 0., GLASS - r);
      float plate = box(p - vec2(0., .198), vec2(.205, .070), .016);
      vec3 brass = GOLD * (.060 + .085 * (grain(p.y * 420. + 3.) * .5 + grain(p.y * 150. + 7.) * .5)) + PALE * .13 * exp(-pow((p.x * 2.4 + p.y * 1.2 - .20 - hand.x * 1.1) * 1.6, 2.));
      brass *= 1. + .8 * smoothstep(-.006, 0., plate) * step(0., p.y - .198);
      face *= 1. - .65 * smoothstep(.022, 0., box(p - vec2(.005, .191), vec2(.205, .070), .016));
      face = mix(face, brass, smoothstep(px, -px, plate));
      /* Where the numbers stand: a dark recess. */
      float recess = box(p - vec2(0., .198), vec2(.172, .044), .008);
      vec3 hollow = vec3(.0022, .0024, .0034) * (1. + 2. * smoothstep(.24, .15, p.y));
      face = mix(face, hollow, smoothstep(px, -px, recess));
      face += PALE * .10 * smoothstep(.004, .0, abs(recess)) * step(p.y, .170);
      /* The disc, seen almost from its edge: an ellipse of brushed aluminium and, in front, its rim with a mark every hundredth. */
      const float R = .285, SQUASH = .20, THICK = .013;
      vec2 q = p - vec2(0., .012);
      float slot = box(q - vec2(0., -.004), vec2(.318, .082), .018);
      vec3 inside = vec3(.0014, .0016, .0024) + vec3(.004) * smoothstep(.06, -.08, q.y);
      face += PALE * .07 * smoothstep(.004, .0, abs(slot)) * step(q.y, -.05);
      vec2 d = vec2(q.x, q.y / SQUASH);
      float far = length(d);
      /* Its shadow on what is behind and below. */
      inside *= 1. - .7 * smoothstep(1.25, .9, length(vec2(q.x, (q.y + .045) / .17)) / R);
      if (far < R + .01) {
        float a = atan(d.y, d.x);
        /* Brushed in circles: the light opens in two fans, and stays while the disc turns. */
        float fan = pow(abs(cos(a - 2.05 - hand.x * .7)), 26.) + .55 * pow(abs(cos(a - .95 - hand.x * .7)), 40.);
        float ringed = grain(far * 520.) * .5 + grain(far * 190. + 3.) * .5;
        vec3 top = STEEL * (.070 + .055 * ringed + .52 * fan * (.55 + .45 * ringed) * smoothstep(.02, .10, far));
        float marked = a - turn;
        float black = smoothstep(.030, .018, abs(mod(marked + PI, 2. * PI) - PI) - .115);
        top *= 1. - .93 * black * smoothstep(R * .74, R * .78, far);
        float holes = length(vec2(far - R * .52, (mod(marked, PI * .5) - PI * .25) * R * .52)) - .020;
        top *= 1. - .85 * smoothstep(.004, -.004, holes);
        top = mix(top, steel(vec3(0., .5, .86)) * .8, smoothstep(.030, .024, far));
        inside = mix(inside, top, smoothstep(R + .003, R - .003, far));
      }
      /* The rim, on the near side. */
      float low = -SQUASH * sqrt(max(0., R * R - q.x * q.x));
      if (abs(q.x) < R && q.y < low + .001 && q.y > low - THICK) {
        float s = q.x / R, theta = asin(clamp(s, -1., 1.));
        float a = theta - PI * .5 - turn;
        vec3 n = normalize(vec3(s, .10, sqrt(max(0., 1. - s * s))));
        vec3 rim = steel(n) * 1.5 + STEEL * .10;
        float tick = abs(fract(a * 50. / PI) - .5);
        rim *= 1. - .62 * smoothstep(.20, .10, tick) * smoothstep(.98, .80, abs(s));
        rim *= 1. - .95 * smoothstep(.030, .018, abs(mod(a + PI, 2. * PI) - PI) - .115);
        inside = mix(inside, rim, smoothstep(0., .002, q.y - (low - THICK)));
      }
      face = mix(face, inside, smoothstep(px, -px, slot));
      /* The magnet that holds it back, one jaw above and one below. */
      float jaw = min(box(q - vec2(.236, .070), vec2(.030, .040), .006), box(q - vec2(.236, -.088), vec2(.030, .034), .006));
      vec3 iron = steel(normalize(vec3((q.x - .236) * 12., .25, 1.))) * .75 + STEEL * .022;
      face = mix(face, iron, smoothstep(px, -px, jaw) * step(jaw, px));
      /* A brass name plate, held by two screws. */
      float name = box(p - vec2(0., -.225), vec2(.130, .030), .008);
      vec3 tag = GOLD * (.070 + .070 * grain(p.y * 380. + 11.)) + PALE * .10 * exp(-pow((p.x * 3. + p.y - .1 - hand.x) * 1.8, 2.));
      float screw = min(length(p - vec2(-.108, -.225)), length(p - vec2(.108, -.225))) - .009;
      tag = mix(tag, GOLD * .02, smoothstep(px, -px, screw));
      face = mix(face, tag, smoothstep(px, -px, name));
      /* A small lamp behind the window, warmer the more is used. */
      face += vec3(1., .42, .12) * warm * .060 * exp(-pow(length(vec2(q.x * .8, q.y * 2.2)) * 4., 2.));
      /* The glass over it all: a long window of light above on the left, and a thin one below. */
      vec2 g = p / GLASS;
      float dome = length(g);
      float sky = smoothstep(.02, .0, abs(length(g - vec2(.10 + hand.x * .06, -.12)) - .93) - .030) * smoothstep(.15, .75, dot(normalize(g + 1e-4), normalize(vec2(-.72, .70))));
      face += vec3(.90, .93, 1.) * sky * .085;
      face += vec3(1., .90, .72) * .040 * smoothstep(.90, .99, dome) * smoothstep(-.2, .9, dot(normalize(g + 1e-4), normalize(vec2(.55, -.83))));
      face += vec3(.030, .032, .036) * pow(dome, 6.) * .5;
      c = mix(c, face, smoothstep(px, -px, r - GLASS));
    }
    gl_FragColor = vec4(pow(c / (1. + c * .18), vec3(1. / 2.2)), 1.);
  }
`;

const TURN = Math.PI * 2;
/** Turns a second for each thousand watts, and the most the eye still sees as turning. */
const PER_KILOWATT = 0.22;
const FASTEST = 1.15;
const HEAVY = 1.4;
const SPIN_UP = 1.5;
const FULL = 6000;

export function createMeterScene(gl: Gl, width: number, height: number): MeterScene {
  const quad = makeQuad(gl, width, height, FRAGMENT, { turn: { value: 0.6 }, warm: { value: 0 }, hand: { value: new THREE.Vector2() } });
  let speed = 0;
  let goal = 0;
  let warm = 0;
  return {
    draw(watts) {
      // Slower and slower to grow, so one lamp is seen to move it and everything at once does not blur.
      goal = Math.min(FASTEST, PER_KILOWATT * Math.pow(watts / 1000, 0.72) * 1.5);
      warm = Math.min(1, watts / FULL);
    },
    frame(dt) {
      const u = quad.uniforms;
      speed = damp(speed, goal, goal > speed ? SPIN_UP : HEAVY, dt);
      u.turn.value = (u.turn.value + speed * TURN * dt) % TURN;
      u.warm.value = damp(u.warm.value, warm, SPIN_UP, dt);
      u.hand.value.set(hand.x, hand.y);
      quad.draw();
    },
    resize: quad.resize,
    dispose: quad.dispose,
  };
}
