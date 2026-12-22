import * as THREE from 'three';
import { BIRD, GUEST, guestUniforms, makeFlight } from './bird.ts';
import { damp, hand, type Gl, type Scene3D } from './kit.ts';
import { makeQuad } from './quad.ts';

/**
 * The street of the people somebody loves: one house for each, side by side as in any old town, even if in life they are
 * countries apart. A window lights up when the sun of whoever lives there is up, and the more of them are lit, the more it
 * dawns on the whole street.
 */
export type HouseLook = { /** How lit its window is, 0 to 1. */ light: number; /** Shutters closed: they are resting. */ shut: boolean };
export type HousesScene = Scene3D & {
  /** Who lives where, from the left. Lights go on and off by themselves; the first time they are simply so. */
  show: (houses: readonly HouseLook[]) => void;
  /** A hug on its way: a bird leaves from this side of the street for that house's sill. Null, and it is gone. */
  send: (house: number | null, atOnce?: boolean) => void;
};

/** So many fit in a street that is still easy to read; the rest are only in the list. */
export const MOST_HOUSES = 5;
/** One house alone has a neighbour on each side: a street, not a hut. */
const ALONE = 3;
/** Which place on the street each house has: the middle one, when it is alone. */
export const placesFor = (count: number): { cells: number; first: number } => (count <= 1 ? { cells: ALONE, first: 1 } : { cells: Math.min(count, MOST_HOUSES), first: 0 });

