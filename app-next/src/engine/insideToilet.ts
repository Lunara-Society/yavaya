import * as THREE from 'three';
import { forge, pipe, ring, rod, standing, turned, block, type Look, type Point, type Slice } from './forge.ts';
import type { Machine } from './insideScene.ts';
import { damp } from './kit.ts';
import { beads, makeWater, swing } from './insideWater.ts';

/**
 * A toilet with its tank open. It is the old kind that most houses have, with a ball that floats at the end of an arm: water
 * comes in until the ball shuts the valve; the handle lifts the flapper; the water falls and the flapper falls after it.
 * Everything is in units of its own height, about 80 cm. x goes along the tank, y up, z towards who looks.
 */
export const TOILET_PARTS = ['shut', 'handle', 'flapper', 'seat', 'chain', 'tube', 'float', 'valve', 'bowl'] as const;
export type ToiletPart = typeof TOILET_PARTS[number];
const number = (part: ToiletPart) => TOILET_PARTS.indexOf(part) + 1;

const LOZA = { tint: [0.4, 0.383, 0.35] as Point, gloss: 0.94, metal: 0 };
const BRASS = { tint: [0.86, 0.6, 0.27] as Point, gloss: 0.8, metal: 1 };
const COPPER = { tint: [0.86, 0.42, 0.25] as Point, gloss: 0.86, metal: 1 };
const CHROME = { tint: [0.8, 0.81, 0.84] as Point, gloss: 1, metal: 1 };
const RUBBER = { tint: [0.42, 0.03, 0.022] as Point, gloss: 0.5, metal: 0 };
const of = (look: Look, part: ToiletPart) => ({ ...look, part: number(part) });

/** The tank: where its middle is, and its inside, from the bottom to where its water stops and to the mouth of the tube. */
const TANK = { z: -0.2, front: -0.092, cut: -0.124, low: 0.548, full: 0.806, mouth: 0.842, wide: 0.226, back: -0.286 };
const HOLE: Point = [0.02, 0.57, TANK.z];
const HINGE: Point = [0.078, 0.582, TANK.z];
const PIVOT: Point = [-0.165, 0.868, -0.15];
const ARM: Point = [-0.15, 0.852, -0.172];
const REACH = 0.262;
const BALL = 0.043;
const FINGER = 0.19;
const HANG: Point = [HOLE[0], 0.614, HOLE[2]];

/** How it works: how much of the tank a second falls through the hole, comes in by the valve and is lost by a flapper that does not close. */
const FLOW = { out: 0.62, into: 0.17, lost: 0.034 };
/** The flapper floats while there is water over it, and falls when there is this much. */
const FALLS = 0.1;
/** With a leak, the ball lets this much go before it opens the valve again: that is when it is heard filling by itself. */
const DROWSY = 0.16;
const LIFT = { open: 1.05, held: 0.34, leaks: 0.075 };
const PRESSED = 0.28;
/** Its arm has a stop: empty, the ball hangs, but never as low as the flapper. */
const HANGS = -0.5;
const SCREW = 0.05;

