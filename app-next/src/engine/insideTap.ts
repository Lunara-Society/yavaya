import * as THREE from 'three';
import { block, forge, pipe, ring, rod, standing, turned, type Look, type Point } from './forge.ts';
import type { Machine } from './insideScene.ts';
import { damp } from './kit.ts';
import { makeFall, swing } from './insideWater.ts';

/**
 * A tap, cut along its middle. Water comes from the left to under a hole; a stem with a rubber washer at its tip presses on the
 * hole and shuts it. When the washer is worn, water finds a way, and drops. It stands on its own pipe, as the one over a pila.
 */
export const TAP_PARTS = ['shut', 'grip', 'nut', 'stem', 'washer', 'seat', 'spout'] as const;
export type TapPart = typeof TAP_PARTS[number];
const number = (part: TapPart) => TAP_PARTS.indexOf(part) + 1;

const BRONZE = { tint: [0.84, 0.56, 0.25] as Point, gloss: 0.74, metal: 1 };
const BRASS = { tint: [0.95, 0.72, 0.36] as Point, gloss: 0.86, metal: 1 };
const STEEL = { tint: [0.6, 0.61, 0.64] as Point, gloss: 0.6, metal: 1 };
const CHROME = { tint: [0.8, 0.81, 0.84] as Point, gloss: 1, metal: 1 };
const RUBBER = { tint: [0.055, 0.056, 0.062] as Point, gloss: 0.52, metal: 0 };
const of = (look: Look, part: TapPart) => ({ ...look, part: number(part) });
const cut = (look: Look) => ({ ...look, shell: true });

/** Where its water goes, from the pipe to the spout; how wide the body is around it, and how wide the way. */
export const WAY: readonly (readonly [number, number])[] = [[0.06, 0.556], [0.15, 0.548], [0.222, 0.512], [0.254, 0.446], [0.258, 0.33]];
export const BODY = { pipe: -0.42, high: 0.5, around: 0.122, spout: 0.056, bore: 0.034, inlet: 0.058 };
export const MOUTH: Point = [0.258, 0.318, 0];
const SHUT: Point = [BODY.pipe, 0.215, 0.05];
/** How far the stem climbs when it is opened, and how many times it goes round for that. */
const THREAD = { climb: 0.052, turns: 1.25 };
/** How high each piece is taken when it is taken off, and how far when the whole tap is apart. */
const OFF = { cap: 0.34, grip: 0.3, nut: 0.27, stem: 0.24, washer: -0.075 };
const APART = { cap: 0.66, grip: 0.57, nut: 0.6, stem: 0.33, washer: 0.13, seat: 0.05 };
const GRAVITY = 4.6;
const DROP_S = Math.sqrt((2 * MOUTH[1]) / GRAVITY);

