import { ease, move, stand, type Cue, type Film } from '../film.ts';

/**
 * "La gota": a tap that drips at night, once a second. The drop is the beat of the music and the reason of the film: when the
 * tap is mended there is no beat any more. 21 litres: 86,400 drops a day, 4,000 to the litre (US Geological Survey, see
 * docs/hogar/INSIDE.md); the drop on the screen does fall once a second.
 */

/** A drop touches the water at each of these; it had let go this much before. */
const FALLS_S = 0.372;
const lands = Array.from({ length: 11 }, (_, i) => 0.6 + i);

const WORN = { worn: 1, rate: 0, turn: 0 };
const OPEN = { ...WORN, open: 1 };
const SHUT = { ...OPEN, supply: 0 };
const mouth = (turn: number, far: number) => stand([0.262, 0.262, 0.02], turn, 5, far, 14, { open: 0.02, sharp: [0.274, 0.29, 0.05] });
const washer = (turn: number, tilt: number, far: number) => stand([0.012, 0.535, 0], turn, tilt, far, 14, { open: 0.012, sharp: [0.03, 0.555, 0.03] });

/** The bars of the marimba, by their number on a piano: 60 is the middle C. */
const bar = (at: number, note: number, more: Partial<Cue> = {}): Cue => ({ at, play: 'marimba', note, loud: -7, side: (note - 64) / 40, room: 0.3, hall: 0.35, ...more });
/** Beats are counted from the first drop, two for each of them. */
const beat = (count: number) => 0.6 + count / 2;
/** How a drop is heard: close by, across the room, and from inside the metal. */
const heard = (at: number): Partial<Cue> => (at < 5.5 ? { loud: 0, room: 0.6, hall: 0.35, deep: 0.8 } : at < 8.5 ? { loud: -4, room: 0.8, hall: 0.4 } : { loud: -7, size: 1.5, room: 0.9, hall: 0.2 });