const bowl = (): THREE.BufferGeometry => {
  const outside: Slice[] = [{ y: 0, wide: 0.135, deep: 0.215, z: 0.05 }, { y: 0.03, wide: 0.138, deep: 0.22, z: 0.05 }, { y: 0.12, wide: 0.112, deep: 0.19, z: 0.05 }, { y: 0.24, wide: 0.122, deep: 0.2, z: 0.075 }, { y: 0.37, wide: 0.182, deep: 0.265, z: 0.115 }, { y: 0.455, wide: 0.216, deep: 0.302, z: 0.135 }, { y: 0.492, wide: 0.222, deep: 0.308, z: 0.137 }, { y: 0.505, wide: 0.214, deep: 0.3, z: 0.137 }];
  const inside: Slice[] = [{ y: 0.506, wide: 0.172, deep: 0.226, z: 0.17 }, { y: 0.48, wide: 0.16, deep: 0.214, z: 0.17 }, { y: 0.4, wide: 0.145, deep: 0.195, z: 0.165 }, { y: 0.3, wide: 0.1, deep: 0.13, z: 0.15 }, { y: 0.22, wide: 0.05, deep: 0.06, z: 0.13 }, { y: 0.2, wide: 0.02, deep: 0.02, z: 0.13 }];
  return standing([outside, inside], { around: 56, more: 5 });
};
const rim = (): THREE.BufferGeometry => standing([
  [{ y: 0.51, wide: 0.214, deep: 0.3, z: 0.138 }, { y: 0.52, wide: 0.222, deep: 0.308, z: 0.138 }, { y: 0.534, wide: 0.22, deep: 0.306, z: 0.138 }, { y: 0.542, wide: 0.206, deep: 0.292, z: 0.138 }],
  [{ y: 0.542, wide: 0.156, deep: 0.206, z: 0.172 }, { y: 0.532, wide: 0.142, deep: 0.192, z: 0.172 }, { y: 0.512, wide: 0.142, deep: 0.192, z: 0.172 }],
], { around: 56, more: 3, ring: true });
const slab = (y: number, wide: number, deep: number): Slice => ({ y, wide, deep, z: TANK.z, square: 7 });
const tank = (): THREE.BufferGeometry => standing([
  [slab(0.512, 0.19, 0.075), slab(0.52, 0.218, 0.094), slab(0.545, 0.234, 0.104), slab(0.7, 0.243, 0.107), slab(0.922, 0.254, 0.108), slab(0.93, 0.25, 0.105)],
  [slab(0.93, 0.238, 0.092), slab(0.9, 0.233, 0.0885), slab(0.7, 0.2235, 0.087), slab(0.57, 0.2155, 0.086), slab(0.55, 0.205, 0.078), slab(0.546, 0.17, 0.05)],
], { around: 60, more: 4 });
const lid = (): THREE.BufferGeometry => standing([[slab(0.931, 0.24, 0.096), slab(0.936, 0.262, 0.117), slab(0.955, 0.266, 0.12), slab(0.968, 0.262, 0.116), slab(0.976, 0.24, 0.096), slab(0.978, 0.1, 0.04)]], { around: 60, more: 4 });

