import * as THREE from 'three';
import { block, forge, hoop, mirrored, pipe, ring, rod, skin, smooth, spring, toothed, turned, type Look, type Point, type Rib } from './forge.ts';

/**
 * The motorcycle of every street here: one cylinder, a chain on the left, a drum behind and a disc in front. It looks to the
 * left, so whoever stands before it sees the side with the chain. In metres, with the ground at zero.
 */
export const PARTS = ['chain', 'oil', 'brakes', 'air', 'plug', 'valves', 'fluid', 'tyres', 'lights'] as const;
export type Part = (typeof PARTS)[number];
export const numberOf = (part: Part): number => PARTS.indexOf(part) + 1;

export const WHEEL = { front: -0.655, rear: 0.655, high: 0.302, radius: 0.302 };
export const SPROCKET = { front: { x: 0.112, y: 0.372, radius: 0.036 }, rear: { x: WHEEL.rear, y: WHEEL.high, radius: 0.084 }, z: 0.118 };
/** The distance from one pin of the chain to the next. */
export const PITCH = 0.0127;

const of = (look: Omit<Look, 'part'>, part?: Part): Look => ({ ...look, part: part ? numberOf(part) : 0 });
const PAINT = { tint: [0.02, 0.022, 0.028] as Point, gloss: 0.97, metal: 0, painted: true };
const SATIN = { tint: [0.026, 0.027, 0.031] as Point, gloss: 0.62, metal: 0 };
/** Less than no metal is rubber: it gets its tread in the drawing (motoScene.ts). */
const RUBBER = { tint: [0.02, 0.02, 0.0215] as Point, gloss: 0.34, metal: -1 };
const GRIP = { tint: [0.013, 0.013, 0.014] as Point, gloss: 0.2, metal: 0 };
const LEATHER = { tint: [0.027, 0.024, 0.024] as Point, gloss: 0.42, metal: 0 };
const CHROME = { tint: [0.8, 0.81, 0.84] as Point, gloss: 1, metal: 1 };
const ALLOY = { tint: [0.62, 0.63, 0.66] as Point, gloss: 0.68, metal: 1 };
const CAST = { tint: [0.33, 0.335, 0.35] as Point, gloss: 0.54, metal: 1 };
const GOLD = { tint: [0.95, 0.68, 0.32] as Point, gloss: 0.8, metal: 1 };
const LENS = { tint: [0.62, 0.66, 0.72] as Point, gloss: 1, metal: 0.55 };
const RED = { tint: [0.4, 0.02, 0.014] as Point, gloss: 0.95, metal: 0 };
const AMBER = { tint: [0.62, 0.22, 0.02] as Point, gloss: 0.95, metal: 0 };
/** A small lamp seen from its side: flat where it is lit, and round behind. */
const BUD = [[0, -0.032], [0.012, -0.029], [0.021, -0.02], [0.0255, -0.006], [0.026, 0.008], [0.023, 0.017], [0.014, 0.023], [0, 0.025]] as const;
const PORCELAIN = { tint: [0.72, 0.7, 0.66] as Point, gloss: 0.8, metal: 0 };

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const both = (...shapes: THREE.BufferGeometry[]) => shapes.flatMap((shape) => [shape, mirrored(shape)]);
const rib = (x: number, y: number, wide: number, up: number, down: number, square?: number, z = 0): Rib => ({ at: [x, y, z], wide, up, down, square });
/** A round thing seen from its side: a cover, a drum, a hub. `out` is how far it stands out. */
const cover = (at: Point, radius: number, out: number, side = 1) => turned([[0, out], [radius * 0.55, out], [radius * 0.82, out * 0.94], [radius * 0.95, out * 0.72], [radius, out * 0.3], [radius, 0]], at, [0, 0, side], 40);