const cues: Cue[] = [
  { at: 0, play: 'night', seconds: 21.8, loud: -33, room: 0 }, { at: 0, play: 'crickets', seconds: 21.8, loud: -31, side: -0.5, room: 0.2, hall: 0.8 },
  ...lands.map((at): Cue => ({ at, play: 'drip', side: 0.15, ...heard(at) })),
  // Each drop is answered; then the answers fill the time between them.
  ...[4, 6, 8, 10].map((count, i) => bar(beat(count), [60, 60, 62, 64][i]!)), ...[5, 7, 9].map((count, i) => bar(beat(count), [67, 69, 67][i]!, { loud: -11 })), bar(beat(7.5), 72, { loud: -13 }), bar(beat(9.5), 72, { loud: -12 }),
  ...[10, 11, 12, 13].flatMap((count) => [0, 0.5].map((half, i) => bar(beat(count + half), [55, 60, 64, 67, 64, 67, 72, 76][(count - 10) * 2 + i]!, { loud: -13 + (count - 10) * 1.4 }))),
  { at: beat(13.2), play: 'blade', seconds: 0.75, loud: -5, room: 0.2, hall: 0.6 }, { at: beat(13.2), play: 'swell', seconds: 1.6, note: 36, loud: -6, room: 0 },
  bar(beat(13.2), 48, { loud: -3, long: 1.6 }), ...[60, 64, 67, 74].map((note, i) => bar(beat(13.2) + i * 0.035, note, { loud: -7 })),
  // What is wrong, in the dark: the same drop, and low notes that do not resolve.
  { at: 8.6, play: 'ember', seconds: 2.5, loud: -7, room: 0.1 }, ...[[16, 45], [17.5, 48], [18, 45], [19.5, 51], [20, 44]].map(([count, note]) => bar(beat(count!), note!, { loud: -5, long: 1.5 })),
  // Piece by piece it comes apart, and each one is a note that goes up.
  ...[60, 64, 67, 72].flatMap((note, i): Cue[] => [bar(11.1 + i * 0.5, note, { loud: -4 }), bar(11.1 + i * 0.5, note + 12, { loud: -10 }), bar(11.35 + i * 0.5, [67, 72, 76, 79][i]!, { loud: -11 }), { at: 11.12 + i * 0.5, play: 'metal', pitch: [1.5, 1.05, 0.8, 1.2][i]!, loud: -13, side: [0.4, 0.1, -0.4, 0][i]!, room: 0.4, hall: 0.3 }]),
  bar(11.1, 48, { long: 1.5 }), bar(12.1, 53, { long: 1.5 }),
  { at: 13.35, play: 'metal', pitch: 0.7, loud: -17, room: 0.5 }, ...[13.1, 13.35, 13.6, 13.85].map((at, i) => bar(at, [74, 71, 67, 62][i]!, { loud: -9 - i })), bar(13.1, 43, { long: 1.6, loud: -5 }),
  ...[72, 76, 79, 84].map((note, i) => bar(14.1 + i * 0.05, note, { loud: -6, buzz: 0.05 })), bar(14.1, 55, { loud: -6, long: 1.6 }), bar(14.6, 79, { loud: -12 }), bar(14.85, 76, { loud: -12 }),
  // And together again, the other way round.
  ...[84, 79, 76, 72, 67, 64, 62, 59].map((note, i) => bar(15.1 + i * 0.2, note, { loud: -7 + i * 0.3 })), bar(15.1, 53, { long: 1.4 }), bar(15.9, 43, { long: 1.4 }),
  ...[15.45, 15.8, 16.05].map((at, i): Cue => ({ at, play: 'metal', pitch: [0.8, 1.05, 1.5][i]!, loud: -15, side: [-0.3, 0.1, 0.3][i]!, room: 0.4 })),
  { at: 16.7, play: 'seat', loud: -1, room: 0.5, hall: 0.3 }, bar(16.7, 48, { loud: -2, long: 1.7 }), bar(16.7, 60, { loud: -6 }), bar(16.7, 64, { loud: -7 }), bar(16.7, 67, { loud: -7 }),
  // Nothing. Only the night.
  { at: 17.2, play: 'crickets', seconds: 2.6, loud: -20, side: 0.4, room: 0.2, hall: 0.8 },
  { at: 19.6, play: 'roll', note: 48, seconds: 1.5, loud: -8, hall: 0.6 }, { at: 19.6, play: 'roll', note: 60, seconds: 1.5, loud: -9, side: -0.2, hall: 0.6 }, { at: 19.6, play: 'roll', note: 64, seconds: 1.5, loud: -11, side: 0.2, hall: 0.6 }, { at: 19.6, play: 'roll', note: 67, seconds: 1.5, loud: -11, side: 0.35, hall: 0.6 }, bar(21.1, 72, { loud: -8, long: 1.4 }), bar(21.1, 48, { loud: -6, long: 1.6 }),
];