function pieces() {
  const cast = (fill: (add: ReturnType<typeof forge>['add']) => void) => { const { add, cast: poured } = forge(); fill(add); return poured(); };
  return {
    body: cast((add) => {
      add(of(LOZA, 'bowl'), bowl(), rim());
      add({ ...LOZA, shell: true }, tank());
      // What holds the tank on the bowl, and the seat on its hinges.
      add(CHROME, ...[-0.1, 0.1].map((x) => turned([[0, 0.012], [0.011, 0.01], [0.013, 0]], [x, 0.548, TANK.z - 0.03], [0, 1, 0], 18)), ...[-0.075, 0.075].map((x) => rod([x - 0.022, 0.53, -0.055], [x + 0.022, 0.53, -0.055], 0.011)));
    }),
    lid: cast((add) => add(LOZA, lid())),
    shut: cast((add) => {
      const chrome = of(CHROME, 'shut');
      add(chrome, rod([-0.3, 0, -0.2], [-0.3, 0.15, -0.2], 0.012), turned([[0.034, 0], [0.034, 0.004], [0.02, 0.012], [0.013, 0.014]], [-0.3, 0, -0.2], [0, 1, 0], 26), turned([[0, -0.03], [0.02, -0.03], [0.023, -0.024], [0.023, 0.024], [0.02, 0.03], [0, 0.03]], [-0.3, 0.17, -0.2], [0, 1, 0], 6), rod([-0.3, 0.17, -0.2], [-0.3, 0.17, -0.15], 0.012));
      // The hose to the tank, woven in steel.
      add({ ...chrome, gloss: 0.62 }, pipe([[-0.3, 0.2, -0.2], [-0.302, 0.28, -0.2], [-0.27, 0.4, -0.2], [-0.19, 0.44, -0.2], [-0.165, 0.5, -0.2]], 0.011, { along: 46, around: 12 }));
      add(chrome, turned([[0.012, -0.018], [0.02, -0.016], [0.02, 0.016], [0.012, 0.018]], [-0.165, 0.496, -0.2], [0, 1, 0], 6));
    }),
    knob: cast((add) => add(of(CHROME, 'shut'), standing([[{ y: -0.026, wide: 0.004, deep: 0.004 }, { y: -0.022, wide: 0.011, deep: 0.007 }, { y: 0, wide: 0.0145, deep: 0.009 }, { y: 0.022, wide: 0.011, deep: 0.007 }, { y: 0.026, wide: 0.004, deep: 0.004 }]], { around: 24 }).translate(-0.3, 0.17, -0.142))),
    seat: cast((add) => add(of({ ...LOZA, tint: [0.5, 0.47, 0.42], gloss: 0.6 }, 'seat'), turned([[0.03, -0.024], [0.056, -0.024], [0.06, -0.018], [0.06, -0.006], [0.05, 0.004], [0.043, 0.006], [0.036, 0.004], [0.031, -0.004], [0.03, -0.024]], HOLE, [0, 1, 0], 44))),
    tube: cast((add) => {
      const brass = of(BRASS, 'tube');
      add(brass, turned([[0.0135, -0.29], [0.0185, -0.29], [0.0185, 0], [0.0175, 0.003], [0.0145, 0.003], [0.0135, 0], [0.0135, -0.29]], [0.098, TANK.mouth, TANK.z - 0.012], [0, 1, 0], 30), ring([0.098, TANK.mouth - 0.012, TANK.z - 0.012], 0.0185, 0.0026, { axis: [0, 1, 0], around: 30, across: 8 }), block([0.09, 0.575, TANK.z - 0.004], [0.036, 0.03, 0.05], { square: 5 }));
    }),
    flapper: cast((add) => {
      const rubber = of(RUBBER, 'flapper');
      add(rubber, turned([[0, -0.03], [0.018, -0.027], [0.03, -0.014], [0.033, 0], [0.052, 0.002], [0.054, 0.006], [0.05, 0.011], [0.036, 0.013], [0.026, 0.022], [0.012, 0.027], [0, 0.028]], [HOLE[0], HOLE[1] + 0.012, HOLE[2]], [0, 1, 0], 40), block([0.066, HOLE[1] + 0.016, HOLE[2]], [0.05, 0.008, 0.034], { square: 4 }), rod([HINGE[0], HINGE[1], HINGE[2] - 0.026], [HINGE[0], HINGE[1], HINGE[2] + 0.026], 0.0085));
      add(of(BRASS, 'flapper'), ring([HOLE[0], HOLE[1] + 0.046, HOLE[2]], 0.0075, 0.0018, { around: 20, across: 7 }));
    }),
    chain: cast((add) => add(of(CHROME, 'chain'), beads(9))),
    valve: cast((add) => {
      const brass = of(BRASS, 'valve');
      const x = -0.165;
      add(brass, rod([x, 0.53, TANK.z], [x, 0.83, TANK.z], 0.0115), turned([[0.0115, 0], [0.024, 0.002], [0.026, 0.01], [0.024, 0.018], [0.0115, 0.02]], [x, 0.548, TANK.z], [0, 1, 0], 6), turned([[0, 0], [0.017, 0.002], [0.021, 0.01], [0.021, 0.04], [0.017, 0.048], [0.008, 0.052], [0, 0.053]], [x, 0.826, TANK.z], [0, 1, 0], 30), rod([x, 0.852, TANK.z], [x + 0.012, 0.852, ARM[2] + 0.004], 0.0075));
      // A thin hose that gives the bowl back its water, through the tube.
      add(of({ ...RUBBER, tint: [0.05, 0.05, 0.055] }, 'valve'), pipe([[x + 0.018, 0.846, TANK.z - 0.01], [x + 0.06, 0.896, TANK.z - 0.03], [0.02, 0.9, TANK.z - 0.03], [0.086, 0.884, TANK.z - 0.02], [0.098, 0.836, TANK.z - 0.012]], 0.0055, { along: 44, around: 9 }));
    }),
    float: cast((add) => {
      // Built level, and turned around its hinge as the water carries it.
      add(of(BRASS, 'float'), rod([ARM[0] - 0.02, ARM[1], ARM[2]], [ARM[0] + REACH - BALL, ARM[1], ARM[2]], 0.0042), turned([[0.0042, 0], [0.0095, 0.002], [0.0095, 0.012], [0.0042, 0.014]], [ARM[0] + 0.014, ARM[1], ARM[2]], [1, 0, 0], 6));
      add(of(COPPER, 'float'), new THREE.SphereGeometry(BALL, 34, 24).translate(ARM[0] + REACH, ARM[1], ARM[2]), ring([ARM[0] + REACH, ARM[1], ARM[2]], BALL, 0.0016, { axis: [1, 0, 0], around: 40, across: 6 }));
    }),
    handle: cast((add) => {
      const chrome = of(CHROME, 'handle');
      add(chrome, rod(PIVOT, [PIVOT[0], PIVOT[1], -0.074], 0.0085), turned([[0, 0.012], [0.014, 0.011], [0.02, 0.006], [0.021, 0]], [PIVOT[0], PIVOT[1], -0.086], [0, 0, 1], 30));
      add(chrome, standing([[{ y: 0, wide: 0.009, deep: 0.005 }, { y: 0.012, wide: 0.012, deep: 0.0065 }, { y: 0.05, wide: 0.0105, deep: 0.006 }, { y: 0.078, wide: 0.0135, deep: 0.0065 }, { y: 0.088, wide: 0.007, deep: 0.004 }]], { around: 22 }).rotateZ(Math.PI / 2 + 0.12).translate(PIVOT[0], PIVOT[1], -0.071));
      add(of(BRASS, 'handle'), pipe([[PIVOT[0], PIVOT[1], PIVOT[2]], [PIVOT[0] + 0.06, PIVOT[1] + 0.012, PIVOT[2] - 0.02], [PIVOT[0] + FINGER, PIVOT[1] + 0.014, TANK.z]], 0.0045, { along: 26, around: 9 }));
    }),
  };
}