/** The head of the frame leans back; the engine's cylinder leans forward. */
const FORK = { low: [WHEEL.front, WHEEL.high, 0] as Point, high: [-0.372, 0.885, 0] as Point };
const onFork = (part: number, z: number): Point => [FORK.low[0] + (FORK.high[0] - FORK.low[0]) * part, FORK.low[1] + (FORK.high[1] - FORK.low[1]) * part, z];
const BARREL = { from: [-0.03, 0.435] as const, lean: 0.26 };
const upBarrel = (far: number, z = 0): Point => [BARREL.from[0] - Math.sin(BARREL.lean) * far, BARREL.from[1] + Math.cos(BARREL.lean) * far, z];

export function makeBody(): THREE.BufferGeometry {
  const { add, cast } = forge();

  // The tank, broad where the knees hold it, and what follows it to the tail.
  add(of(PAINT), skin(smooth([
    rib(-0.326, 0.806, 0.012, 0.01, 0.014), rib(-0.32, 0.806, 0.042, 0.032, 0.042), rib(-0.302, 0.808, 0.074, 0.056, 0.07), rib(-0.262, 0.812, 0.108, 0.08, 0.092, 2.6), rib(-0.19, 0.812, 0.135, 0.1, 0.106, 2.8),
    rib(-0.11, 0.804, 0.14, 0.099, 0.108, 2.9), rib(-0.03, 0.79, 0.122, 0.085, 0.098, 2.8), rib(0.04, 0.775, 0.094, 0.063, 0.078, 2.6), rib(0.085, 0.765, 0.066, 0.042, 0.05), rib(0.104, 0.761, 0.034, 0.02, 0.026), rib(0.108, 0.76, 0.01, 0.006, 0.008),
  ], 4), 44));
  add(of(CHROME), turned([[0, 0.014], [0.026, 0.014], [0.03, 0.01], [0.031, 0]], [-0.175, 0.905, 0], [0.1, 1, 0]), ring([-0.175, 0.905, 0], 0.036, 0.004, { axis: [0.1, 1, 0] }));
  add(of(PAINT), skin(smooth([rib(0.1, 0.748, 0.06, 0.012, 0.014), rib(0.112, 0.744, 0.084, 0.026, 0.034, 3), rib(0.17, 0.734, 0.106, 0.034, 0.062, 3.4), rib(0.28, 0.738, 0.112, 0.036, 0.066, 3.4), rib(0.4, 0.76, 0.104, 0.034, 0.05, 3.2), rib(0.54, 0.792, 0.084, 0.03, 0.036, 3), rib(0.66, 0.822, 0.062, 0.024, 0.027), rib(0.716, 0.835, 0.042, 0.014, 0.017), rib(0.726, 0.837, 0.014, 0.005, 0.006)], 4), 34));
  add(of(LEATHER), skin(smooth([
    rib(0.044, 0.793, 0.03, 0.008, 0.012), rib(0.056, 0.795, 0.066, 0.021, 0.026, 3), rib(0.1, 0.798, 0.1, 0.03, 0.036, 3.2), rib(0.17, 0.797, 0.117, 0.032, 0.038, 3.4), rib(0.27, 0.796, 0.125, 0.033, 0.038, 3.6), rib(0.345, 0.806, 0.121, 0.038, 0.04, 3.6),
    rib(0.4, 0.83, 0.115, 0.038, 0.044, 3.6), rib(0.5, 0.846, 0.107, 0.036, 0.04, 3.4), rib(0.585, 0.859, 0.092, 0.03, 0.034, 3.2), rib(0.622, 0.864, 0.066, 0.019, 0.022, 3), rib(0.632, 0.866, 0.03, 0.007, 0.009),
  ], 4), 36));
  add(of(CHROME), pipe([[0.4, 0.806, 0.12], [0.52, 0.842, 0.13], [0.66, 0.888, 0.106], [0.706, 0.9, 0], [0.66, 0.888, -0.106], [0.52, 0.842, -0.13], [0.4, 0.806, -0.12]], 0.0085, { along: 56, around: 8 }));

  // The frame: down from the head, under the engine, and back up to the seat.
  add(of(SATIN), pipe([[-0.35, 0.82, 0], [-0.26, 0.62, 0], [-0.212, 0.42, 0], [-0.17, 0.262, 0]], 0.0165), ...both(
    pipe([[-0.18, 0.285, 0.012], [-0.12, 0.244, 0.062], [0.03, 0.238, 0.078], [0.16, 0.262, 0.08], [0.2, 0.37, 0.078], [0.165, 0.52, 0.07], [0.1, 0.7, 0.05]], 0.013, { along: 36, around: 8 }),
    pipe([[0.18, 0.47, 0.074], [0.3, 0.6, 0.084], [0.46, 0.735, 0.082], [0.62, 0.79, 0.056]], 0.0115, { along: 24, around: 8 }),
  ), rod([-0.352, 0.77, 0], [-0.386, 0.875, 0], 0.031));
  add(of(CAST), ...both(rod([0.2, 0.368, 0.098], [WHEEL.rear + 0.03, WHEEL.high, 0.104], 0.017, 0.0145), block([WHEEL.rear + 0.012, WHEEL.high, 0.106], [0.08, 0.042, 0.02], { square: 5 })), rod([0.2, 0.368, -0.11], [0.2, 0.368, 0.11], 0.021));
  add(of(CHROME), rod([WHEEL.rear, WHEEL.high, -0.135], [WHEEL.rear, WHEEL.high, 0.145], 0.0105), rod([WHEEL.front, WHEEL.high, -0.1], [WHEEL.front, WHEEL.high, 0.1], 0.0095));
  // A thin guard over the chain, so that it is seen.
  add(of(SATIN), skin([rib(0.13, 0.446, 0.004, 0.006, 0.008, 4, 0.118), rib(0.17, 0.448, 0.018, 0.01, 0.012, 5, 0.12), rib(0.5, 0.418, 0.018, 0.01, 0.012, 5, 0.12), rib(0.66, 0.408, 0.016, 0.009, 0.01, 5, 0.12), rib(0.7, 0.4, 0.004, 0.004, 0.005, 4, 0.12)], 16));

  // Springs in gold, and what they are held by.
  const [low, high]: [Point, Point] = [[0.6, 0.372, 0.132], [0.452, 0.728, 0.118]];
  const between = (part: number): Point => [low[0] + (high[0] - low[0]) * part, low[1] + (high[1] - low[1]) * part, low[2] + (high[2] - low[2]) * part];
  add(of(GOLD), ...both(spring(between(0.2), between(0.86), 0.027, 10, 0.0055)));
  add(of(CHROME), ...both(rod(low, high, 0.0085)));
  add(of(CAST), ...both(rod(between(0.02), between(0.2), 0.021), rod(between(0.86), between(0.98), 0.027, 0.021)));

  // The fork: polished above, cast below, and the disc's caliper behind the left leg.
  add(of(CHROME), ...both(rod(onFork(0.42, 0.082), onFork(1.02, 0.082), 0.0165)));
  add(of(CAST), ...both(rod(onFork(-0.03, 0.082), onFork(0.44, 0.082), 0.0235), rod(onFork(0.43, 0.082), onFork(0.47, 0.082), 0.026)));
  add(of(SATIN), block(onFork(0.79, 0), [0.075, 0.028, 0.23], { square: 5, lean: -0.45 }), block(onFork(1, 0), [0.075, 0.026, 0.225], { square: 5, lean: -0.45 }));
  add(of(GOLD, 'brakes'), block([WHEEL.front + 0.098, WHEEL.high + 0.052, 0.073], [0.062, 0.082, 0.042], { square: 4, lean: 0.5 }));
  add(of(CHROME, 'brakes'), rod([WHEEL.front + 0.085, WHEEL.high + 0.062, 0.09], [WHEEL.front + 0.085, WHEEL.high + 0.062, 0.1], 0.013), rod([WHEEL.front + 0.112, WHEEL.high + 0.034, 0.09], [WHEEL.front + 0.112, WHEEL.high + 0.034, 0.1], 0.013));
  add(of(SATIN), pipe([[WHEEL.front + 0.11, WHEEL.high + 0.1, 0.07], [-0.5, 0.56, 0.098], [-0.42, 0.75, 0.1], [-0.36, 0.93, 0.05], [-0.315, 0.985, -0.1], [-0.31, 0.992, -0.2]], 0.0042, { along: 50, around: 6 }));

  // Mudguards.
  add(of(PAINT), hoop([WHEEL.front, WHEEL.high, 0], WHEEL.radius + 0.034, 0.18, 2.62, 0.062, { along: 48 }));
  add(of(CAST), ...both(rod([WHEEL.front + 0.02, WHEEL.high + WHEEL.radius + 0.018, 0.05], onFork(0.42, 0.078), 0.007)));
  add(of(SATIN), hoop([WHEEL.rear, WHEEL.high, 0], WHEEL.radius + 0.038, 0.1, 2.3, 0.074, { along: 54 }), ...both(rod([WHEEL.rear + 0.06, WHEEL.high + WHEEL.radius + 0.028, 0.03], [0.69, 0.81, 0.03], 0.012, 0.016)));
  add(of(ALLOY), block([WHEEL.rear + 0.342, WHEEL.high + 0.155, 0], [0.005, 0.09, 0.13], { square: 9, lean: 0.3 }));

  // The bar one steers by, with what is held, pulled and looked at.
  add(of(CHROME), pipe([[-0.215, 0.985, 0.355], [-0.262, 1.004, 0.25], [-0.31, 1, 0.14], [-0.352, 0.944, 0.06], [-0.356, 0.935, 0], [-0.352, 0.944, -0.06], [-0.31, 1, -0.14], [-0.262, 1.004, -0.25], [-0.215, 0.985, -0.355]], 0.011, { along: 72, around: 8 }));
  add(of(GRIP), ...both(rod([-0.262, 1.004, 0.25], [-0.212, 0.984, 0.362], 0.0172), rod([-0.216, 0.985, 0.355], [-0.209, 0.983, 0.369], 0.02)));
  add(of(SATIN), ...both(block([-0.276, 1.006, 0.222], [0.046, 0.04, 0.05], { square: 4 })));
  add(of(CHROME), ...both(pipe([[-0.292, 0.996, 0.215], [-0.318, 0.986, 0.25], [-0.296, 0.972, 0.33], [-0.282, 0.968, 0.372]], 0.0055, { around: 8 }), rod([-0.284, 1.012, 0.2], [-0.244, 1.142, 0.248], 0.0052)));
  add(of(SATIN), ...both(skin([rib(-0.262, 1.158, 0.022, 0.012, 0.012, 2.6, 0.27), rib(-0.25, 1.16, 0.054, 0.032, 0.032, 2.6, 0.27), rib(-0.238, 1.161, 0.059, 0.036, 0.036, 2.8, 0.27)], 28)));
  add(of(CHROME), ...both(skin([rib(-0.2385, 1.161, 0.054, 0.032, 0.032, 2.8, 0.27), rib(-0.236, 1.161, 0.052, 0.03, 0.03, 2.8, 0.27)], 28)));
  // The brake's own fluid, in its small cup by the right hand.
  add(of(CAST, 'fluid'), block([-0.292, 1.036, -0.176], [0.044, 0.034, 0.056], { square: 5 }));
  add(of(CHROME, 'fluid'), block([-0.292, 1.056, -0.176], [0.05, 0.007, 0.062], { square: 6 }));

  // The lamp, the two clocks over it, and the small lights that say where one turns.
  add(of(PAINT), turned([[0, 0.085], [0.03, 0.082], [0.062, 0.06], [0.083, 0.026], [0.09, -0.008], [0.09, -0.026]], [-0.472, 0.842, 0], [1, 0.06, 0], 44));
  add(of(CHROME), ring([-0.499, 0.8405, 0], 0.0905, 0.0068, { axis: [1, 0.06, 0] }));
  add(of(LENS, 'lights'), turned([[0, 0.024], [0.03, 0.021], [0.06, 0.012], [0.088, -0.002]], [-0.499, 0.8405, 0], [-1, -0.06, 0], 44));
  add(of(SATIN), ...both(rod([-0.402, 0.945, 0.045], [-0.38, 0.99, 0.045], 0.036, 0.04)), block([-0.42, 0.93, 0], [0.09, 0.03, 0.12], { square: 4, lean: 0.4 }));
  add(of(CHROME), ...both(ring([-0.379, 0.992, 0.045], 0.0395, 0.004, { axis: [0.44, 0.9, 0], around: 44 })));
  add(of(LENS), ...both(turned([[0, 0.003], [0.037, 0.001]], [-0.3785, 0.9925, 0.045], [0.44, 0.9, 0], 30)));
  add(of(CHROME), ...both(rod([-0.44, 0.815, 0.09], [-0.436, 0.81, 0.17], 0.005)), ...both(rod([0.655, 0.755, 0.05], [0.668, 0.75, 0.138], 0.005)));
  add(of(AMBER, 'lights'), ...both(turned(BUD, [-0.43, 0.81, 0.19], [-1, 0, 0.1], 24)), ...both(turned(BUD, [0.674, 0.75, 0.158], [1, 0, 0.1], 24)));
  add(of(RED, 'lights'), skin([rib(0.7, 0.812, 0.05, 0.022, 0.026, 3.6), rib(0.722, 0.81, 0.052, 0.024, 0.03, 3.6), rib(0.736, 0.808, 0.04, 0.016, 0.02, 3)], 24));

  // The engine: its case, the covers on both sides, and the finned barrel leaning forward.
  add(of(CAST), skin(smooth([rib(-0.206, 0.362, 0.02, 0.014, 0.016, 3), rib(-0.2, 0.362, 0.05, 0.038, 0.04, 3.4), rib(-0.182, 0.362, 0.078, 0.06, 0.068, 3.8), rib(-0.13, 0.362, 0.092, 0.076, 0.092, 4.2), rib(0.03, 0.366, 0.096, 0.08, 0.098, 4.4), rib(0.14, 0.37, 0.09, 0.074, 0.088, 4), rib(0.184, 0.37, 0.07, 0.054, 0.06, 3.6), rib(0.2, 0.37, 0.03, 0.02, 0.024, 3)], 4), 40));
  add(of(ALLOY, 'oil'), cover([-0.075, 0.356, 0.092], 0.086, 0.042), cover([-0.045, 0.356, -0.092], 0.098, 0.04, -1));
  add(of(CAST, 'oil'), ring([-0.075, 0.356, 0.134], 0.047, 0.0032, { around: 44 }), rod([-0.075, 0.356, 0.13], [-0.075, 0.356, 0.139], 0.017), ...range(6).map((i) => { const angle = (i / 6) * Math.PI * 2 + 0.3; const [x, y] = [-0.075 + Math.cos(angle) * 0.073, 0.356 + Math.sin(angle) * 0.073]; return rod([x, y, 0.118], [x, y, 0.134], 0.0055, 0.0055, 6); }));
  // Where the oil goes in, with its two wings, and where it comes out.
  add(of(GOLD, 'oil'), rod([-0.15, 0.408, 0.07], [-0.15, 0.408, 0.108], 0.0175), block([-0.15, 0.408, 0.114], [0.03, 0.009, 0.014], { square: 4, lean: 0.6 }), rod([-0.06, 0.262, 0], [-0.06, 0.244, 0], 0.013, 0.013, 6));
  add(of(CAST), cover([0.112, 0.372, 0.088], 0.05, 0.016));
  const fin = (far: number, long: number, deep: number) => { const [x, y] = upBarrel(far); return block([x, y, 0], [long, 0.0062, deep], { square: 6, lean: BARREL.lean }); };
  add(of(SATIN), rod(upBarrel(-0.01), upBarrel(0.215), 0.05, 0.05, 24));
  add(of(ALLOY), ...range(8).map((i) => fin(0.022 + i * 0.0158, 0.158 + (i % 2) * 0.004, 0.16)));
  add(of(ALLOY), ...range(4).map((i) => fin(0.154 + i * 0.0158, 0.172, 0.17)));
  add(of(ALLOY, 'valves'), (() => { const [x, y] = upBarrel(0.224); return block([x, y, 0], [0.122, 0.036, 0.104], { square: 4.5, lean: BARREL.lean }); })(), ...[-0.034, 0.034].map((z) => { const [x, y] = upBarrel(0.246); return rod([x + 0.012, y - 0.004, z], [x + 0.008, y + 0.008, z], 0.0165, 0.0165, 8); }));
  // The plug stands out on the side of the chain, under its cap, and the cable goes up under the tank.
  add(of(PORCELAIN, 'plug'), rod(upBarrel(0.176, 0.07), upBarrel(0.186, 0.108), 0.0095));
  add(of(CHROME, 'plug'), rod(upBarrel(0.174, 0.062), upBarrel(0.178, 0.078), 0.014, 0.014, 6));
  add(of(GOLD, 'plug'), rod(upBarrel(0.184, 0.1), upBarrel(0.196, 0.136), 0.0125, 0.0115), pipe([upBarrel(0.194, 0.13), [-0.135, 0.66, 0.146], [-0.17, 0.7, 0.11], [-0.18, 0.75, 0.05]], 0.0048, { around: 8, along: 28 }));
  // The air comes in through its box, behind the barrel, and through a carburettor.
  add(of(ALLOY), rod([-0.02, 0.6, 0], [0.075, 0.592, 0], 0.024, 0.027), rod([0.03, 0.555, 0], [0.03, 0.6, 0], 0.024));
  add(of(SATIN, 'air'), skin([rib(0.076, 0.602, 0.05, 0.04, 0.04, 4), rib(0.086, 0.602, 0.082, 0.062, 0.066, 5), rib(0.215, 0.602, 0.086, 0.064, 0.07, 5), rib(0.228, 0.602, 0.056, 0.044, 0.046, 4)], 28));
  add(of(ALLOY, 'air'), ...range(4).map((i) => block([0.151, 0.568 + i * 0.022, 0.087], [0.092, 0.0075, 0.008], { square: 4 })));

  // What it breathes out: round the front of the engine and back along the far side.
  add(of(CHROME), pipe([[-0.132, 0.6, -0.02], [-0.205, 0.575, -0.045], [-0.244, 0.48, -0.075], [-0.222, 0.33, -0.1], [-0.13, 0.248, -0.118], [0.06, 0.236, -0.13], [0.24, 0.262, -0.142], [0.3, 0.276, -0.146]], 0.0165, { along: 60, around: 12 }));
  add(of(CHROME), turned([[0.017, 0], [0.03, 0.025], [0.045, 0.06], [0.0465, 0.2], [0.0465, 0.4], [0.042, 0.455], [0.03, 0.47], [0.018, 0.472]], [0.29, 0.274, -0.146], [1, 0.26, -0.03], 36));
  add(of(SATIN), turned([[0.018, 0.474], [0.012, 0.44]], [0.29, 0.274, -0.146], [1, 0.26, -0.03], 20));

  // Where the feet go, what they press, and what it stands on.
  add(of(GRIP), ...both(rod([0.085, 0.262, 0.1], [0.085, 0.262, 0.205], 0.0125)), ...both(rod([0.36, 0.34, 0.1], [0.372, 0.342, 0.19], 0.0115)));
  add(of(CAST), pipe([[0.075, 0.3, 0.115], [-0.02, 0.285, 0.14], [-0.085, 0.272, 0.148]], 0.0062), pipe([[0.08, 0.285, -0.12], [-0.02, 0.262, -0.16], [-0.09, 0.262, -0.168]], 0.0068), ...both(rod([0.2, 0.4, 0.09], [0.36, 0.342, 0.112], 0.0085)));
  add(of(GRIP), rod([-0.085, 0.272, 0.132], [-0.085, 0.272, 0.176], 0.0088));
  return cast();
}