const FRAGMENT = /* glsl */ `${BIRD}${GUEST}
  uniform vec4 homes[${MOST_HOUSES}];
  uniform float cells, dawn, time, px;
  uniform vec2 lean;
  const float GROUND = .200;

  float hash(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
  float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y);
  }
  float rough(vec2 p) { return noise(p) * .56 + noise(p * 2.1 + 7.3) * .28 + noise(p * 4.3 + 1.7) * .16; }
  float cut(float d) { return smoothstep(px, -px, d); }
  float box(vec2 p, vec2 half_) { vec2 d = abs(p) - half_; return max(d.x, d.y); }
  float arch(vec2 p, vec2 half_) { float up = half_.y - half_.x; return p.y > up ? length(p - vec2(0., up)) - half_.x : box(p, half_); }

  vec3 three(vec3 night, vec3 first, vec3 day) { return mix(mix(night, first, smoothstep(0., .5, dawn)), day, smoothstep(.45, 1., dawn)); }
  /* What falls on the street from the sky, and from the sun when there is one. */
  vec3 air() { return three(vec3(.075, .110, .190), vec3(.200, .175, .235), vec3(.420, .490, .560)); }
  vec3 sun() { return three(vec3(0.), vec3(.420, .190, .085), vec3(.880, .700, .480)); }
  const vec3 LAMP = vec3(1.30, .74, .30);

  vec3 sky(vec2 p, float aspect) {
    vec2 q = vec2(p.x / aspect - .5, p.y) + lean * vec2(1., .6);
    float h = clamp((q.y - .56) / .44, 0., 1.);
    vec3 low = three(vec3(.100, .092, .135), vec3(.960, .470, .220), vec3(1.0, .87, .66));
    vec3 high = three(vec3(.016, .030, .072), vec3(.095, .125, .250), vec3(.190, .430, .640));
    vec3 c = mix(low, high, smoothstep(0., .80, h));
    float f = rough(vec2(q.x * 3.6 + time * .006, q.y * 13.));
    c = mix(c, mix(high * 1.5, low * 1.15, .62), smoothstep(.52, .80, f) * smoothstep(.02, .30, h) * smoothstep(1., .55, h) * .62);
    float hills = .600 + rough(vec2(q.x * 2.6 + 4., 1.)) * .13 + .185 * exp(-pow(abs(q.x - .17) / .150, 1.16));
    hills = min(hills, .848 + (q.x - .17) * .10 - .008 * exp(-pow((q.x - .172) / .018, 2.)));
    vec3 mist = mix(low, high, mix(.12, .52, dawn));
    vec3 far = mix(vec3(.026, .056, .078), mist, .20 + .20 * dawn) * mix(.60, 1., dawn);
    c = mix(c, mix(far, mist * .8, smoothstep(.0, .26, hills - p.y) * .46), cut(p.y - hills));
    return c;
  }
  vec3 paintOf(float k) {
    float n = floor(mod(k, 6.));
    if (n < 1.) return vec3(.640, .360, .110);
    if (n < 2.) return vec3(.110, .270, .430);
    if (n < 3.) return vec3(.560, .200, .120);
    if (n < 4.) return vec3(.170, .360, .270);
    if (n < 5.) return vec3(.640, .590, .500);
    return vec3(.580, .290, .300);
  }

  /* The front of the houses, and the sky over them. \`p.y\` counts from the street. */
  vec3 front(vec2 p, float aspect) {
    float wide = aspect / cells;
    float n = clamp(floor(p.x / wide), 0., cells - 1.);
    vec4 home = homes[int(n)];
    vec2 q = vec2(p.x - (n + .5) * wide, p.y);
    float half_ = wide * .5;
    float tall = .345 + .034 * hash(n + 2.);
    float ridge = tall + .112 + .016 * hash(n + 9.);
    float glow = home.x;
    vec3 c = sky(vec2(p.x, p.y + GROUND), aspect);
    vec3 a = air(), s = sun();

    /* Clay tiles, one over the other: ribs down the slope and a lip at the end of each row. */
    if (q.y > tall - .02 && q.y < ridge + .02) {
      float slope = clamp((q.y - tall + .012) / (ridge - tall), 0., 1.);
      float row = pow(slope, .82) * 5.;
      float u = q.x * 62.;
      float rib = 1. - pow(abs(fract(u) - .5) * 2., 2.);
      float lip = smoothstep(.0, .22, fract(row));
      float old = hash2(vec2(floor(u), floor(row)) + n * 7.);
      vec3 clay = mix(vec3(.250, .085, .042), vec3(.440, .190, .105), old) * mix(.82, 1.1, noise(vec2(u * 2., row * 3.)));
      vec3 tile = clay * (a * (.42 + .62 * rib) + s * (.25 + .95 * smoothstep(.2, 1., rib) * (.6 + .4 * slope))) * mix(.42, 1., lip);
      tile += (a * .10 + s * .16) * smoothstep(.90, 1., rib) * lip;
      float edge = max(tall - .012 - .008 * rib - q.y, q.y - ridge - .006 * rib);
      c = mix(c, tile, cut(edge));
    }
    /* Plaster, painted by whoever lives there, darker where hands and rain reach. */
    float wall = max(-q.y, q.y - tall + .010);
    if (wall < px) {
      vec3 paint = paintOf(home.y) * mix(.86, 1.08, rough(q * 11. + n * 3.)) * mix(1., .93, noise(q * 90.));
      float base = smoothstep(.060 + .003, .060 - .003, q.y);
      paint = mix(paint, paint * vec3(.42, .40, .44) + .012, base);
      float under = smoothstep(tall - .070, tall - .012, q.y);
      vec3 f = paint * (a * mix(.92, .42, under) + s * mix(.82, .14, smoothstep(.0, .8, under)) * (.82 + .18 * smoothstep(half_, -half_, q.x)));
      /* The corner stones between one house and the next. */
      float corner = half_ - abs(q.x);
      f *= mix(.52, 1., smoothstep(.0, .010, corner)) * mix(1., .80, smoothstep(.030, .026, corner));

      float room = min(.084, half_ * .37);
      vec2 w = q - vec2(-half_ * .44, .194);
      float hole = arch(w, vec2(room, .092));
      /* What is lit inside spills on the paint around it. */
      f += paint * LAMP * glow * exp(-max(0., hole) * 17.) * .85;
      float frame = hole - .016;
      vec3 trim = vec3(.72, .67, .58) * (a * .95 + s * .80 + LAMP * glow * .34);
      f = mix(f, trim, cut(frame));
      if (hole < px) {
        /* Inside: a warm room behind thin curtains, or only the dark. */
        float in_ = smoothstep(.12, -.10, w.y);
        vec3 lit = LAMP * mix(.70, 1.28, in_) * (.86 + .14 * noise(w * vec2(40., 12.)));
        float drape = smoothstep(room * .34, room * .62, abs(w.x) + .010 * sin(w.y * 40.));
        lit = mix(lit, lit * vec3(.74, .60, .46) * (.86 + .14 * sin(w.x * 330.)), drape);
        /* A plant on the sill, against the light. */
        vec2 o = w - vec2(room * .20, -.070);
        float pot = box(o + vec2(0., .013), vec2(.0125 + o.y * .16, .0095));
        float turn = atan(o.x, o.y + .004), reach = length(o + vec2(0., .004));
        float leaves = max(reach - .040 * pow(abs(cos(turn * 4.2)), .55) * (1. - .22 * abs(turn)), abs(turn) - 1.35);
        lit = mix(lit, vec3(.050, .075, .022), cut(leaves));
        lit = mix(lit, vec3(.120, .044, .020), cut(pot));
        vec3 dark = vec3(.018, .026, .044) + a * .10 + s * .05 + vec3(.05, .07, .10) * smoothstep(.02, -.02, abs(w.x + w.y * .5 + .02) - .012) * dawn;
        vec3 pane = mix(dark, lit, glow);
        /* Closed shutters, when they said they would be resting. */
        vec3 board = mix(vec3(.130, .066, .034), vec3(.200, .110, .056), noise(vec2(w.x * 60., w.y * 8.))) * (a * 1.1 + s * .9);
        board *= .70 + .30 * smoothstep(.0, .22, abs(fract(w.y * 34.) - .5) * 2.);
        board *= smoothstep(.0, .004, abs(w.x));
        pane = mix(pane, board, home.z);
        /* Turned wooden bars, as the windows of old towns have. */
        float bars = abs(fract(w.x / room * 2.5 + .5) - .5) * room / 2.5;
        float bulge = .0032 + .0016 * sin(w.y * 74.) ;
        vec3 wood = vec3(.115, .056, .026) * (a * 1.4 + s * 1.1) + LAMP * glow * .035;
        pane = mix(pane, wood, max(smoothstep(px, -px, bars - bulge), cut(abs(w.y + .012) - .0038)) * (1. - home.z * .75));
        f = mix(f, pane, cut(hole));
      }
      /* The door. */
      float leaf = min(.060, half_ * .26);
      vec2 d = q - vec2(half_ * .50, .128);
      float door = box(d, vec2(leaf, .128));
      f = mix(f, trim * .86, cut(door - .014));
      vec3 panel = mix(vec3(.155, .072, .034), vec3(.240, .124, .060), noise(vec2(d.x * 50., d.y * 7. + n))) * (a * 1.05 + s * .85);
      float cross_ = min(abs(box(d - vec2(0., .054), vec2(leaf * .62, .042))), abs(box(d + vec2(0., .060), vec2(leaf * .62, .050))));
      panel *= mix(.50, 1., smoothstep(.0, .0052, cross_));
      panel += (s * .30 + a * .16) * smoothstep(.006, .0, length(d - vec2(-leaf * .70, -.012)) - .004);
      f = mix(f, panel, cut(door));
      f *= mix(.55, 1., smoothstep(-.002, .020, q.y));
      c = mix(c, f, cut(wall));
    }
    return c;
  }

  void main() {
    vec2 p = vec2(at.x * aspect, at.y);
    vec3 c;
    float place = clamp(floor(p.x / (aspect / cells)), 0., cells - 1.);
    if (p.y > GROUND) c = front(p - vec2(0., GROUND), aspect);
    else {
      /* The street: round stones still wet from the night, so every lit window lies on them too. */
      float depth = (GROUND - p.y) / GROUND;
      float far = 1. / (.16 + depth);
      vec2 g = vec2((p.x - aspect * .5) * far * 3.4, far * 5.2);
      vec2 stone = g + vec2(step(1., mod(floor(g.y * 2.2), 2.)) * .23, 0.);
      vec2 cell = fract(stone * vec2(2.2, 2.2)) - .5;
      vec2 who = floor(stone * vec2(2.2, 2.2));
      float round_ = 1. - smoothstep(.30, .52, length(cell * vec2(1., 1.08)) + .05 * hash2(who));
      vec2 tilt = cell * round_ * vec2(.030, .050) * (.4 + depth);
      vec3 seen = front(vec2(clamp(p.x + tilt.x, .001, aspect - .001), (GROUND - p.y) * 1.05 + tilt.y + .004), aspect);
      vec3 rock = mix(vec3(.120, .124, .140), vec3(.215, .212, .216), hash2(who + 3.)) * (air() * 1.2 + sun() * .9);
      rock *= mix(.22, 1., round_) * (.80 + .20 * smoothstep(.3, -.3, cell.y));
      c = mix(rock, seen, (.10 + .30 * round_) * mix(1., .55, depth));
      /* And the light of each window reaches out over them. */
      float wide = aspect / cells;
      float n = clamp(floor(p.x / wide), 0., cells - 1.);
      vec2 from = vec2(p.x - ((n + .5) * wide - wide * .5 * .44), depth);
      c += LAMP * homes[int(n)].x * exp(-pow(from.x / (.07 + .16 * depth), 2.)) * smoothstep(1.1, .0, depth) * (.05 + .16 * round_) * mix(1., .55, dawn);
      c *= mix(.62, 1., smoothstep(.0, .09, depth));
    }
    /* It carries the light of the window it stands at. */
    guestOver(p, px, 1., sun() * .9 + LAMP * homes[int(place)].x * .55, air() * 1.25, c);
    /* Eyes open wide in the dark. */
    c *= mix(2.5, 1., smoothstep(0., .42, dawn));
    /* The picture lies on the page: its corners go into the page's own dark. */
    vec2 side = smoothstep(vec2(0.), vec2(.05, .16), vec2(min(at.x, 1. - at.x), min(at.y, 1. - at.y)));
    c = mix(vec3(.0106, .0160, .0262), c, side.x * side.y);
    c = c * (1. + c * .10) / (1. + c * .34);
    gl_FragColor = vec4(pow(max(c, 0.), vec3(.82)), 1.);
  }
`;

