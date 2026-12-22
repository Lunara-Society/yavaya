import * as THREE from 'three';
import { block, forge, pipe, ring, rod, standing, turned, type Look, type Point, type Slice } from './forge.ts';
import type { Machine } from './insideScene.ts';
import { makeFoam, swing } from './insideWater.ts';

/**
 * A gas cylinder of 25 lb, the one of most kitchens: steel, with the gas inside as a liquid that boils; its valve; the
 * regulator that sits on it, with its little lever; and the hose to the stove. Soap on its joints tells whether it leaks. It is
 * never shown being repaired: a cylinder is not repaired at home.
 */
export const GAS_PARTS = ['cylinder', 'tare', 'valve', 'seal', 'regulator', 'lever', 'clamp', 'hose'] as const;
export type GasPart = typeof GAS_PARTS[number];
const number = (part: GasPart) => GAS_PARTS.indexOf(part) + 1;

const ENAMEL = { tint: [0.15, 0.17, 0.19] as Point, gloss: 0.72, metal: 0.35 };
const BRASS = { tint: [0.92, 0.66, 0.3] as Point, gloss: 0.82, metal: 1 };
const ZINC = { tint: [0.56, 0.575, 0.61] as Point, gloss: 0.66, metal: 1 };
const RUBBER = { tint: [0.05, 0.05, 0.056] as Point, gloss: 0.5, metal: 0 };
const HOSE = { tint: [0.3, 0.052, 0.016] as Point, gloss: 0.6, metal: 0 };
const SEAL = { tint: [0.02, 0.1, 0.3] as Point, gloss: 0.8, metal: 0 };
const of = (look: Look, part: GasPart) => ({ ...look, part: number(part) });

/** The cylinder: how wide and high its body is, how thick its steel is drawn, and where its valve and its regulator are. */
const TANK = { wide: 0.262, low: 0.055, high: 0.585, steel: 0.013 };
const TOP: Point = [0, 0.71, 0];
const NIPPLE: Point = [0.082, 0.735, 0];
const LEVER: Point = [0, 0.782, 0];
/** Filled at the plant to about four fifths: the rest is room for the gas (docs/hogar/INSIDE.md). */
const FULLEST = 0.8;
const HOSE_END: Point = [0.6, 0.42, 0.06];
const APART = { regulator: 0.3, lever: 0.43, seal: 0.15, clamp: 0.05 };
const LIFTED = 0.24;
const FOAM = { joints: [[0, 0.7, 0], [0.095, 0.735, 0]] as readonly Point[], each: 30 };