/** What it leans on when nobody rides it, hanging from the origin. */
export const STAND = { x: 0.02, y: 0.244, z: 0.085 };
export function makeStand(): THREE.BufferGeometry {
  const { add, cast } = forge();
  add(of(CAST), pipe([[0, 0, 0], [0.05, -0.12, 0.083], [0.066, -0.224, 0.133]], 0.0085), block([0.068, -0.236, 0.138], [0.052, 0.011, 0.032], { square: 5 }), rod([0, 0, -0.02], [0, 0, 0.014], 0.014));
  return cast();
}

/** A wheel standing at the origin. */
export function makeWheel(which: 'front' | 'rear'): THREE.BufferGeometry {
  const { add, cast } = forge();
  const thick = which === 'front' ? 0.0405 : 0.05;
  const middle = WHEEL.radius - thick;
  add(of(RUBBER, 'tyres'), ring([0, 0, 0], middle, thick, { around: 80, across: 16 }));
  add(of(SATIN), turned([[0.218, -0.034], [0.232, -0.036], [0.236, -0.03], [0.226, -0.022], [0.212, 0], [0.226, 0.022], [0.236, 0.03], [0.232, 0.036], [0.218, 0.034], [0.206, 0.012], [0.206, -0.012], [0.218, -0.034]], [0, 0, 0], [0, 0, 1], 72));
  // Three pairs of cast spokes, with their edges cut bright.
  range(6).forEach((i) => {
    const angle = Math.floor(i / 2) * ((Math.PI * 2) / 3) + (i % 2 ? 0.2 : -0.2);
    const spoke = (wide: number, deep: number, z = 0) => skin([rib(0.034, 0, deep, wide, wide, 5, z), rib(0.1, 0, deep * 0.85, wide * 0.78, wide * 0.78, 5, z), rib(0.216, 0, deep * 0.72, wide, wide, 5, z)], 16).rotateZ(angle);
    add(of(SATIN), spoke(0.0125, 0.016));
    add(of(ALLOY), spoke(0.0052, 0.0045, 0.0142), spoke(0.0052, 0.0045, -0.0142));
  });
  add(of(CHROME), ring([0, 0, 0.034], 0.2335, 0.0032, { around: 80, across: 5 }), ring([0, 0, -0.034], 0.2335, 0.0032, { around: 80, across: 5 }));
  add(of(CAST), turned([[0, -0.058], [0.022, -0.058], [0.036, -0.046], [0.04, -0.02], [0.04, 0.02], [0.036, 0.046], [0.022, 0.058], [0, 0.058]], [0, 0, 0], [0, 0, 1], 32));
  if (which === 'front') {
    add(of(ALLOY, 'brakes'), turned([[0.078, 0.058], [0.122, 0.058], [0.1235, 0.0605], [0.122, 0.063], [0.078, 0.063], [0.078, 0.058]], [0, 0, 0], [0, 0, 1], 72));
    add(of(SATIN, 'brakes'), ...range(6).map((i) => { const angle = (i / 6) * Math.PI * 2; return rod([Math.cos(angle) * 0.036, Math.sin(angle) * 0.036, 0.058], [Math.cos(angle + 0.24) * 0.082, Math.sin(angle + 0.24) * 0.082, 0.0605], 0.0062); }));
  } else {
    add(of(CAST, 'brakes'), turned([[0, -0.072], [0.05, -0.072], [0.07, -0.066], [0.077, -0.05], [0.077, -0.01], [0.06, 0]], [0, 0, 0], [0, 0, 1], 44));
    add(of(ALLOY, 'chain'), toothed([0, 0, SPROCKET.z], SPROCKET.rear.radius, 40, 0.0045, { hole: 0.026, holes: 6 }));
    add(of(CAST), rod([0, 0, 0.05], [0, 0, SPROCKET.z + 0.006], 0.03, 0.026, 24));
  }
  return cast();
}

