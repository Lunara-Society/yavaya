import * as THREE from 'three';
import { BIRD, GUEST, guestUniforms, makeFlight, type Place } from './bird.ts';
import { damp, hand, type Gl, type Scene3D } from './kit.ts';
import { makeQuad } from './quad.ts';

/**
 * Somebody's window before dawn, and the sun they raise with a finger: a thick adobe wall, a cotton
 * curtain with its woven border, a clay cup on the sill, and hills with a volcano outside. Everything
 * in the room is lit by that sun and by nothing else, so raising it is what turns the room on.
 */
export type WindowScene = Scene3D & {
  /** Where the sun is sent, from 0 (under the hills) to 1 (up in the morning). With `at once` it is simply there. */
  raise: (to: number, atOnce?: boolean) => void;
  /** Where the sun is now, on its way. */
  up: () => number;
  /** A hug came: once it is morning a bird brings it, from over the hills to the sill. With `at once` it is already there. */
  perch: (here: boolean, atOnce?: boolean) => void;
  /** Air: a finger that moves fast moves the curtain. */
  blow: (force: number) => void;
};

/** Where the opening is on the view, in parts of its height: what is written goes below it. */
export type Opening = { top: number; bottom: number };

/** The window's own measures, in widths of the picture: half as wide as it opens, and from its sill to the top of its arch. */
const ABOVE = 0.72;
const BELOW = 0.6;
const HALF = 0.5;
/** How much of the view's height the window may take: less on a short phone, where what is written needs its room. */
const MOST = 0.62;
const LEAST = 0.46;
const SHORT = 1.6;
const PER_TALLER = 0.27;
/** How far from the top it starts. */
const FROM_TOP = 0.085;

/** The window's middle (up from the middle of the view) and how large a width is drawn, so it fits a tall phone and a short one. */
function placed(width: number, height: number): { y: number; scale: number } {
  const tall = height / width;
  const part = Math.min(MOST, LEAST + Math.max(0, tall - SHORT) * PER_TALLER);
  const scale = Math.min(1, (tall * part) / (ABOVE + BELOW));
  return { y: tall * (HALF - FROM_TOP) - ABOVE * scale, scale };
}

export function openingOf(width: number, height: number): Opening {
  const { y, scale } = placed(width, height);
  const tall = height / width;
  return { top: HALF - (y + ABOVE * scale) / tall, bottom: HALF - (y - BELOW * scale) / tall };
}

