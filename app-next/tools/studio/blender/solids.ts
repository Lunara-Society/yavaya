import { pipe, rod, turned, type Point } from '../../../src/engine/forge.ts';
import { BODY, MOUTH, WAY } from '../../../src/engine/insideTap.ts';
import type { BufferGeometry } from 'three';

/**
 * What the big camera needs and a phone does not: metal that is solid, and the hollow the water goes through, so that a cut
 * shows real walls. In each group the shapes run into each other; Blender melts them into one piece (film.py).
 */
type Solids = { /** Cast in one: its joints are rounded by the melting. */ cast: BufferGeometry[]; /** Taken out of it, on a machine. */ hollow: BufferGeometry[]; /** Where water always stands. */ wet: BufferGeometry[]; /** With sharp sides: not melted. */ sharp: BufferGeometry[] };
const up: Point = [0, 1, 0];
const ball = (at: Point, radius: number) => turned(Array.from({ length: 13 }, (_, i) => { const angle = (i / 12 - 0.5) * Math.PI; return [Math.abs(Math.cos(angle)) * radius * (i % 12 ? 1 : 0), Math.sin(angle) * radius] as const; }), at, up, 24);
const spout = WAY.map(([x, y]): Point => [x, y, 0]);
/** Where the outside of the spout ends: inside its lip, so that no edge is left. */
const inLip = spout.map((point, i): Point => (i === spout.length - 1 ? [point[0], MOUTH[1] + 0.004, 0] : point));

export const solids: Readonly<Record<string, () => Solids>> = {
  tap: () => ({
    cast: [
      turned([[0, 0.388], [0.05, 0.39], [0.092, 0.402], [0.114, 0.43], [BODY.around, 0.48], [BODY.around, 0.58], [0.114, 0.628], [0.094, 0.65], [0.086, 0.656], [0.086, 0.69], [0, 0.69]], [0, 0, 0], up, 56),
      rod([BODY.pipe + 0.07, BODY.high, 0], [-0.02, BODY.high, 0], BODY.inlet, BODY.inlet, 40),
      ball(inLip[0]!, BODY.spout), pipe(inLip, BODY.spout, { along: 60, around: 32 }), rod([MOUTH[0], MOUTH[1] + 0.003, 0], [MOUTH[0], MOUTH[1] + 0.008, 0], BODY.spout, BODY.spout, 32),
      turned([[0, -0.014], [0.06, -0.014], [0.064, -0.009], [0.064, 0.02], [0.056, 0.026], [0, 0.026]], MOUTH, up, 40),
    ],
    hollow: [
      rod([BODY.pipe, 0.5, 0], [-0.02, 0.5, 0], 0.036, 0.036, 32),
      turned([[0, 0.424], [0.066, 0.424], [0.066, 0.512], [0, 0.512]], [-0.004, 0, 0], up, 40),
      turned([[0, 0.49], [0.032, 0.49], [0.032, 0.56], [0, 0.56]], [0, 0, 0], up, 40),
      turned([[0, 0.546], [0.09, 0.546], [0.09, 0.638], [0, 0.638]], [0, 0, 0], up, 48),
      turned([[0, 0.6], [0.0315, 0.6], [0.0315, 0.72], [0, 0.72]], [0, 0, 0], up, 40),
      pipe([[0.05, 0.572, 0], ...spout.slice(1, -1), [MOUTH[0], 0.34, 0], [MOUTH[0], 0.26, 0]], BODY.bore, { along: 60, around: 28 }), ball([0.05, 0.572, 0], BODY.bore), rod([MOUTH[0], 0.262, 0], [MOUTH[0], 0.258, 0], BODY.bore, BODY.bore, 28),
    ],
    wet: [
      rod([BODY.pipe + 0.03, 0.5, 0], [-0.02, 0.5, 0], 0.0364, 0.0364, 32),
      turned([[0, 0.4236], [0.0664, 0.4236], [0.0664, 0.5124], [0, 0.5124]], [-0.004, 0, 0], up, 40),
      turned([[0, 0.49], [0.0324, 0.49], [0.0324, 0.5475], [0, 0.5475]], [0, 0, 0], up, 40),
    ],
    sharp: [turned([[0.05, -0.034], [0.074, -0.034], [0.082, -0.026], [0.082, 0.026], [0.074, 0.034], [0.05, 0.034], [0.05, -0.034]], [-0.215, BODY.high, 0], [1, 0, 0], 6)],
  }),
};