export function makeFrontSprocket(): THREE.BufferGeometry {
  const { add, cast } = forge();
  add(of(ALLOY, 'chain'), toothed([0, 0, 0], SPROCKET.front.radius, 14, 0.0065, { hole: 0.01, holes: 0 }));
  return cast();
}

/** Two links, one inside the other's plates, lying along x from the pin at zero. */
export function makeLinks(): THREE.BufferGeometry {
  const { add, cast } = forge();
  const plate = (x: number, z: number) => {
    const outline = new THREE.Shape();
    const [r, waist] = [0.0056, 0.0036];
    // Round at each pin and narrower between them.
    const side = (from: number, turn: number) => [-0.9, -0.3, 0.3, 0.9].map((step) => [x + from + Math.cos(turn + step) * r, Math.sin(turn + step) * r] as const);
    const points = [...side(PITCH, 0), [x + PITCH / 2, waist] as const, ...side(0, Math.PI), [x + PITCH / 2, -waist] as const];
    points.forEach(([a, b], i) => (i ? outline.lineTo(a, b) : outline.moveTo(a, b)));
    return new THREE.ExtrudeGeometry(outline, { depth: 0.0016, bevelEnabled: false }).translate(0, 0, z - 0.0008);
  };
  add(of(GOLD, 'chain'), plate(0, 0.0074), plate(0, -0.0074));
  add(of(CAST, 'chain'), plate(PITCH, 0.0048), plate(PITCH, -0.0048), ...[0, 1].map((i) => rod([i * PITCH, 0, -0.0088], [i * PITCH, 0, 0.0088], 0.0034, 0.0034, 8)));
  return cast();
}

