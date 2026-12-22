import { damp, hand } from './kit.ts';

/**
 * Something on a table that is turned with a finger: it follows, keeps a little of the push when it is
 * let go, and never tips over. Shared by every model that turns.
 */
export type Turnable = {
  /** A drag, in points of screen. */
  drag: (dx: number, dy: number) => void;
  /** Lets go, with the speed the finger had in points a second. */
  release: (velocity: number) => void;
};

const TURN = 0.0075;
const TILT = 0.0045;
const FRICTION = 2.8;
const FOLLOW = 14;
/** Tipping the phone looks a little around it, as if it stood there behind the glass. */
const AROUND = { turn: 0.17, tilt: 0.11 };

type Limits = { turn?: number; tilt?: number; lowest?: number; highest?: number; widest?: number };

export function makeOrbit({ turn = 0, tilt = 0.5, lowest = 0.12, highest = 1.25, widest = Infinity }: Limits = {}) {
  const goal = { turn, tilt };
  const now = { turn, tilt };
  let speed = 0;
  const hold = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
  return {
    drag(dx: number, dy: number) {
      speed = 0;
      goal.turn = hold(goal.turn + dx * TURN, turn - widest, turn + widest);
      goal.tilt = hold(goal.tilt + dy * TILT, lowest, highest);
    },
    release(velocity: number) { speed = velocity * TURN; },
    /** Sends it to an angle by itself, to show something. */
    aim(nextTurn: number, nextTilt = goal.tilt) { speed = 0; goal.turn = nextTurn; goal.tilt = nextTilt; },
    /** Moves one frame on, and says where it is. */
    step(dt: number) {
      goal.turn = hold(goal.turn + speed * dt, turn - widest, turn + widest);
      speed = damp(speed, 0, FRICTION, dt);
      now.turn = damp(now.turn, goal.turn, FOLLOW, dt);
      now.tilt = damp(now.tilt, goal.tilt, FOLLOW, dt);
      return { turn: now.turn + hand.x * AROUND.turn, tilt: hold(now.tilt + hand.y * AROUND.tilt, lowest, highest) };
    },
  };
}