function pieces() {
  const cast = (fill: (add: ReturnType<typeof forge>['add']) => void) => { const { add, cast: poured } = forge(); fill(add); return poured(); };
  const up: Point = [0, 1, 0];
  const hex = (y: number, high: number, wide: number, hole: number) => turned([[hole, 0], [wide * 0.94, 0], [wide, 0.006], [wide, high - 0.006], [wide * 0.94, high], [hole, high], [hole, 0]], [0, y, 0], up, 6);
  return {
    body: cast((add) => {
      const shell = cut(BRONZE);
      add(shell, turned([[0, 0.388], [0.05, 0.39], [0.092, 0.402], [0.114, 0.43], [BODY.around, 0.48], [BODY.around, 0.58], [0.114, 0.628], [0.094, 0.65], [0.086, 0.656], [0.086, 0.69], [0.03, 0.69]], [0, 0, 0], up, 56));
      add(shell, rod([BODY.pipe + 0.06, BODY.high, 0], [-0.09, BODY.high, 0], BODY.inlet, BODY.inlet, 40));
      add(shell, turned([[0.05, -0.034], [0.074, -0.034], [0.082, -0.026], [0.082, 0.026], [0.074, 0.034], [0.05, 0.034]], [-0.215, BODY.high, 0], [1, 0, 0], 6));
      add(of(cut(BRONZE), 'spout'), pipe(WAY.map(([x, y]) => [x, y, 0] as Point), BODY.spout, { along: 60, around: 32 }), turned([[BODY.bore, -0.014], [0.06, -0.014], [0.064, -0.008], [0.064, 0.02], [0.056, 0.026]], MOUTH, up, 40));
      // The pipe it stands on, with its elbow.
      add(STEEL, rod([BODY.pipe, 0, 0], [BODY.pipe, 0.44, 0], 0.043, 0.043, 36), pipe([[BODY.pipe, 0.42, 0], [BODY.pipe, 0.47, 0], [BODY.pipe + 0.03, BODY.high, 0], [BODY.pipe + 0.09, BODY.high, 0]], 0.052, { along: 30, around: 30 }), turned([[0.043, -0.02], [0.06, -0.018], [0.063, -0.01], [0.063, 0.01], [0.06, 0.018], [0.043, 0.02]], [BODY.pipe, 0.42, 0], up, 36), turned([[0.05, -0.016], [0.063, -0.014], [0.063, 0.014], [0.05, 0.016]], [BODY.pipe + 0.085, BODY.high, 0], [1, 0, 0], 36));
      add(STEEL, turned([[0.085, 0], [0.085, 0.006], [0.06, 0.012], [0.05, 0.02], [0.043, 0.022]], [BODY.pipe, 0, 0], up, 40));
    }),
    shut: cast((add) => add(of(BRONZE, 'shut'), standing([[{ y: 0.15, wide: 0.044, deep: 0.044 }, { y: 0.155, wide: 0.056, deep: 0.056 }, { y: 0.215, wide: 0.066, deep: 0.066 }, { y: 0.275, wide: 0.056, deep: 0.056 }, { y: 0.28, wide: 0.044, deep: 0.044 }]], { around: 36 }).translate(BODY.pipe, 0, 0), rod([BODY.pipe, 0.215, 0.05], [BODY.pipe, 0.215, 0.092], 0.016))),
    lever: cast((add) => add(of({ ...BRASS, tint: [0.72, 0.09, 0.035], metal: 0, gloss: 0.8 }, 'shut'), block([BODY.pipe, 0.275, 0.094], [0.026, 0.15, 0.011], { square: 5 }), turned([[0, 0.008], [0.017, 0.006], [0.021, 0]], [BODY.pipe, 0.215, 0.096], [0, 0, 1], 26))),
    seat: cast((add) => add(of(BRASS, 'seat'), turned([[0.032, -0.012], [0.05, -0.012], [0.05, 0.002], [0.044, 0.008], [0.037, 0.008], [0.032, 0.002], [0.032, -0.012]], [0, 0.54, 0], up, 44))),
    washer: cast((add) => {
      add(of(RUBBER, 'washer'), turned([[0.008, 0.549], [0.04, 0.549], [0.046, 0.553], [0.047, 0.562], [0.045, 0.57], [0.008, 0.571]], [0, 0, 0], up, 44));
      add(of(BRASS, 'washer'), turned([[0, 0.541], [0.011, 0.542], [0.014, 0.546], [0.013, 0.55], [0, 0.551]], [0, 0, 0], up, 24));
    }),
    stem: cast((add) => {
      const brass = of(BRASS, 'stem');
      const threads = Array.from({ length: 9 }, (_, i) => 0.612 + i * 0.0085);
      add(brass, turned([[0, 0.572], [0.046, 0.573], [0.05, 0.578], [0.05, 0.588], [0.044, 0.594], [0.026, 0.598], [0.026, 0.608], ...threads.flatMap((y) => [[0.0355, y], [0.0355, y + 0.0032], [0.03, y + 0.0048]] as [number, number][]), [0.026, 0.69], [0.022, 0.694], [0.022, 0.87], [0.018, 0.876], [0.018, 0.926], [0, 0.927]], [0, 0, 0], up, 40));
    }),
    nut: cast((add) => add(of(CHROME, 'nut'), hex(0.672, 0.05, 0.098, 0.034), turned([[0.024, 0.722], [0.05, 0.722], [0.056, 0.728], [0.052, 0.744], [0.036, 0.762], [0.024, 0.764], [0.024, 0.722]], [0, 0, 0], up, 40))),
    grip: cast((add) => {
      const chrome = of(CHROME, 'grip');
      add(chrome, turned([[0.018, 0.876], [0.034, 0.878], [0.042, 0.89], [0.042, 0.916], [0.034, 0.93], [0.018, 0.932], [0.018, 0.876]], [0, 0, 0], up, 40));
      Array.from({ length: 4 }, (_, i) => (i * Math.PI) / 2 + 0.5).forEach((angle) => {
        const [x, z] = [Math.cos(angle), Math.sin(angle)];
        add(chrome, turned([[0, 0.034], [0.0145, 0.036], [0.0125, 0.06], [0.012, 0.1], [0.0165, 0.122], [0.019, 0.137], [0.015, 0.15], [0, 0.154]], [0, 0.904, 0], [x, 0, z], 22));
      });
    }),
    cap: cast((add) => {
      add(of(BRASS, 'grip'), turned([[0, 0.94], [0.006, 0.94], [0.006, 0.945], [0.015, 0.946], [0.017, 0.952], [0.012, 0.956], [0, 0.957]], [0, 0, 0], up, 26));
      add(of({ ...BRASS, tint: [0.03, 0.13, 0.36], metal: 0, gloss: 0.9 }, 'grip'), turned([[0.03, 0.958], [0.031, 0.964], [0.026, 0.972], [0.014, 0.977], [0, 0.978]], [0, 0, 0], up, 34), ring([0, 0.96, 0], 0.03, 0.0022, { axis: up, around: 40, across: 6 }));
    }),
  };
}