const FRAGMENT = /* glsl */ `${BIRD}${GUEST}
  uniform float time, up, sway, px, tall;
  uniform vec2 place, lean;

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
  }
  float rough(vec2 p) { return noise(p) * .56 + noise(p * 2.1 + 7.3) * .28 + noise(p * 4.3 + 1.7) * .16; }
  float cut(float d) { return smoothstep(px, -px, d); }

  /* ---- The morning outside. The horizon is a little under the middle of the window. ---- */
  const float HORIZON = -.215;
  vec2 sunAt() { float e = up * up * (3. - 2. * up); return vec2(mix(.055, .135, e), mix(-.335, .175, e)); }
  vec3 three(vec3 night, vec3 dawn, vec3 day) { return mix(mix(night, dawn, smoothstep(0., .46, up)), day, smoothstep(.42, 1., up)); }
  vec3 horizonLight() { return three(vec3(.245, .125, .098), vec3(1.02, .50, .200), vec3(1.04, .90, .68)); }
  /* The air between here and the hills: blue by day, and warm only towards the sun. */
  vec3 airAt(vec2 q, vec2 sun) {
    float side = exp(-pow((q.x - sun.x) * 2.5, 2.));
    return mix(three(vec3(.052, .064, .098), vec3(.560, .300, .230), vec3(.470, .620, .690)), horizonLight(), side * mix(.80, .46, smoothstep(.45, 1., up)));
  }
  vec3 sky(vec2 q, vec2 sun) {
    float h = clamp((q.y - HORIZON) / .82, 0., 1.);
    vec3 top = three(vec3(.0170, .0330, .0780), vec3(.070, .105, .220), vec3(.150, .390, .600));
    vec3 middle = three(vec3(.0420, .0680, .1280), vec3(.430, .255, .285), vec3(.500, .700, .770));
    float side = exp(-pow((q.x - sun.x) * 2.1, 2.));
    vec3 c = mix(horizonLight() * mix(.42, 1., side), middle, smoothstep(0., .30, h));
    c = mix(c, top, smoothstep(.16, .92, h));
    float r = length((q - sun) * vec2(1., 1.18));
    vec3 warm = three(vec3(.50, .16, .05), vec3(1.0, .44, .14), vec3(1.0, .80, .46));
    c += warm * (exp(-r * 4.6) * mix(.14, .40, up) + exp(-r * 15.) * mix(.10, .62, up) + exp(-r * 42.) * up * .9);
    return c;
  }
  vec3 clouds(vec2 q, vec2 sun, vec3 c) {
    vec2 at = vec2(q.x * 1.7 + time * .0042 + 3.1, q.y * 7.2);
    float f = rough(at) * .72 + rough(at * vec2(2.7, 2.1) + 11.) * .28;
    float band = smoothstep(HORIZON + .10, HORIZON + .26, q.y) * smoothstep(.62, .26, q.y);
    float body = smoothstep(.50, .74, f) * band;
    /* Lit from underneath while the sun is low, from above once it is high. */
    float toward = rough(at + vec2((sun.x - q.x) * .5, (sun.y - q.y) * 1.6 + .10)) - f;
    float lit = clamp(.45 - toward * 1.5, 0., 1.);
    vec3 dark = three(vec3(.040, .054, .092), vec3(.265, .155, .190), vec3(.620, .690, .740));
    vec3 bright = three(vec3(.105, .072, .080), vec3(1.10, .50, .26), vec3(1.16, 1.06, .94));
    float near = exp(-length(q - sun) * 2.6);
    return mix(c, mix(dark, bright, clamp(lit * .7 + near * .55, 0., 1.)), body * .78);
  }
  /* How high the volcano is at x: poured, so steep at the crater and long at the foot. */
  float cone(float x) {
    float d = abs(x + .135);
    float side = .300 * exp(-pow(d / .152, 1.12)) + (rough(vec2(x * 26., 2.)) - .5) * .010 * smoothstep(.34, .02, d);
    return min(side, .238 + (x + .135) * .09 - .010 * exp(-pow((x + .132) / .016, 2.)) + (noise(vec2(x * 90., 5.)) - .5) * .004);
  }
  vec3 land(vec2 q, vec2 sun, vec3 c) {
    vec3 haze = airAt(q, sun);
    float light = mix(.16, 1., smoothstep(.10, 1., up));
    /* The volcano: far, so half of what is seen of it is air. Gullies run down from the crater. */
    float top = HORIZON - .012 + cone(q.x);
    float down = (top - q.y);
    float fan = (q.x + .135) / (.30 + HORIZON - q.y + .05);
    float gully = noise(vec2(fan * 15., q.y * 5.)) * .6 + noise(vec2(fan * 34., q.y * 9.)) * .4;
    vec3 rock = mix(vec3(.030, .072, .098), vec3(.098, .140, .128), gully) * light;
    /* The flank that looks at the sun, and the forest that climbs half way up. */
    rock += horizonLight() * smoothstep(-.02, .30, fan) * smoothstep(.34, .66, gully) * .30 * light;
    rock = mix(rock, vec3(.026, .070, .046) * light, smoothstep(.13, .24, down) * .75);
    float air = mix(.24, .40, up) + smoothstep(.06, .28, down) * .42;
    c = mix(c, mix(rock, haze * .92, air), cut(q.y - top));
    /* Two folds of hills, with the night's mist still lying between them. */
    float a = HORIZON - .055 + rough(vec2(q.x * 3.4 + 2., 1.)) * .110;
    vec3 far = mix(vec3(.050, .092, .070), vec3(.085, .125, .070), noise(q * vec2(40., 60.))) * light;
    float mist = smoothstep(a - .015, a - .115, q.y);
    c = mix(c, mix(far, haze * .86, .16 + mist * mix(.42, .74, smoothstep(0., .5, up))), cut(q.y - a));
    float b = HORIZON - .150 + rough(vec2(q.x * 4.6 + 9., 4.)) * .120 + (noise(vec2(q.x * 46., 3.)) - .5) * .013;
    vec3 near = mix(vec3(.020, .046, .032), vec3(.060, .100, .046), noise(q * vec2(60., 90.) + 5.)) * light;
    near += haze * smoothstep(.018, 0., b - q.y) * .22 * light;
    c = mix(c, near, cut(q.y - b));
    return c;
  }
  /* One plantain leaf: it leaves from \`root\`, turns by \`turn\`, and hangs by \`bend\`. */
  vec4 leaf(vec2 q, vec2 root, float turn, float size, float bend, vec2 sun) {
    vec2 d = q - root;
    float s = sin(turn), k = cos(turn);
    vec2 m = vec2(d.x * k + d.y * s, -d.x * s + d.y * k) / size;
    float u = m.x, v = m.y + bend * u * u;
    if (u < 0. || u > 1.) return vec4(0.);
    float wide = .155 * pow(u, .42) * pow(1. - u, .58) * 1.55;
    /* The wind has torn it along its veins. */
    float torn = smoothstep(.10, .0, abs(fract(u * 9. + (v > 0. ? .37 : 0.) + noise(vec2(u * 20., 1.)) * .3) - .5)) * step(.18, u);
    float edge = wide * (1. - torn * .55 * smoothstep(.25, 1., abs(v) / max(wide, .001)));
    float body = smoothstep(px / size, -px / size, abs(v) - edge);
    float vein = .5 + .5 * sin((u - abs(v) * .7) * 170.);
    float rib = smoothstep(.0075, .003, abs(v));
    float behind = exp(-length(q - sun) * 2.4);
    vec3 through = mix(vec3(.030, .062, .026), vec3(.50, .56, .12), behind * smoothstep(.12, .9, up)) * mix(.16, 1., smoothstep(.0, .9, up));
    vec3 c = through * (.80 + vein * .20) * mix(1., .72, step(0., v)) + horizonLight() * rib * .16 * up;
    return vec4(c, body);
  }
  /* The further away, the more it goes along with whoever looks: that is what tells a window from a picture. */
  vec3 outside(vec2 p) {
    vec2 sun = sunAt(), q = p + lean;
    vec3 c = clouds(q, sun, sky(q, sun));
    float r = length(q - sun);
    vec3 disc = three(vec3(.9, .26, .07), vec3(1.7, .92, .36), vec3(3.4, 3.1, 2.5));
    c = mix(c, disc, smoothstep(mix(.0500, .0540, up), mix(.0465, .0360, up), r));
    c = land(q, sun, c);
    float wind = sin(time * .7) * .012 + sway * .05;
    vec4 l = leaf(p + lean * .4, vec2(.345, -.50), 2.05 + wind, .56, .34, sun);
    c = mix(c, l.rgb * .8, l.a);
    l = leaf(p + lean * .4, vec2(.330, -.52), 2.62 + wind * 1.4, .50, .46, sun);
    c = mix(c, l.rgb, l.a);
    l = leaf(p + lean * .4, vec2(.360, -.47), 1.55 + wind * .7, .50, -.10, sun);
    return mix(c, l.rgb * 1.1, l.a);
  }

  /* ---- The room. ---- */
  float arch(vec2 p, float wide, float low, float spring) {
    vec2 o = p - vec2(0., spring);
    return p.y > spring ? length(o) - wide : max(abs(p.x) - wide, low - p.y);
  }
  /* What the morning throws into the room: its colour and its strength. */
  vec3 dayLight() { return three(vec3(.060, .058, .082), vec3(.86, .43, .20), vec3(1.10, .92, .68)); }
  vec3 airLight() { return three(vec3(.036, .054, .096), vec3(.170, .125, .150), vec3(.370, .440, .470)); }

  vec3 plaster(vec2 p, float grain) { return vec3(.80, .74, .66) * (.90 + .16 * rough(p * grain) + .05 * noise(p * grain * 6.)); }

  /* A clay cup seen from a little above. Returns its colour and how much of it covers. */
  vec4 cup(vec2 p) {
    vec2 q = p / .062;
    float body = clamp((q.y + 1.) / 2., 0., 1.);
    float radius = mix(.70, .98, pow(body, .7)) - .10 * smoothstep(.86, 1., body) + .05 * smoothstep(.94, 1., body);
    float foot = q.y + 1. - (1. - sqrt(max(0., 1. - q.x * q.x / .5))) * .10;
    float inside = max(abs(q.x) - radius, max(-foot, q.y - 1.));
    float e = px / .062;
    float n = clamp(q.x / max(radius, .01), -1., 1.);
    float front = sqrt(max(0., 1. - n * n));
    vec3 clay = mix(vec3(.300, .118, .056), vec3(.400, .175, .085), noise(q * vec2(3., 14.)));
    clay *= .90 + .10 * sin(q.y * 34.);
    vec3 c = clay * (airLight() * (.35 + .4 * front) + dayLight() * (pow(max(0., n), 3.) * 1.25 + pow(max(0., -n), 6.) * .30) * smoothstep(.05, .8, up));
    c += dayLight() * pow(max(0., n), 9.) * .45 * up;
    float a = smoothstep(e, -e, inside);
    /* The rim, and coffee inside it holding a little of the sky. */
    vec2 o = vec2(q.x, (q.y - 1.) * 3.7);
    float lip = length(o) - .97;
    float well = length(o) - .84;
    vec3 rim = clay * 1.25 * (airLight() * .8 + dayLight() * (.30 + .9 * smoothstep(-.4, .9, o.x + o.y * .6)) * up);
    c = mix(c, rim, smoothstep(e * 2., -e * 2., lip));
    vec3 coffee = vec3(.016, .008, .005) + horizonLight() * smoothstep(.1, .9, o.y * .9 + .35) * .30 * smoothstep(.05, .9, up);
    c = mix(c, coffee, smoothstep(e * 2., -e * 2., well));
    a = max(a, smoothstep(e * 2., -e * 2., lip));
    /* The ear, on the side of the room. */
    vec2 h = (q - vec2(-.98, .12)) * vec2(1.25, 1.);
    float ear = abs(length(h) - .44) - .105;
    float isEar = smoothstep(e, -e, ear) * step(q.x, -.72) * (1. - a);
    vec3 earth = clay * (airLight() * .8 + dayLight() * smoothstep(-.1, .6, h.y) * .55 * up);
    return vec4(mix(c, earth, isEar), max(a, isEar));
  }

  /* The border the curtain was woven with: diamonds and lines in indigo, cochineal and gold. */
  vec3 woven(float along, float high) {
    float row = high * 17.;
    float soft = px * 26.;
    vec2 cell = vec2(fract(along * 7.) - .5, fract(row * .5) - .5);
    float diamond = abs(cell.x) + abs(cell.y);
    vec3 field = mix(vec3(.62, .070, .066), vec3(.070, .120, .330), smoothstep(2.6 - soft, 2.6 + soft, row));
    vec3 figure = mix(vec3(.96, .90, .76), vec3(.92, .62, .16), smoothstep(.17 - soft, .17 + soft, diamond));
    vec3 band = mix(figure, field, smoothstep(.34 - soft, .34 + soft, diamond));
    vec3 c = mix(vec3(.95, .90, .80), band, smoothstep(.6 - soft, .6 + soft, row) * smoothstep(4.6 + soft, 4.6 - soft, row));
    vec4 lines = smoothstep(vec4(.13 + soft), vec4(.13 - soft), abs(vec4(row) - vec4(.6, 2.6, 4.6, 5.5)));
    return mix(c, vec3(.90, .60, .15), min(1., lines.x + lines.y + lines.z + lines.w));
  }
  /* One side of the curtain. \`side\` is -1 on the left. Colour and how much of the light it stops. */
  vec4 curtain(vec2 p, float side, vec2 sun) {
    float x = p.x * side;
    float hang = clamp((.70 - p.y) / 1.32, 0., 1.);
    float open = smoothstep(.0, .75, up);
    float breeze = sin(time * .55 + side * 1.3 + p.y * 2.) * .006 + sway * side * hang * .070;
    /* Gathered to the side as the morning comes in, and held a little at the waist. */
    float waist = exp(-pow((p.y + .06) / .24, 2.));
    float inner = mix(.262, .350, open) + .034 * open * waist + breeze * hang * 1.6 - .010 * sin(p.y * 5. + side);
    float outer = .505;
    float bottom = -.640 + .010 * sin(x * 30.) ;
    float a = cut(inner - x) * cut(x - outer) * cut(bottom - p.y) * cut(p.y - .705);
    if (a <= 0.) return vec4(0.);
    float across = (outer - x) / (outer - inner);
    float folds = across * 4.6 + .16 * sin(across * 9. + side * 2.) + .30 * sin(p.y * 2.3 + side) * across + .4 * waist * across;
    float wave = sin(folds * 6.2832);
    float slope = cos(folds * 6.2832);
    vec3 cloth = woven(across * .62 + side, (p.y - bottom));
    cloth *= .93 + .07 * sin(p.x * 900.) * sin(p.y * 900.);
    /* Behind it there is either the opening or the wall: only the first lets light through. */
    float through = smoothstep(.02, -.05, arch(p, .345, -.50, .285));
    float thick = .40 + .60 * abs(slope);
    vec3 passing = mix(sky(vec2(p.x, max(p.y, HORIZON + .05)), sun), horizonLight(), .35) * through * mix(.92, .50, thick) * mix(.60, 1., up);
    /* The opening is beside it: each fold turned that way is lit, less and less further into the room. */
    float beside = exp(-max(0., x - .330) * 7.) * smoothstep(-.56, -.30, p.y);
    vec3 room = airLight() * (.34 + .10 * wave) + dayLight() * (.16 + .62 * beside * smoothstep(-.7, .9, slope * -1.) + .10 * beside) * smoothstep(.02, .9, up);
    vec3 c = cloth * (passing + room);
    c *= .66 + .34 * smoothstep(-1., .4, wave);
    /* The edge towards the light is a line of sun. */
    c += dayLight() * smoothstep(.014, .0, x - inner) * .34 * smoothstep(.1, .9, up);
    return vec4(c, a);
  }

  /* The thickness of the wall, and the sill at its foot. \`deep\` is 0 at the room's edge and 1 outside. */
  vec3 reveal(vec2 p, vec2 sun, float inner, float outer) {
    vec3 day = dayLight(), air = airLight(), c;
    float deep = clamp(inner / min(inner - outer, -.0001), 0., 1.);
    if (p.y < -.455) {
      /* A plank worn smooth: grain across it, and the sky lying on its varnish. */
      float z = clamp((p.y + .520) / .065, 0., 1.);
      float grain = rough(vec2(p.x * 9., z * 3. + 4.)) * .6 + noise(vec2(p.x * 60., z * 22.)) * .4;
      vec3 wood = mix(vec3(.170, .082, .036), vec3(.330, .180, .085), grain);
      float low = clamp((sun.y + .30) / .50, 0., 1.);
      /* What stands on it throws its shadow into the room, long while the sun is low. */
      float slant = (z - 1.) * mix(.10, .035, low);
      float shade = smoothstep(.066, .040, abs(p.x + .205 - slant)) * smoothstep(.92, .55, z);
      shade = max(shade, wings.y * wings.z * smoothstep(.052, .026, abs(p.x - .190 - slant)) * smoothstep(.86, .50, z));
      c = wood * (air * .8 + day * mix(.18, .85, low) * (1. - shade * .78) * smoothstep(.02, .5, up));
      c += horizonLight() * mix(.10, .30, z) * (.6 + .5 * grain) * smoothstep(0., .6, up) * (1. - shade * .6);
    } else {
      float left = smoothstep(.05, -.30, p.x), high = smoothstep(.285, .56, p.y);
      float facing = left * mix(.92, .34, high) + high * .16 + .07;
      c = plaster(p, 26.) * (air * mix(.55, 1.25, deep) + day * facing * mix(.72, 1.06, deep) * smoothstep(.04, .8, up));
    }
    return c * mix(.86, 1., smoothstep(0., .10, deep));
  }
  /* The wall of the room, in its own shade: it only knows the light that spills around the opening. */
  vec3 room(vec2 p, float inner) {
    vec3 day = dayLight(), air = airLight();
    float bump = rough(p * 7.) * .6 + noise(p * 48.) * .25 + noise(p * 130.) * .15;
    vec3 paint = mix(vec3(.062, .148, .158), vec3(.092, .196, .200), bump);
    float spill = exp(-inner * 3.6);
    vec3 c = paint * (air * .42 + day * (.10 + .95 * spill) * smoothstep(0., .9, up) * .70) + vec3(.0022, .0036, .0052);
    c += day * smoothstep(.012, 0., inner) * .26 * smoothstep(.05, .8, up) * step(-.52, p.y);
    /* The plank's face, under the opening. */
    float face = max(abs(p.x) - .432, max(-.585 - p.y, p.y + .520));
    if (face < px) {
      float grain = rough(vec2(p.x * 7. + 3., p.y * 60.));
      vec3 wood = mix(vec3(.120, .058, .026), vec3(.210, .112, .052), grain);
      wood = wood * (air * .75 + day * mix(.06, .30, smoothstep(-.585, -.520, p.y)) * smoothstep(.05, .9, up));
      wood += day * smoothstep(.010, 0., -.520 - p.y) * .55 * smoothstep(.05, .7, up) + air * smoothstep(.008, 0., -.520 - p.y) * .35;
      c = mix(c, wood, cut(face));
    }
    return c * mix(.45, 1., smoothstep(-.70, -.585, p.y) + step(p.y, -.70) * smoothstep(-.70, -1.0, p.y) * .6);
  }

  void main() {
    vec2 view = vec2(at.x - .5, (at.y - .5) * tall);
    vec2 p = (view - vec2(0., place.x)) / place.y;
    vec2 sun = sunAt();
    float inner = arch(p, .372, -.520, .285), outer = arch(p, .322, -.455, .285);
    vec3 day = dayLight(), air = airLight();
    /* Both sides are painted only where they meet, so the edge between them is soft. */
    vec3 c = vec3(0.);
    if (outer < px) c = outside(p);
    if (outer > -px && inner < px) c = mix(reveal(p, sun, inner, outer), c, cut(outer));
    if (inner > -px) c = mix(room(p, inner), c, cut(inner));
    vec4 thing = cup(p - vec2(-.205, -.428));
    c = mix(c, thing.rgb, thing.a);
    /* Whoever brings the hug comes over the hills: behind the wall until its feet are on the sill. */
    guestOver(p, px, cut(inner), day * smoothstep(.0, .8, up), air * 1.3 + .012, c);
    vec4 cloth = curtain(p, -1., sun);
    c = mix(c, cloth.rgb, cloth.a);
    cloth = curtain(p, 1., sun);
    c = mix(c, cloth.rgb, cloth.a);
    /* The rod it hangs from. */
    float rod = (p.y - .712) / .0135;
    if (abs(rod) < 1.2 && abs(p.x) < .485) {
      float n = sqrt(max(0., 1. - rod * rod));
      vec3 wood = mix(vec3(.170, .085, .040), vec3(.260, .140, .066), noise(vec2(p.x * 40., rod)));
      vec3 r = wood * (air * (.5 + .5 * n) + day * (.10 + .55 * smoothstep(.2, -.9, rod)) * up) + vec3(.004);
      c = mix(c, r, smoothstep(1. + px / .0135, 1. - px / .0135, abs(rod)));
    }
    /* Eyes open wide in the dark: before dawn everything is seen a little more. */
    c *= mix(2.3, 1., smoothstep(0., .40, up));
    /* The edges of the picture are the page it is on. */
    float edge = smoothstep(tall * .5, tall * .5 - .20, view.y) * smoothstep(-tall * .5, -tall * .5 + .75, view.y) * smoothstep(.52, .40, abs(view.x) * .9);
    c = mix(vec3(.0157, .0235, .0392) * .62, c, mix(edge, 1., step(inner, 0.)));
    c = c * (1. + c * .10) / (1. + c * .32);
    gl_FragColor = vec4(pow(max(c, 0.), vec3(.80)), 1.);
  }
`;