export const film: Film = {
  name: 'gota', size: [1080, 1920], fps: 30,
  drips: lands.map((at) => at - FALLS_S),
  shots: [
    { name: 'mouth', stage: 'tap', seconds: 2.6, warm: 1, acts: [[-1, (s) => s.pose(WORN)]], camera: move([0, mouth(26, 1.62)], [2.6, mouth(17, 1.36), ease.even]) },
    { name: 'pool', stage: 'tap', seconds: 3, warm: 1, acts: [[-1, (s) => s.pose(WORN)]], camera: move([0, stand([0.27, -0.045, 0.048], 10, 12, 1.3, 20, { open: 0.010, sharp: [0.27, 0.0, 0.05] })], [3, stand([0.262, -0.075, 0.04], -8, 15, 1.72, 20, { open: 0.010, sharp: [0.27, 0.0, 0.05] }), ease.even]) },
    { name: 'open', stage: 'tap', seconds: 3, warm: 1, acts: [[-1, (s) => s.pose(WORN)], [1, (s) => s.pose(OPEN)]], camera: move([0, stand([-0.055, 0.47, 0], 38, 8, 4.9, 22, { open: 0.02 })], [3, stand([-0.01, 0.52, 0], 10, 7, 3.75, 22, { open: 0.02 })]) },
    { name: 'washer', stage: 'tap', seconds: 2.5, warm: 2, acts: [[-2, (s) => s.pose(OPEN)], [0.35, (s) => s.glow({ washer: 'wrong' })]], camera: move([0, washer(-14, 6, 1.75)], [2.5, washer(9, 9, 1.3), ease.glide]), dim: (t) => 1 - 0.72 * ease.glide(t / 1.1) },
    {
      name: 'apart', stage: 'tap', seconds: 4, warm: 2,
      acts: [
        [-2, (s) => { s.pose(SHUT); s.glow({ washer: 'wrong' }); }],
        [0, (s) => s.pose({ ...SHUT, cap: 1 })],
        [0.5, (s) => s.pose({ ...SHUT, cap: 1, grip: 1 })],
        [1, (s) => s.pose({ ...SHUT, cap: 1, grip: 1, nut: 1 })],
        [1.5, (s) => s.pose({ ...SHUT, cap: 1, grip: 1, nut: 1, stem: 1 })],
        [2.25, (s) => s.pose({ ...SHUT, cap: 1, grip: 1, nut: 1, stem: 1, washer: 1 })],
        // The old one is out of the picture by now (swaps).
        [2.62, (s) => s.glow({ washer: 'new' })],
        [3.05, (s) => s.pose({ ...SHUT, cap: 1, grip: 1, nut: 1, stem: 1 })],
      ],
      camera: move([0, stand([0.0, 0.78, 0], 10, 7, 4.2, 22, { open: 0.02 })], [2.1, stand([0.0, 0.88, 0], 24, 9, 4.4, 22, { open: 0.02 })], [4, stand([0.0, 0.745, 0], 6, 7, 2.5, 20, { open: 0.018 })]),
    },
    {
      name: 'back', stage: 'tap', seconds: 2, warm: 2,
      acts: [
        [-2, (s) => { s.pose({ ...SHUT, cap: 1, grip: 1, nut: 1, stem: 1 }); s.glow({ washer: 'new' }); }],
        [0, (s) => s.pose({ ...SHUT, cap: 1, grip: 1, nut: 1 })],
        [0.4, (s) => s.pose({ ...SHUT, cap: 1, grip: 1 })],
        [0.7, (s) => s.pose({ ...SHUT, cap: 1 })],
        [0.95, (s) => s.pose(SHUT)],
        [1.1, (s) => { s.pose({ worn: 0, rate: 0 }); s.glow({}); }],
      ],
      camera: move([0, stand([0.0, 0.74, 0], -4, 7, 3.4, 22, { open: 0.02 })], [2, stand([-0.055, 0.47, 0], -22, 8, 4.8, 22, { open: 0.02 })]),
    },
    { name: 'still', stage: 'tap', seconds: 2.5, warm: 1, acts: [[-1, (s) => s.pose({ worn: 0, rate: 0 })]], camera: move([0, mouth(26, 1.62)], [2.5, mouth(20, 1.45), ease.even]) },
    { name: 'name', stage: 'water', seconds: 2.2, camera: () => stand([0, 0.16, 0], 0, 8, 4.2, 24), dim: () => 0.6 },
  ],
  swaps: [{ part: 'washer', at: 13.42, until: 14.1 }],
  sign: { at: 19.6, until: 21.8, y: 0.46, wide: 0.74 },
  titles: [
    { text: '¿Lo oís?', at: 0.85, until: 2.5, y: 0.7, high: 0.072 },
    { text: 'Una gota por segundo.', at: 2.95, until: 4.05, y: 0.15, high: 0.042 },
    { text: '21 litros al día.', at: 4.1, until: 5.6, y: 0.15, high: 0.062, leaves: 'cut' },
    { text: 'Miralo por dentro.', at: 5.95, until: 7.7, y: 0.13, high: 0.05 },
    { text: 'Es el empaque.', at: 9.0, until: 11.0, y: 0.72, high: 0.058 },
    { text: 'Lo cambiás vos.', at: 11.6, until: 13.5, y: 0.13, high: 0.056 },
    { text: 'Silencio.', at: 18.0, until: 19.6, y: 0.7, high: 0.072, leaves: 'cut' },
    { text: 'Por dentro', at: 20.0, until: 21.8, y: 0.38, high: 0.034, leaves: 'cut' },
  ],
  cues,
};