export const toilet: Machine = {
  parts: TOILET_PARTS,
  rest: { lid: 0, press: 0, supply: 1, gone: 0, high: 0, dye: 0, bowl: 0, leaks: 0, held: 0 },
  pace: { press: 11, act: 11, dye: 0.7, bowl: 0.55, gone: 3.2, lid: 3, open: 2.1, apart: 2.4 },
  whole: { at: [0, 0.5, 0], turn: 0.42, tilt: 0.16, far: 2.95 },
  apart: { at: [0, 0.79, -0.05], turn: 0.3, tilt: 0.1, far: 3.55 },
  seats: {
    shut: { at: [-0.3, 0.17, -0.17], more: [[-0.3, 0.06, -0.2], [-0.27, 0.39, -0.2]], turn: 0.5, tilt: 0.14, far: 1.5 },
    handle: { at: [-0.175, 0.868, -0.08], more: [[-0.235, 0.86, -0.07]], turn: 0.32, tilt: 0.2, far: 1.45 },
    flapper: { at: [0.02, 0.6, -0.17], turn: 0.16, tilt: 0.24, far: 1.32 },
    seat: { at: [0.02, 0.565, -0.16], turn: 0.12, tilt: 0.42, far: 1.15 },
    // It is one unit long and laid from one end to the other: these are along it.
    chain: { at: [0, 0.5, 0], more: [[0, 0.85, 0]], turn: 0.2, tilt: 0.16, far: 1.3 },
    tube: { at: [0.098, 0.8, -0.2], more: [[0.098, 0.7, -0.2]], turn: 0.1, tilt: 0.36, far: 1.3 },
    float: { at: [ARM[0] + REACH, ARM[1], ARM[2]], more: [[0, ARM[1], ARM[2]]], turn: 0.12, tilt: 0.2, far: 1.3 },
    valve: { at: [-0.165, 0.84, -0.18], more: [[-0.165, 0.68, -0.18]], turn: 0.24, tilt: 0.22, far: 1.3 },
    bowl: { at: [0, 0.47, 0.16], more: [[0, 0.3, 0.27], [0, 0.12, 0.2]], turn: 0.24, tilt: 0.92, far: 2.05 },
  },
  blade: { from: TANK.front + 0.012, to: TANK.cut, above: 0.5 },
  section: {
    at: [0, 0.72, TANK.cut], size: [0.56, 0.46],
    uniforms: { level: { value: 0.8 }, dye: { value: 0 }, stir: { value: 0 }, dry: { value: 0 } },
    glsl: /* glsl */ `
      uniform float level, dye, stir, dry;
      vec4 sectionAt(vec2 p) {
        float wide = 1. + (p.y - .725) * .20;
        vec2 q = vec2(p.x / wide, p.y);
        float outer = box(q - vec2(0., .72), vec2(.2440, .2080), .020), inner = box(q - vec2(0., .80), vec2(.2240, .254), .018);
        vec4 wall = cutWall(max(outer, -inner), vec3(.40, .365, .315));
        float top = level + (sin(p.x * 34. - time * 5.) * .0032 + sin(p.x * 21. + time * 3.6) * .0030) * stir;
        float deep = top - p.y, wet = smoothstep(.0015, -.0015, inner) * smoothstep(-.001, .001, deep);
        float folds = noise(vec2(p.x * 15. + time * .22, p.y * 9. - time * .30)) * .6 + noise(p * 34. - time * .24) * .4;
        vec3 c = mix(vec3(.030, .095, .118), vec3(.006, .026, .040), smoothstep(0., .26, deep)) * (.75 + .65 * folds);
        float a = .34 + .20 * smoothstep(0., .26, deep);
        /* Food colouring goes down in veils before it is everywhere. */
        float veil = noise(vec2(p.x * 12. + time * .1, p.y * 5. + time * .16)) * .5 + noise(vec2(p.x * 26., p.y * 11. + time * .2)) * .3;
        float inked = smoothstep(.0, .34, dye * 1.75 - length((p - vec2(-.03, top)) * vec2(1.7, 2.2)) - veil * .62 * (1.2 - dye));
        c = mix(c, vec3(.010, .030, .190) * (.7 + .8 * folds), inked); a = mix(a, .80, inked);
        /* Its skin catches the lamp. */
        c += vec3(.62, .74, .78) * smoothstep(.0055, .0, deep) * (.55 + .45 * sin(p.x * 26. + time));
        a = max(a, .85 * smoothstep(.0045, .0, deep));
        return over(wall, vec4(c, a * wet * (1. - dry)));
      }`,
  },
  shade: [[0, 0.05, 0.19, 0.27], [0, -0.2, 0.3, 0.13], [-0.3, -0.2, 0.05, 0.05]],
  make({ piece, add }) {
    const made = pieces();
    piece(made.body);
    const [top, , knob, seat, tube, flapper, chain, valve, float, handle] = [piece(made.lid), piece(made.shut, 'shut'), piece(made.knob), piece(made.seat, 'seat'), piece(made.tube, 'tube'), piece(made.flapper, 'flapper'), piece(made.chain, 'chain'), piece(made.valve, 'valve'), piece(made.float, 'float'), piece(made.handle, 'handle')];
    const skinOf = makeWater({ wide: TANK.wide * 2, deep: TANK.cut - TANK.back, square: true });
    const below = makeWater({ wide: 0.25, deep: 0.336, square: false });
    [skinOf, below].forEach(({ mesh }) => add(mesh));
    const section = toilet.section.uniforms as Record<'level' | 'dye' | 'stir' | 'dry', THREE.IUniform<number>>;

    let level = TANK.full;
    let floats = false;
    let refilling = false;
    let lift = 0;
    let stir = 0;
    let rush = 0;
    const [tip, hook] = [new THREE.Vector3(), new THREE.Vector3()];
    return (now, dt) => {
      const pressed = Math.max(now.press!, now.act!);
      const depth = TANK.full - TANK.low;
      const wanted = TANK.full + now.high! * SCREW;
      const here = now.gone! < 0.5;
      const share = (level - TANK.low) / depth;
      if (pressed > 0.35 && share > FALLS && here) floats = true;
      if (floats && share < FALLS && pressed < 0.35) floats = false;
      const open = floats ? LIFT.open : Math.max(now.held! * LIFT.held, now.leaks! * LIFT.leaks, pressed * 0.4);
      lift = damp(lift, open, floats ? 10 : 5, dt);
      const out = here ? Math.min(1, lift / LIFT.held) * FLOW.out * (open === now.leaks! * LIFT.leaks ? 0 : 1) + now.leaks! * FLOW.lost : FLOW.out;
      // The ball lets in water when it hangs, until it is where it was told to be.
      if (level < wanted - (now.leaks! > 0.5 ? DROWSY * depth : 0.004)) refilling = true;
      if (level >= wanted) refilling = false;
      const into = refilling ? FLOW.into * now.supply! : 0;
      const next = Math.max(TANK.low, Math.min(TANK.mouth + 0.002, level + (into - out * (level > TANK.low + 0.001 ? 1 : 0)) * depth * dt));
      // A first frame takes no time at all: nothing has moved in it.
      const pace = dt > 0 ? Math.abs(next - level) / dt : 0;
      stir = damp(stir, Math.min(1, pace * 9 + (into > 0 ? 0.35 : 0.06)), 4, dt);
      rush = damp(rush, floats ? 1 : 0, floats ? 7 : 1.6, dt);
      level = next;

      const far = now.apart!;
      top.makeTranslation(0, now.lid! * 0.36 + far * 0.56, -now.lid! * 0.04 * (1 - far));
      swing(knob, [-0.3, 0.17, -0.15], [0, 0, 1], (1 - now.supply!) * Math.PI * 0.5);
      seat.makeTranslation(0.02 * far, 0.06 * far, 0.12 * far);
      tube.makeTranslation(0.13 * far, 0.26 * far, 0.02 * far);
      valve.makeTranslation(-0.02 * far, 0.35 * far, 0);
      const gone = now.gone!;
      swing(flapper, HINGE, [0, 0, 1], -lift * (1 - far), [-0.05 * far - gone * 0.05, 0.2 * far + gone * 0.2, 0.12 * far + gone * 0.27]);
      // The ball rides on the water, half of it under.
      const ride = Math.max(HANGS, Math.min(0.3, Math.asin(Math.max(-1, Math.min(1, (level + 0.004 - ARM[1]) / REACH)))));
      swing(float, ARM, [0, 0, 1], ride * (1 - far), [0.13 * far, 0.37 * far, 0.02 * far]);
      swing(handle, PIVOT, [0, 0, 1], pressed * PRESSED, [-0.2 * far, -0.02 * far, 0.12 * far]);
      // The chain goes from the finger inside to the flapper, or hangs by itself when it is apart.
      tip.set(PIVOT[0] + FINGER, PIVOT[1] + 0.012, TANK.z).applyMatrix4(handle);
      hook.set(...HANG).applyMatrix4(flapper);
      const loose = gone > 0.05 || far > 0.05;
      const [from, to] = loose ? [tip.set(HANG[0] + 0.03 * far, PIVOT[1] + 0.012 + 0.18 * far, TANK.z + 0.06 * far), hook.set(HANG[0] + 0.03 * far, HANG[1] + 0.05 + 0.2 * far, TANK.z + 0.06 * far)] : [tip, hook];
      stretch(chain, from, to);

      section.level.value = level;
      section.dye.value = now.dye!;
      section.stir.value = stir;
      // Taken apart, it is dry: what is looked at then are its pieces.
      section.dry.value = Math.min(1, far * 1.6);
      skinOf.set({ x: 0, y: level, z: (TANK.cut + TANK.back) / 2, wide: 1 + (level - 0.725) * 0.2, stir, dye: now.dye!, shown: now.open! > 0.97 && far < 0.03 ? 1 : 0 }, dt);
      below.set({ x: 0, y: 0.36 + rush * 0.04, z: 0.16, wide: 1 + rush * 0.12, stir: 0.12 + rush, turning: rush, dye: now.bowl!, shown: 1 }, dt);
    };
  },
};

const UP = new THREE.Vector3(0, 1, 0);
const [along, turnTo, size, lying] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
/** Something one unit long, standing on 0, laid from one point to another. */
function stretch(own: THREE.Matrix4, from: THREE.Vector3, to: THREE.Vector3): void {
  along.copy(to).sub(from);
  const long = along.length();
  own.compose(lying.copy(from), turnTo.setFromUnitVectors(UP, along.normalize()), size.set(1, long, 1));
}