/** How fast the sun follows the finger, and how the curtain answers the air. */
const FOLLOW = 5.5;
const PULL = 9;
const DRAG = 1.9;
const DRAUGHT = 1.4;
/** It comes when there is a morning to fly in: this far up, and so many seconds later. */
const WELCOME = { up: 0.82, after: 0.7 };
/** Where the bird is first seen, beside the volcano, and where it lands. */
const FAR: Place = { x: -0.3, y: 0.03, size: 0.006 };
const SILL: Place = { x: 0.19, y: -0.5, size: 0.06 };
/** How far the hills go when the phone is tilted, in widths of the picture. */
const LEAN = 0.022;
const MOST_AIR = 1.2;
/** Edges are softened over this much of a pixel to each side. */
const SOFT = 0.75;

export function createWindowScene(gl: Gl, width: number, height: number): WindowScene {
  const place = new THREE.Vector2();
  const lean = new THREE.Vector2();
  const bird = guestUniforms();
  const quad = makeQuad(gl, width, height, FRAGMENT, { time: { value: 0 }, up: { value: 0 }, sway: { value: 0 }, ...bird, px: { value: 0 }, tall: { value: 1 }, place: { value: place }, lean: { value: lean } });
  const { uniforms } = quad;
  let goal = 0;
  const flight = makeFlight(bird);
  let hug: 'none' | 'awaited' | 'here' = 'none';
  let awaited = 0;
  let speed = 0;

  const fit = (w: number, h: number) => {
    const { y, scale } = placed(w, h);
    place.set(y, scale);
    uniforms.tall.value = h / w;
    uniforms.px.value = SOFT / (w * scale);
  };
  fit(width, height);

  return {
    raise(to, atOnce = false) {
      goal = Math.min(1, Math.max(0, to));
      if (atOnce) uniforms.up.value = goal;
    },
    up: () => uniforms.up.value,
    perch(here, atOnce = false) {
      if (!here) { hug = 'none'; flight.gone(); return; }
      if (hug !== 'none') return;
      hug = atOnce ? 'here' : 'awaited';
      awaited = 0;
      if (atOnce) flight.go(FAR, SILL, true);
    },
    blow(force) { speed = Math.min(MOST_AIR, Math.max(-MOST_AIR, speed + force)); },
    frame(dt) {
      uniforms.time.value += dt;
      const before = uniforms.up.value;
      uniforms.up.value = damp(before, goal, FOLLOW, dt);
      // The morning that comes in moves the cotton a little.
      speed += (uniforms.up.value - before) * DRAUGHT;
      speed += -uniforms.sway.value * PULL * dt;
      speed *= Math.exp(-DRAG * dt);
      uniforms.sway.value += speed * dt;
      lean.set(damp(lean.x, hand.x * LEAN, FOLLOW, dt), damp(lean.y, hand.y * LEAN, FOLLOW, dt));
      if (hug === 'awaited' && uniforms.up.value > WELCOME.up) awaited += dt;
      if (hug === 'awaited' && awaited > WELCOME.after) { hug = 'here'; flight.go(FAR, SILL); }
      flight.move(dt);
      quad.draw();
    },
    resize(w, h) { fit(w, h); quad.resize(w, h); },
    dispose: quad.dispose,
  };
}