/** The same bend as the pipe around it, in straight steps short enough not to be seen. */
const BEND = 14;
const bend = new THREE.CatmullRomCurve3(WAY.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getSpacedPoints(BEND).map(({ x, y }) => `vec2(${x.toFixed(4)}, ${y.toFixed(4)})`);
export const tap: Machine = {
  parts: TAP_PARTS,
  rest: { turn: 0, supply: 1, cap: 0, grip: 0, nut: 0, stem: 0, washer: 0, worn: 0, rate: 0.8, fell: 0 },
  pace: { turn: 3.4, act: 3.4, cap: 3, grip: 3, nut: 2.4, stem: 2.6, washer: 3, open: 2.1, apart: 2.4, rate: 30, fell: 400 },
  whole: { at: [-0.05, 0.5, 0], turn: 0.34, tilt: 0.12, far: 2.75 },
  apart: { at: [-0.05, 0.84, 0], turn: 0.3, tilt: 0.1, far: 3.7 },
  seats: {
    shut: { at: SHUT, more: [[BODY.pipe, 0.32, 0.09]], turn: 0.5, tilt: 0.14, far: 1.6 },
    grip: { at: [0, 0.91, 0.03], more: [[-0.12, 0.905, 0.06], [0.12, 0.905, 0.07]], turn: 0.3, tilt: 0.3, far: 1.55 },
    nut: { at: [0, 0.71, 0.07], turn: 0.26, tilt: 0.2, far: 1.6 },
    stem: { at: [0, 0.64, 0.03], more: [[0, 0.82, 0.02]], turn: 0.22, tilt: 0.14, far: 1.35 },
    washer: { at: [0, 0.56, 0.04], turn: 0.2, tilt: 0.12, far: 1.02 },
    seat: { at: [0, 0.532, 0.03], turn: 0.16, tilt: 0.24, far: 1.02 },
    spout: { at: [0.258, 0.35, 0.03], more: [[0.24, 0.48, 0.03]], turn: 0.1, tilt: 0.1, far: 1.5 },
  },
  blade: { from: 0.135, to: 0, above: 0.3 },
  section: {
    at: [-0.05, 0.5, 0.0006], size: [0.86, 0.44],
    uniforms: { flow: { value: 0 }, supply: { value: 1 }, seep: { value: 0 }, dry: { value: 0 }, run: { value: 0 } },
    glsl: /* glsl */ `
      uniform float flow, supply, seep, dry, run;
      const vec2 bend[${BEND + 1}] = vec2[](${bend.join(', ')});
      /* How far from the middle of the spout, on which side of it, and how far along. */
      vec3 along(vec2 p) {
        vec3 best = vec3(9., 0., 0.);
        for (int i = 0; i < ${BEND}; i++) {
          vec2 a = bend[i], d = bend[i + 1] - a, q = p - a;
          float t = clamp(dot(q, d) / dot(d, d), 0., 1.), far = length(q - d * t);
          if (far < best.x) best = vec3(far, sign(d.x * q.y - d.y * q.x), (float(i) + t) / ${BEND}.);
        }
        return best;
      }
      /* The way of the water: from the left to under the hole, up through it, and to the right. */
      float wayAt(vec2 p, float bent) {
        float before = min(box(p - vec2(-.22, .5), vec2(.20, .036), .008), box(p - vec2(-.012, .468), vec2(.066, .044), .016));
        float hole = box(p - vec2(0., .525), vec2(.0320, .034), .001);
        float after = min(min(box(p - vec2(0., .592), vec2(.090, .046), .016), box(p - vec2(0., .665), vec2(.0315, .06), .001)), max(bent - .0340, .040 - p.x));
        return min(min(before, hole), after);
      }
      vec4 sectionAt(vec2 p) {
        vec3 spout = along(p);
        /* The bronze: a barrel, the pipe that comes in, and the spout. */
        float barrel = max(box(p - vec2(0., .523), vec2(.121, .135), .055), p.y - .650), neck = box(p - vec2(0., .655), vec2(.0855, .035), .004);
        float inlet = box(p - vec2(-.225, .5), vec2(.135, .0575), .004), hex = box(p - vec2(-.215, .5), vec2(.034, .080), .006);
        float outer = min(min(min(barrel, neck), min(inlet, hex)), max(spout.x - .0555, .306 - p.y));
        float way = wayAt(p, spout.x);
        vec4 wall = cutWall(max(outer, -way), vec3(.40, .245, .095));

        /* Before the hole it always presses; after it, only what is let through, or what creeps by a worn washer. */
        float bent = step(.0545, p.x), past = min(1., smoothstep(.539, .546, p.y) + bent);
        /* It runs in threads: along the pipe, up through the hole, and round the bend. */
        vec2 stream = mix(vec2(p.x, p.y), vec2(.07 + spout.z * .30, spout.x * spout.y), bent);
        float threads = noise(vec2(stream.x * 16. - run * 5., stream.y * 120. + 7.)) * .55 + noise(vec2(stream.x * 34. - run * 11., stream.y * 210.)) * .45;
        float inside = smoothstep(.0012, -.0012, way) * step(p.y, .636) * step(.312, p.y);
        float full = mix(supply, flow, past);
        /* What a worn washer lets by lies on the floor of the way, thin. */
        vec2 under = p - mix(vec2(0., .0090), vec2(.0044, .0082), bent);
        float low = smoothstep(-.0012, .0012, wayAt(under, along(under).x));
        float creep = seep * past * (1. - flow) * low;
        vec3 c = mix(vec3(.020, .090, .125), vec3(.055, .185, .230), threads * (.25 + .75 * flow));
        c += vec3(.50, .66, .72) * pow(threads, 4.) * .60 * flow + vec3(.30, .46, .52) * creep;
        c += vec3(.45, .62, .70) * smoothstep(-.0055, -.0015, way) * .34;
        float a = inside * max(full * .88, creep * .92) * (1. - dry);
        vec4 dark = vec4(vec3(.012, .010, .009), smoothstep(.0012, -.0012, way) * smoothstep(.002, -.002, outer - .002) * .55);
        return over(wall, over(vec4(c, a), dark));
      }`,
  },
  shade: [[BODY.pipe, 0, 0.11, 0.09], [0.0, 0.0, 0.26, 0.16]],
  make({ piece, add, ripple }) {
    const made = pieces();
    piece(made.body, 'spout');
    piece(made.shut, 'shut');
    const [lever, seat, washer, stem, nut, grip, cap] = [piece(made.lever), piece(made.seat, 'seat'), piece(made.washer, 'washer'), piece(made.stem, 'stem'), piece(made.nut, 'nut'), piece(made.grip, 'grip'), piece(made.cap)];
    const fall = makeFall({ from: MOUTH, wide: 0.03 });
    fall.things.forEach(add);
    const section = tap.section.uniforms as Record<'flow' | 'supply' | 'seep' | 'dry' | 'run', THREE.IUniform<number>>;
    let gathered = 0;
    let falling = -1;
    let streams = 0;
    let splashed = 0;
    let counted = 0;
    return (now, dt) => {
      const turn = Math.max(now.turn!, now.act!);
      const [far, off] = [now.apart!, Math.max(now.nut!, now.stem!)];
      const passes = Math.min(1, Math.max(turn, off)) * now.supply! * (1 - Math.min(1, far * 3));
      const angle = -turn * THREAD.turns * Math.PI * 2;
      const climb = turn * THREAD.climb;
      const lift = (name: 'cap' | 'grip' | 'nut' | 'stem') => Math.max(now[name]! * OFF[name], far * APART[name]);
      const spun = (name: 'cap' | 'grip' | 'nut' | 'stem') => angle - lift(name) * 22;
      swing(cap, [0, 0, 0], [0, 1, 0], spun('cap'), [now.cap! * 0.16, climb + Math.max(lift('cap'), lift('grip')), 0]);
      swing(grip, [0, 0, 0], [0, 1, 0], angle, [0, climb + lift('grip'), 0]);
      swing(nut, [0, 0, 0], [0, 1, 0], -lift('nut') * 22, [now.nut! * -0.17 * (1 - far), lift('nut'), 0]);
      swing(stem, [0, 0, 0], [0, 1, 0], spun('stem'), [0, climb + lift('stem'), 0]);
      // The washer goes where the stem goes, until it is taken off its tip.
      const stemUp = Math.max(now.stem! * OFF.stem, far * APART.stem);
      washer.makeTranslation(0, climb + stemUp + now.washer! * OFF.washer * (1 - far) - far * (APART.stem - APART.washer), now.washer! * 0.03);
      seat.makeTranslation(0, far * APART.seat, 0);
      swing(lever, SHUT, [0, 0, 1], (1 - now.supply!) * Math.PI * -0.5);

      section.flow.value = passes;
      section.supply.value = now.supply! > 0.02 ? 0.35 + 0.65 * now.supply! : 0;
      section.seep.value = now.worn! * now.supply!;
      section.dry.value = Math.min(1, far * 1.6);
      section.run.value = (section.run.value + dt * (0.12 + passes)) % 200;

      // A drop gathers at the mouth, lets go, and falls on the glass.
      streams = damp(streams, passes, 9, dt);
      const drips = streams < 0.04 && now.worn! * now.supply! > 0.5 && far < 0.05;
      gathered = drips ? gathered + dt * now.rate! : 0;
      if (gathered >= 1 && falling < 0) { gathered -= 1; falling = 0; }
      // And one for each that somebody counts at their own tap.
      const told = Math.round(now.fell!);
      if (told > counted) falling = 0;
      counted = told;
      if (falling >= 0) {
        falling += dt;
        if (falling >= DROP_S) { falling = -1; ripple(MOUTH[0], MOUTH[2], 1); }
      }
      splashed += dt * streams;
      if (streams > 0.2 && splashed > 0.34) { splashed = 0; ripple(MOUTH[0], MOUTH[2], 0.8); }
      fall.set({ stream: streams, drop: falling < 0 ? null : MOUTH[1] - 0.5 * GRAVITY * falling * falling, bead: drips ? Math.min(1, gathered) : 0 }, dt);
    };
  },
};
