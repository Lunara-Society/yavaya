import * as THREE from 'three';
import { hand, voice, type Gl, type Scene3D } from './kit.ts';
import { makeQuad } from './quad.ts';

/**
 * A compass made like a good watch: a black dial brushed from the middle, sixteen gold marks, a rose cut in relief and a
 * fluted bezel, under glass. Its needle has weight: it swings to the district that has what somebody needs, goes a
 * little past it, comes back and rests. It moves only when there is somewhere to point.
 */
export type CompassScene = Scene3D & {
  /** Where to point, in turns from the top, clockwise; and how sure it is, 0 to 1: a doubtful needle lights its place less. */
  point: (turns: number, sure: number) => void;
};

/** The dial's marks, one for each district (src/ask/ring.ts). */
export const MARKS = 16;
/** Where the districts' signs are engraved, as a share of the compass's radius (the screen draws them over it). */
export const SIGNS_AT = 0.655;
/** The compass's radius, as a share of the view's height. */
export const RADIUS = 0.462;

const FRAGMENT = /* glsl */ `
  uniform float heading, sure, voice; uniform vec2 hand;
  const float TAU = 6.2831853;
  const vec3 GOLD = vec3(1., .765, .40);
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float grain(float a) { float i = floor(a), f = fract(a); return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)); }

  /* What polished metal sees in this room: a large warm lamp up on the left, a thin cool strip on the right, dark elsewhere.
     Tip the phone and the lamp runs over the gold, as it would in a hand. */
  vec3 studio(vec3 r) {
    float lamp = smoothstep(.52, .96, dot(r, normalize(vec3(-.50 + hand.x * .55, .58 + hand.y * .45, .64))));
    float strip = smoothstep(.90, .985, dot(r, normalize(vec3(.86, -.10, .50))));
    float back = smoothstep(.75, .99, dot(r, normalize(vec3(.30, .80, .30))));
    return vec3(.050, .054, .064) + vec3(.085) * smoothstep(-.6, .8, r.y - r.x * .5) + vec3(1., .965, .90) * (lamp * 1.18 + back * .16) + vec3(.62, .80, 1.) * strip * .42;
  }
  /* Where the light is strongest, metal shows the lamp and not itself. */
  vec3 metal(vec3 n, vec3 tint) {
    vec3 light = studio(reflect(vec3(0., 0., -1.), normalize(n)));
    float bright = smoothstep(.45, 1.35, light.g);
    return mix(tint * light, light * vec3(1., .90, .72) * .86, bright * .55);
  }

  /* Into the frame of something that points so far clockwise from the top; turn(-a) comes back out of it. */
  mat2 turn(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
  /* A long rhombus standing up from the middle: its signed distance, more or less. */
  float leaf(vec2 q, float ahead, float width, float waist) {
    float w = q.y < waist ? width * q.y / waist : width * (ahead - q.y) / (ahead - waist);
    return max(abs(q.x) - w, -q.y);
  }

  void main() {
    float px = 1.5 / (${RADIUS.toFixed(3)} * 760.);
    vec2 p = (at - .5) * vec2(aspect, 1.) / ${RADIUS.toFixed(3)};
    float r = length(p), th = atan(p.x, p.y);
    vec2 out_ = p / max(r, .0001);
    /* The table it lies on: page colour, a breath of the lamp, and the shadow of the thing itself. */
    vec3 c = vec3(.00125, .0021, .0042) + vec3(.0105, .0100, .0090) * exp(-dot(p - vec2(-.55, .75), p - vec2(-.55, .75)) * .85) * smoothstep(1.42, .9, r);
    c *= 1. - .92 * smoothstep(1.20, .93, length(p - vec2(.045, -.075)));

    if (r < 1. + px) {
      vec3 body;
      if (r > .925) {
        /* The fluted bezel: each flute is two small facets. */
        float k = 132., f = fract(th / TAU * k) * 2. - 1.;
        float across = (r - .9625) / .0375;
        vec2 along = vec2(out_.y, -out_.x);
        vec3 n = vec3(out_ * (across * .85) + along * (f > 0. ? 1. : -1.) * .60 * smoothstep(1.02, .72, abs(across)), .80);
        body = metal(n, GOLD) * (.80 + .20 * smoothstep(0., .3, abs(f)));
      } else if (r > .872) {
        /* A polished step down to the dial. */
        float slope = (r - .872) / .053;
        body = metal(vec3(-out_ * mix(.95, .30, slope), .80), GOLD) * mix(.34, .78, slope);
      } else {
        /* The dial: black, brushed from the middle, so the lamp opens on it in two soft fans. */
        float fan = pow(abs(cos(th - .72 - hand.x * .55)), 7.) + .45 * pow(abs(cos(th + 1.02 - hand.x * .55)), 22.);
        float brush = .84 + .32 * grain(th * 210.) * smoothstep(.05, .5, r);
        body = vec3(.0036, .0046, .0072) + vec3(.034, .033, .034) * fan * brush * smoothstep(.0, .55, r);
        body *= 1. - .62 * smoothstep(.70, .872, r) * smoothstep(-.4, .9, dot(out_, normalize(vec2(-.55, .75))));
        /* Minutes, printed; districts, set in gold. */
        float minute = abs(fract(th / TAU * ${MARKS * 4}. + .5) - .5) / ${MARKS * 4}. * TAU * r;
        /* Spoken to, the minutes light up from the top, both ways, as far as the voice goes. */
        float heard = smoothstep(.03, -.03, abs(th) / (TAU * .5) - voice) * step(.01, voice);
        body += mix(vec3(.150, .118, .070), vec3(.95, .72, .38), heard) * smoothstep(.0042 + px, .0042, minute) * smoothstep(px, 0., abs(r - .832) - .016);
        float a = (fract(th / TAU * ${MARKS}. + .5) - .5) / ${MARKS}. * TAU;
        vec2 q = vec2(sin(a) * r, cos(a) * r - .822);
        float bar = max(abs(q.x) - .0088, abs(q.y) - .031);
        body *= 1. - .75 * smoothstep(.016, -.004, max(abs(q.x - .006) - .0088, abs(q.y + .008) - .031));
        float which = floor(th / TAU * ${MARKS}. + .5) / ${MARKS}. * TAU;
        vec2 side = vec2(cos(which), -sin(which)) * sign(q.x);
        body = mix(body, metal(vec3(side * .75, .72), GOLD) * .92, smoothstep(px, -px, bar));
        /* Where it points, the gold around gives its light back to the dial. */
        vec2 tip = vec2(sin(heading), cos(heading)) * ${SIGNS_AT.toFixed(3)};
        body += vec3(.115, .078, .034) * sure * exp(-dot(p - tip, p - tip) * 26.);
        /* A fine ring, and the rose inside it. */
        body = mix(body, metal(vec3(out_ * (r - .505) / .006 * .8, .8), GOLD) * .8, smoothstep(px, -px, abs(r - .505) - .0050));
        for (int i = 0; i < 2; i++) {
          float short_ = i == 0 ? 1. : 0.;
          float quarter = TAU / 4., b = th + short_ * quarter * .5;
          float mine = floor(b / quarter + .5) * quarter - short_ * quarter * .5;
          vec2 s = turn(mine) * p;
          float L = mix(.478, .300, short_), W = mix(.066, .058, short_);
          float d = leaf(s, L, W, W * 1.02);
          vec2 facet = turn(-mine) * vec2(sign(s.x), .12);
          vec3 cut = min(metal(vec3(facet * .62, .80), mix(vec3(.23, .185, .118), vec3(.115, .108, .105), short_)), mix(vec3(.26, .20, .125), vec3(.115, .100, .080), short_));
          body *= 1. - .55 * smoothstep(.022, -.006, leaf(turn(mine) * (p - vec2(.010, -.016)), L, W, W * 1.02));
          body = mix(body, cut, smoothstep(px, -px, d));
        }

        /* The needle: gold ahead, blued steel behind, a ridge along it, and its shadow on the dial well below. */
        vec2 n = turn(heading) * p, sh = turn(heading) * (p - vec2(.034, -.056));
        float ahead = leaf(n, .575, .047, .072), behind = leaf(vec2(n.x, -n.y), .360, .047, .072);
        float shade = min(leaf(sh, .575, .047, .072), leaf(vec2(sh.x, -sh.y), .360, .047, .072));
        body *= 1. - .80 * smoothstep(.030, -.020, min(shade, length(p - vec2(.030, -.050)) - .070));
        vec2 lean = turn(-heading) * vec2(sign(n.x) * .60, .10);
        float bevel = smoothstep(.0, .010, -min(ahead, behind));
        /* Read at any hour: the needle never goes as dark as the dial, nor as white as the lamp. */
        vec3 gold = min(metal(vec3(lean, .78), GOLD) * .86 + GOLD * (n.x > 0. ? .075 : .150), vec3(.92, .70, .40)), steel = metal(vec3(lean, .78), vec3(.12, .20, .36)) * .55 + vec3(.010, .018, .036);
        body = mix(body, mix(gold * 1.25, gold, bevel), smoothstep(px, -px, ahead));
        body = mix(body, mix(steel * 1.6, steel, bevel), smoothstep(px, -px, behind));
        /* The pin it turns on. */
        float cap = r / .064;
        if (cap < 1.05) body = mix(metal(vec3(p / .064 * (cap > .62 ? 1.15 : .55), sqrt(max(1.05 - min(cap, 1.), .05))), GOLD), body, smoothstep(1. - px * 14., 1.03, cap));

        /* The glass: the window of the room on it, very faint, and its edge. */
        vec2 g = turn(-.30) * (p - vec2(-.30 + hand.x * .16, .40 + hand.y * .12));
        float pane = smoothstep(.035, -.02, max(abs(g.x) - .270, abs(g.y) - .185)) * (1. - .9 * smoothstep(.012, .004, min(abs(g.x + .02), abs(g.y - .01))));
        body += vec3(.017, .019, .022) * pane * smoothstep(-.42, .32, g.x + g.y);
        body += vec3(.020, .024, .032) * smoothstep(.70, .872, r) * smoothstep(-.2, .9, dot(out_, normalize(vec2(-.6, .7))));
      }
      c = mix(body, c, smoothstep(1. - px, 1. + px, r));
    }
    gl_FragColor = vec4(pow(max(c, 0.), vec3(.62)), 1.);
  }
`;

