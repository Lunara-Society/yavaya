import { ease, move, stand, type Film } from '../film.ts';

/**
 * The tap of the told films, seen through the kitchen window (story/films/yavaya.py): first it drips, once a second, and at the end it
 * does not any more. Two takes with no cut and no words: from the mouth of the tap to the whole of it, as the camera goes out.
 */
const FALLS_S = 0.372;
const WORN = { worn: 1, rate: 0, turn: 0 };
const mouth = (turn: number, far: number) => stand([0.262, 0.262, 0.02], turn, 5, far, 14, { open: 0.02, sharp: [0.274, 0.29, 0.05] });
const whole = (turn: number, far: number) => stand([0.03, 0.36, 0], turn, 8, far, 22, { open: 0.012 });

export const film: Film = {
  name: 'llave', size: [1080, 1920], fps: 30,
  drips: Array.from({ length: 10 }, (_, i) => 0.9 + i - FALLS_S),
  shots: [
    { name: 'drips', stage: 'tap', seconds: 10, warm: 1, acts: [[-1, (s) => s.pose(WORN)]], camera: move([0, mouth(27, 1.66)], [4.6, mouth(17, 1.40), ease.travel], [7.2, whole(16, 5.0), ease.travel], [10, whole(14, 5.0), ease.travel]) },
    { name: 'mended', stage: 'tap', seconds: 7, warm: 1, acts: [[-1, (s) => s.pose({ worn: 0, rate: 0 })]], camera: move([0, mouth(27, 1.66)], [2.8, mouth(21, 1.50), ease.travel], [5.4, whole(16, 5.0), ease.travel], [7, whole(15, 5.0), ease.travel]) },
  ],
  titles: [], cues: [],
};