const round = (y: number, wide: number): Slice => ({ y, wide, deep: wide, square: 2 });
function pieces() {
  const cast = (fill: (add: ReturnType<typeof forge>['add']) => void) => { const { add, cast: poured } = forge(); fill(add); return poured(); };
  const up: Point = [0, 1, 0];
  const { wide, low, high, steel } = TANK;
  return {
    body: cast((add) => {
      const shell = of({ ...ENAMEL, shell: true }, 'cylinder');
      add(shell, standing([
        [round(low, 0.03), round(low + 0.006, 0.11), round(low + 0.03, 0.2), round(low + 0.075, 0.248), round(low + 0.13, wide), round(high - 0.13, wide), round(high - 0.075, 0.248), round(high - 0.03, 0.2), round(high - 0.006, 0.11), round(high, 0.03)],
        [round(high - steel, 0.028), round(high - 0.02, 0.105), round(high - 0.043, 0.19), round(high - 0.085, 0.235), round(high - 0.136, wide - steel), round(low + 0.136, wide - steel), round(low + 0.085, 0.235), round(low + 0.043, 0.19), round(low + 0.02, 0.105), round(low + steel, 0.028)],
      ], { around: 72, more: 5 }));
      // The seam where its two halves were welded, and two bands of gold.
      add(of({ ...ENAMEL, shell: true, gloss: 0.6 }, 'cylinder'), ring([0, (low + high) / 2, 0], wide, 0.0045, { axis: up, around: 90, across: 10 }));
      add(of({ ...BRASS, shell: true }, 'cylinder'), ...[0.4, 0.412].map((y) => ring([0, y, 0], wide + 0.0004, 0.0018, { axis: up, around: 90, across: 8 })));
      // The foot it stands on, open at the back.
      add(of(ENAMEL, 'cylinder'), standing([[round(0, 0.2), round(0.004, 0.204), round(0.07, 0.196), round(0.09, 0.19)], [round(0.09, 0.182), round(0.07, 0.188), round(0.004, 0.194), round(0, 0.192)]], { around: 60, ring: true }));
    }),
    // The collar that guards the valve, with a handle cut on each side. What the empty cylinder weighs is stamped on it.
    collar: cast((add) => add(of(ENAMEL, 'tare'), collar())),
    valve: cast((add) => {
      const brass = of(BRASS, 'valve');
      add(brass, turned([[0, 0.575], [0.042, 0.576], [0.045, 0.582], [0.045, 0.6], [0.036, 0.606], [0.03, 0.61], [0.03, 0.628], [0.034, 0.634], [0.036, 0.655], [0.036, 0.678], [0.033, 0.684], [0.022, 0.685], [0.022, 0.668], [0, 0.667]], [0, 0, 0], up, 44));
      add(brass, turned([[0.03, 0], [0.041, 0.002], [0.041, 0.008], [0.03, 0.01]], [0, 0.642, 0], up, 6));
    }),
    // The plastic band a full cylinder comes with from the plant.
    band: cast((add) => add(of(SEAL, 'valve'), turned([[0, 0.7], [0.03, 0.699], [0.0385, 0.692], [0.0395, 0.65], [0.0385, 0.644], [0.037, 0.65]], [0, 0, 0], up, 44), block([0.05, 0.67, 0], [0.03, 0.022, 0.006], { square: 5 }))),
    seal: cast((add) => add(of(RUBBER, 'seal'), new THREE.TorusGeometry(0.0225, 0.0055, 14, 48).rotateX(Math.PI / 2).translate(0, 0.688, 0))),
    regulator: cast((add) => {
      const zinc = of(ZINC, 'regulator');
      add(zinc, turned([[0.024, 0.656], [0.046, 0.656], [0.05, 0.661], [0.05, 0.69], [0.046, 0.7], [0.052, 0.706], [0.07, 0.712], [0.078, 0.72], [0.08, 0.736], [0.078, 0.75], [0.066, 0.758], [0.03, 0.764], [0.024, 0.772], [0.018, 0.776], [0, 0.776]], [0, 0, 0], up, 52));
      add(zinc, ...Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + 0.2).map((angle) => turned([[0, 0.004], [0.005, 0.0035], [0.006, 0]], [Math.cos(angle) * 0.066, 0.7575, Math.sin(angle) * 0.066], up, 10)));
      add(of(BRASS, 'regulator'), turned([[0, -0.01], [0.013, -0.01], [0.013, 0.004], [0.009, 0.006], ...[0.012, 0.02, 0.028, 0.036].flatMap((y) => [[0.0085, y], [0.0115, y + 0.002], [0.0085, y + 0.008]] as [number, number][]), [0.0065, 0.046], [0, 0.046]], NIPPLE, [1, 0, 0], 24));
    }),
    lever: cast((add) => add(of({ tint: [0.5, 0.04, 0.02], gloss: 0.8, metal: 0 }, 'lever'), turned([[0, 0.016], [0.019, 0.015], [0.024, 0.008], [0.024, -0.008], [0.018, -0.01]], LEVER, up, 34), block([0.034, 0.7885, 0], [0.075, 0.011, 0.021], { square: 4 }), turned([[0, 0.006], [0.0125, 0.005], [0.014, 0], [0.0125, -0.005], [0, -0.006]], [0.072, 0.7885, 0], up, 26))),
    hose: cast((add) => {
      add(of(HOSE, 'hose'), pipe([[NIPPLE[0] + 0.008, NIPPLE[1], 0], [0.16, 0.738, 0], [0.27, 0.716, 0.01], [0.36, 0.6, 0.04], [0.41, 0.42, 0.08], [0.47, 0.3, 0.1], [0.55, 0.31, 0.085], HOSE_END], 0.0152, { along: 90, around: 18 }));
      // Where the stove begins.
      add(ZINC, rod([0.62, 0, 0.03], [0.62, 0.52, 0.03], 0.016, 0.016, 20), turned([[0.04, 0], [0.04, 0.004], [0.026, 0.012], [0.016, 0.014]], [0.62, 0, 0.03], up, 26), pipe([[0.62, 0.5, 0.03], [0.618, 0.52, 0.035], [0.605, 0.525, 0.05], [0.6, 0.5, 0.06], [0.6, 0.41, 0.06]], 0.011, { along: 24, around: 12 }));
      add(of(ZINC, 'clamp'), ...band([HOSE_END[0], HOSE_END[1] + 0.004, HOSE_END[2]], up));
    }),
    clamp: cast((add) => add(of(ZINC, 'clamp'), ...band([NIPPLE[0] + 0.032, NIPPLE[1], 0], [1, 0, 0]))),
  };
}
/** A steel band around the hose, with the screw that pulls it tight. */
const band = (at: Point, axis: Point) => [
  turned([[0.0155, -0.0055], [0.0178, -0.0055], [0.0178, 0.0055], [0.0155, 0.0055], [0.0155, -0.0055]], at, axis, 36),
  block([at[0], at[1] + (axis[0] ? 0.0215 : 0), at[2] + (axis[0] ? 0 : 0.0215)], axis[0] ? [0.012, 0.009, 0.018] : [0.018, 0.012, 0.009], { square: 5 }),
  rod([at[0] - (axis[0] ? 0 : 0.016), at[1] + (axis[0] ? 0.0215 : 0), at[2] + (axis[0] ? -0.016 : 0.0215)], [at[0] + (axis[0] ? 0 : 0.016), at[1] + (axis[0] ? 0.0215 : 0), at[2] + (axis[0] ? 0.016 : 0.0215)], 0.0035, 0.0035, 10),
];