/** The road a chain runs: over the two wheels and back. Where it is after `far` metres, and which way it goes. `slack` hangs the lower side. */
export function chainRoad(slack: () => number) {
  const { front, rear } = SPROCKET;
  const [dx, dy] = [rear.x - front.x, rear.y - front.y];
  const apart = Math.hypot(dx, dy);
  const bearing = Math.atan2(dy, dx);
  const open = Math.acos((front.radius - rear.radius) / apart);
  const [above, below] = [bearing + open, bearing - open];
  const straight = Math.sqrt(apart * apart - (front.radius - rear.radius) ** 2);
  const [aroundFront, aroundRear] = [front.radius * (below + Math.PI * 2 - above), rear.radius * (above - below)];
  const at = (wheel: { x: number; y: number; radius: number }, angle: number) => [wheel.x + Math.cos(angle) * wheel.radius, wheel.y + Math.sin(angle) * wheel.radius] as const;
  const line = (from: readonly [number, number], to: readonly [number, number], part: number, hang: number) => ({ x: from[0] + (to[0] - from[0]) * part, y: from[1] + (to[1] - from[1]) * part - hang * Math.sin(Math.PI * part), turn: Math.atan2(to[1] - from[1] - hang * Math.PI * Math.cos(Math.PI * part), to[0] - from[0]) });
  const bend = (wheel: { x: number; y: number; radius: number }, angle: number) => { const [x, y] = at(wheel, angle); return { x, y, turn: angle + Math.PI / 2 }; };
  const long = straight * 2 + aroundFront + aroundRear;
  return {
    long,
    /** Forward over the top, around the front, back underneath, around the rear. */
    at(far: number) {
      const s = ((far % long) + long) % long;
      if (s < straight) return line(at(rear, above), at(front, above), s / straight, slack() * 0.25);
      if (s < straight + aroundFront) return bend(front, above + (s - straight) / front.radius);
      if (s < straight * 2 + aroundFront) return line(at(front, below), at(rear, below), (s - straight - aroundFront) / straight, slack());
      return bend(rear, below + (s - straight * 2 - aroundFront) / rear.radius);
    },
  };
}