/** A needle on a fine pin: it answers quickly, passes the mark once or twice, and stops. */
const PULL = 34;
const DRAG = 4.6;
const WHOLE = Math.PI * 2;
const LIGHT = 5;
const FINE = 1 / 120;

export function createCompassScene(gl: Gl, width: number, height: number): CompassScene {
  const quad = makeQuad(gl, width, height, FRAGMENT, { heading: { value: 0 }, sure: { value: 0 }, voice: { value: 0 }, hand: { value: new THREE.Vector2() } });
  const needle = { at: 0, speed: 0, goal: 0, sure: 0 };
  // Small equal steps, so a slow phone swings the same as a fast one.
  const swing = () => {
    needle.speed += (PULL * (needle.goal - needle.at) - DRAG * needle.speed) * FINE;
    needle.at += needle.speed * FINE;
  };
  return {
    point(turns, sure) {
      const to = turns * WHOLE;
      // The short way round, from where it is going now.
      needle.goal += THREE.MathUtils.euclideanModulo(to - needle.goal + Math.PI, WHOLE) - Math.PI;
      needle.sure = sure;
    },
    frame(dt) {
      Array.from({ length: Math.max(1, Math.round(dt / FINE)) }).forEach(swing);
      quad.uniforms.heading.value = needle.at;
      quad.uniforms.hand.value.set(hand.x, hand.y);
      quad.uniforms.voice.value += (voice.level - quad.uniforms.voice.value) * (1 - Math.exp(-LIGHT * 3 * dt));
      quad.uniforms.sure.value += (needle.sure - quad.uniforms.sure.value) * (1 - Math.exp(-LIGHT * dt));
      quad.draw();
    },
    resize: quad.resize,
    dispose: quad.dispose,
  };
}