/** A round guard with a window to each side to carry it by, and open in front so the valve is reached. */
function collar(): THREE.BufferGeometry {
  const [radius, thick, low, high] = [0.158, 0.007, 0.545, 0.742];
  const long = Math.PI * 1.5;
  const [middle, tall] = [(low + high) / 2, high - low];
  const outline = new THREE.Shape();
  const [w, h, r] = [(long * radius) / 2, tall / 2, 0.034];
  outline.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h).lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
  [-0.5, 0.5].forEach((side) => {
    const [x, y, a, b] = [side * w, 0.034, 0.075, 0.024];
    outline.holes.push(new THREE.Path().moveTo(x - a + b, y - b).lineTo(x + a - b, y - b).absarc(x + a - b, y, b, -Math.PI / 2, Math.PI / 2, false).lineTo(x - a + b, y + b).absarc(x - a + b, y, b, Math.PI / 2, Math.PI * 1.5, false) as THREE.Path);
  });
  const flat = new THREE.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 2, curveSegments: 14 });
  // Cut in small pieces across, so that it can be bent round.
  const fine = split(flat, 0.02);
  fine.computeVertexNormals();
  const [place, facing] = [fine.getAttribute('position'), fine.getAttribute('normal')];
  Array.from({ length: place.count }, (_, i) => i).forEach((i) => {
    const angle = place.getX(i) / radius - Math.PI / 2;
    const [c, s, far] = [Math.cos(angle), Math.sin(angle), radius + place.getZ(i) - thick / 2];
    place.setXYZ(i, c * far, middle + place.getY(i), s * far);
    // What it faced when it was flat, bent with it.
    const [x, y, z] = [facing.getX(i), facing.getY(i), facing.getZ(i)];
    facing.setXYZ(i, z * c - x * s, y, z * s + x * c);
  });
  return fine;
}