const LIGHTS = 1.7;
const FOLLOW = 4;
const LEAN = 0.02;
const SOFT = 0.75;
/** Neighbours that belong to nobody: dark, and painted differently from the ones beside them. */
const PAINTS = [0, 1, 2, 3, 4, 5];

/** Where the sill of a house is: left of its middle, in parts of its width, and this high in the picture. */
const HALF = 0.5;
const SILL = { left: 0.31, y: 0.303, size: 0.03 };
/** And from where a bird is sent: beside whoever looks, so it is large at first. */
const COMES = { left: 0.42, y: 0.1, size: 0.1 };

export function createHousesScene(gl: Gl, width: number, height: number): HousesScene {
  const homes = Array.from({ length: MOST_HOUSES }, (_, index) => new THREE.Vector4(0, PAINTS[index % PAINTS.length], 0, 0));
  const lean = new THREE.Vector2();
  const bird = guestUniforms();
  const quad = makeQuad(gl, width, height, FRAGMENT, { homes: { value: homes }, cells: { value: ALONE }, dawn: { value: 0 }, time: { value: 0 }, px: { value: SOFT / height }, lean: { value: lean }, ...bird });
  const { uniforms } = quad;
  const flight = makeFlight(bird);
  let wanted: number[] = [];
  let ratio = width / height;
  let mean = 0;
  let houses = 0;
  let known = false;

  return {
    show(next) {
      const { cells, first } = placesFor(next.length);
      houses = next.length;
      uniforms.cells.value = cells;
      wanted = homes.map((_, place) => next[place - first]?.light ?? 0);
      homes.forEach((home, place) => { home.z = next[place - first]?.shut ? 1 : 0; });
      mean = next.length ? next.reduce((sum, house) => sum + house.light, 0) / next.length : 0;
      if (known) return;
      known = true;
      homes.forEach((home, place) => { home.x = wanted[place] ?? 0; });
      uniforms.dawn.value = mean;
    },
    send(house, atOnce = false) {
      if (house === null) { flight.gone(); return; }
      const { cells, first } = placesFor(houses);
      const wide = ratio / cells;
      const x = (first + house + HALF) * wide - wide * SILL.left;
      flight.go({ x: x - ratio * COMES.left, y: COMES.y, size: COMES.size }, { x, y: SILL.y, size: SILL.size }, atOnce);
    },
    frame(dt) {
      flight.move(dt);
      uniforms.time.value += dt;
      homes.forEach((home, place) => { home.x = damp(home.x, wanted[place] ?? 0, LIGHTS, dt); });
      uniforms.dawn.value = damp(uniforms.dawn.value, mean, LIGHTS, dt);
      lean.set(damp(lean.x, hand.x * LEAN, FOLLOW, dt), damp(lean.y, hand.y * LEAN, FOLLOW, dt));
      quad.draw();
    },
    resize(w, h) { ratio = w / h; uniforms.px.value = SOFT / h; quad.resize(w, h); },
    dispose: quad.dispose,
  };
}