/** The same faces, none of them wider than this across x: a flat sheet with few corners cannot be bent. */
function split(shape: THREE.BufferGeometry, widest: number): THREE.BufferGeometry {
  const at = (shape.index ? shape.toNonIndexed() : shape).getAttribute('position');
  type Corner = readonly [number, number, number];
  const corner = (i: number): Corner => [at.getX(i), at.getY(i), at.getZ(i)];
  const half = (a: Corner, b: Corner): Corner => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const cutUp = (a: Corner, b: Corner, c: Corner): Corner[] => {
    const wide = [Math.abs(a[0] - b[0]), Math.abs(b[0] - c[0]), Math.abs(c[0] - a[0])];
    const most = Math.max(...wide);
    if (most <= widest) return [a, b, c];
    // The widest side is halved, so that both neighbours of a side cut it at the same place.
    const [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][wide.indexOf(most)]! as [Corner, Corner, Corner];
    const m = half(p, q);
    return [...cutUp(p, m, r), ...cutUp(m, q, r)];
  };
  const faces = Array.from({ length: at.count / 3 }, (_, i) => cutUp(corner(i * 3), corner(i * 3 + 1), corner(i * 3 + 2))).flat(2);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(faces, 3));
}

export const gas: Machine = {
  parts: GAS_PARTS,
  rest: { fill: 0.62, flows: 1, off: 0, band: 0, soap: 0, leak: 0, hose: 0 },
  pace: { fill: 1.6, soap: 1.9, leak: 1.4, off: 2.6, open: 1.9, apart: 2.4, flows: 7 },
  whole: { at: [0.12, 0.42, 0], turn: 0.3, tilt: 0.16, far: 2.55 },
  apart: { at: [0.19, 0.56, 0], turn: 0.26, tilt: 0.13, far: 3.3 },
  seats: {
    cylinder: { at: [0, 0.32, 0.2], more: [[-0.12, 0.2, 0.2], [0.12, 0.42, 0.2]], turn: 0.24, tilt: 0.12, far: 2 },
    tare: { at: [-0.12, 0.64, 0.09], more: [[0.0, 0.62, -0.15], [-0.15, 0.7, 0]], turn: 0.75, tilt: 0.24, far: 1.35 },
    valve: { at: [0, 0.635, 0.03], turn: 0.2, tilt: 0.26, far: 1.2 },
    seal: { at: [0, 0.688, 0.02], turn: 0.2, tilt: 0.3, far: 1.05 },
    regulator: { at: [0, 0.735, 0.06], turn: 0.3, tilt: 0.3, far: 1.2 },
    lever: { at: [0.04, 0.79, 0.01], turn: 0.3, tilt: 0.42, far: 1.1 },
    clamp: { at: [0.114, 0.74, 0.015], more: [HOSE_END], turn: 0.2, tilt: 0.3, far: 1.05 },
    hose: { at: [0.38, 0.52, 0.06], more: [[0.27, 0.71, 0.01], [0.46, 0.3, 0.1]], turn: 0.1, tilt: 0.16, far: 1.7 },
  },
  blade: { from: 0.29, to: 0, above: 0.05 },
  section: {
    at: [0, 0.32, 0.0006], size: [0.56, 0.58],
    uniforms: { fill: { value: 0.6 }, boils: { value: 0 } },
    glsl: /* glsl */ `
      uniform float fill, boils;
      vec4 sectionAt(vec2 p) {
        vec2 q = p - vec2(0., ${((TANK.low + TANK.high) / 2).toFixed(4)});
        float outer = box(q, vec2(${TANK.wide.toFixed(3)}, ${((TANK.high - TANK.low) / 2).toFixed(4)}), .150), inner = outer + ${TANK.steel.toFixed(3)};
        vec4 wall = cutWall(max(outer, -inner), vec3(.150, .160, .176));
        float top = mix(${(TANK.low + TANK.steel).toFixed(3)}, ${(TANK.high - TANK.steel).toFixed(3)}, fill * ${FULLEST}) + (sin(p.x * 26. - time * 1.7) + sin(p.x * 17. + time * 1.2)) * .0014;
        float deep = top - p.y, inside = smoothstep(.0012, -.0012, inner), wet = inside * smoothstep(-.001, .001, deep);
        float folds = noise(vec2(p.x * 9. + time * .10, p.y * 12. - time * .22)) * .6 + noise(p * 26. - time * .16) * .4;
        /* A liquid as clear as water; over it, gas, which cannot be seen. While it is used, it boils a little. */
        vec3 c = mix(vec3(.074, .098, .122), vec3(.018, .027, .038), smoothstep(0., .34, deep)) * (.70 + .7 * folds);
        vec2 cell = vec2(floor(p.x * 34.), 0.); float seed = hash(cell), rise = fract(time * (.35 + seed * .3) + seed * 7.);
        vec2 bubble = vec2(fract(p.x * 34.) - .5 - sin(rise * 9. + seed * 20.) * .16, (p.y - mix(${(TANK.low + 0.03).toFixed(3)}, top, rise)) * 34.);
        c += vec3(.62, .70, .78) * boils * step(.62, seed) * smoothstep(.17, .11, length(bubble)) * smoothstep(.05, .11, length(bubble)) * step(0., deep);
        c += vec3(1., .82, .50) * smoothstep(.0060, .0, deep) * (.55 + .4 * sin(p.x * 21. + time * .8));
        float a = wet * max(.72, smoothstep(.0050, .0, deep));
        return over(wall, over(vec4(c, a), vec4(vec3(.010, .010, .012), inside * .42)));
      }`,
  },
  shade: [[0, 0, 0.26, 0.26], [0.62, 0.03, 0.05, 0.05]],
  make({ piece, add }) {
    const made = pieces();
    piece(made.body, 'cylinder');
    piece(made.collar, 'tare');
    piece(made.valve, 'valve');
    const [bandOf, seal, regulator, lever, clamp, hose] = [piece(made.band), piece(made.seal, 'seal'), piece(made.regulator, 'regulator'), piece(made.lever, 'lever'), piece(made.clamp, 'clamp'), piece(made.hose, 'hose')];
    const foam = makeFoam(FOAM.joints, FOAM.each);
    add(foam.mesh);
    const section = gas.section.uniforms as Record<'fill' | 'boils', THREE.IUniform<number>>;
    return (now, dt) => {
      const [far, off] = [now.apart!, now.off!];
      const up = Math.max(off * LIFTED, far * APART.regulator);
      const aside = off * 0.1;
      regulator.makeTranslation(aside, up, 0);
      seal.makeTranslation(0, Math.max(off * 0.02, far * APART.seal), 0);
      // Up, it lets the gas by; down and across, it is shut.
      swing(lever, LEVER, [0, 1, 0], (1 - now.flows!) * Math.PI * 0.5, [aside, Math.max(off * LIFTED, far * APART.lever), 0]);
      clamp.makeTranslation(aside + far * APART.clamp, up, 0);
      hose.makeTranslation(aside + far * 0.1, up * 0.6, 0);
      bandOf.makeTranslation(0, (1 - now.band!) * 0.3, 0);
      if (now.band! < 0.04) bandOf.makeScale(0, 0, 0);
      section.fill.value = now.fill!;
      section.boils.value = now.flows! * (1 - Math.min(1, far * 4 + off * 4));
      foam.set({ much: now.soap! * (1 - far), leak: now.leak!, at: 0 }, dt);
    };
  },
};
