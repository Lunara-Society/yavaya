import type { Prop } from './aidProps.ts';
import { HEART, type Lit } from './people.ts';
import { grounded, stand, whereIs, type Bone, type Build, type Point, type Pose, type Reach, type Side, type Stance, type Turn } from './pose.ts';

/**
 * What the two people of "Primeros auxilios" do in each step: the postures, written down once and played by aidScene.ts.
 * Whoever needs help mostly lies along x with the head to the left; whoever helps kneels behind, looking at us. What each
 * step says, and where it comes from: docs/salud/FIRST-AID.md.
 */
export type Act =
  | 'check' | 'airway' | 'call' | 'press' | 'breathe' | 'side' | 'cough' | 'blows' | 'thrusts' | 'babyCheck' | 'babyPress' | 'babyBreathe' | 'babyThrusts' | 'babyBlows' | 'bleed' | 'band' | 'water' | 'wash' | 'wrap'
  | 'snake' | 'still' | 'headHold' | 'seizure' | 'face' | 'arms' | 'sit' | 'buoy' | 'breaker' | 'pen' | 'fever' | 'drink' | 'cool' | 'legs' | 'jar' | 'labour' | 'birth' | 'born' | 'stay';

/** One moment of an act. */
export type Moment = { patient?: Stance; helper?: Stance; /** A baby besides whoever needs help. */ child?: Stance; press?: number; droop?: number; props?: readonly Prop[] };
export type Script = {
  /** How it goes: `t` in seconds since it began; `beat` goes from 0 to 1 with each push on a chest; `air`, how full it is of somebody else's. */
  play: (t: number, beat: number, air: number) => Moment;
  lights?: readonly Lit[];
  /** Where one looks at, from which side, how high and how far. */
  view: { at: Point; turn: number; tilt: number; far: number };
  /** Nobody helps here: it is what whoever has the pain does. */
  alone?: boolean;
  /** Nobody at all: only things. */
  nobody?: boolean;
  /** Whoever needs help is a baby. */
  baby?: boolean;
  /** Whoever needs help is in the water: only what is over it is seen. */
  wet?: boolean;
  /** She is having a baby. */
  expecting?: boolean;
};

const swing = (t: number, seconds: number) => 0.5 - 0.5 * Math.cos((t / seconds) * Math.PI * 2);
const ease = (part: number) => { const p = Math.max(0, Math.min(1, part)); return p * p * (3 - 2 * p); };
const add = (a: Point, x = 0, y = 0, z = 0): Point => [a[0] + x, a[1] + y, a[2] + z];
const towards = (a: Point, b: Point, part: number): Point => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];
type Triple = [number, number, number];
const DOWN: Point = [0, -1, 0];
const UP: Point = [0, 1, 0];
const FLAT: Turn = [-90, 0, 90];

/** A large head, short arms and shorter legs. */
export const BABY: Build = { pelvis: 0.4, head: 1.72, neck: 1.1, armL: 0.8, armR: 0.8, thighL: 0.76, thighR: 0.76, handL: 1.05, handR: 1.05 };
/** A place on somebody, in the room. */
const on = (stance: Stance, bone: Bone, rest?: Point, build: Build = {}): Point => { const { x, y, z } = whereIs(stance, build, bone, rest); return [x, y, z]; };
/** The same posture with the hands where the body, once it is there, wants them. */
const holding = (pose: Pose, hands: (body: Stance) => Partial<Record<Side, Reach>>): Stance => {
  const body = grounded(stand(pose));
  return stand({ ...pose, at: [body.at.x, body.at.y, body.at.z], hands: hands(body) });
};
const MOUTH: Point = [0, 0.8, 0.135];
const BROW: Point = [0, 0.95, 0.09];
const CHIN: Point = [0, 0.752, 0.085];
const NAVEL: Point = [0, 0.225, 0.15];
const BLADES: Point = [0, 0.51, -0.165];

/** Lying on their back, the arms a little away from the body. */
const back = (more: Partial<Pose> = {}, build: Build = {}): Stance => grounded(stand({
  at: [0.2, 0.2, 0.1], lie: FLAT,
  ...more,
  bones: { collarL: [0, 0, 4], armL: [4, 0, 16], armR: [4, 0, -16], foreL: [22, 0, 0], foreR: [22, 0, 0], thighL: [0, 0, 5], thighR: [0, 0, -5], footL: [28, 12, 0], footR: [28, -12, 0], ...more.bones },
}, build), build);
const LYING = back();
const LYING_BABY = back({ at: [0, 0.1, 0], bones: { neck: [0, 0, 0], head: [0, 0, 0], armL: [-20, 0, 50], armR: [-20, 0, -50], foreL: [-30, 0, 0], foreR: [-30, 0, 0], thighL: [-46, 0, 26], thighR: [-46, 0, -26], shinL: [70, 0, 0], shinR: [70, 0, 0] } }, BABY);
const TIPPED = back({ bones: { neck: [-14, 0, 0], head: [-20, 0, 0] } });

/** Kneeling and leaning over. `lean` is how far the back goes forward. */
const knees = (x: number, z: number, lean: number, more: Partial<Pose> = {}): Pose => ({
  at: [x, 0.6, z],
  ...more,
  bones: {
    pelvis: [lean * 0.5, 0, 0], belly: [lean * 0.25, 0, 0], chest: [lean * 0.25, 0, 0], neck: [-6, 0, 0], head: [-4, 0, 0],
    thighL: [-lean * 0.5 - 8, 0, 9], thighR: [-lean * 0.5 - 8, 0, -9], shinL: [98, 0, 0], shinR: [98, 0, 0], footL: [66, 0, 0], footR: [66, 0, 0], ...more.bones,
  },
});
/** Sitting on their own heels. */
const heels = (x: number, z: number, lean: number, more: Partial<Pose> = {}): Pose => knees(x, z, lean, { ...more, bones: { thighL: [-lean * 0.5 - 74, 0, 12], thighR: [-lean * 0.5 - 74, 0, -12], shinL: [152, 0, 0], shinR: [152, 0, 0], footL: [58, 0, 0], footR: [58, 0, 0], ...more.bones } });
/** Standing, looking to one side. */
const feet = (x: number, z: number, yaw: number, more: Partial<Pose> = {}): Pose => ({ at: [x, 1, z], lie: [0, yaw, 0], ...more });
/** From somebody's own left, up and front to the room, when they look to one side. */
const from = (yaw: number, [ox, , oz]: Point) => ([x, y, z]: Point): Point => {
  const a = (yaw * Math.PI) / 180;
  return [ox + x * Math.cos(a) + z * Math.sin(a), y, oz - x * Math.sin(a) + z * Math.cos(a)];
};
/** Sitting on the ground, leaning back, with the knees up. */
const sitting = (x: number, z: number, yaw: number, more: Partial<Pose> = {}): Pose => {
  const own = from(yaw, [x, 0, z]);
  const knee = from(yaw, [0, 0, 0])([0, 0.7, 0.7]);
  return {
    at: [x, 0.12, z], lie: [0, yaw, 0], ...more,
    bones: { pelvis: [-26, 0, 0], belly: [5, 0, 0], chest: [9, 0, 0], neck: [8, 0, 0], head: [6, 0, 0], armL: [-6, 0, 6], armR: [-6, 0, -6], ...more.bones },
    feet: { L: { at: own([0.15, 0.085, 0.6]), bend: knee, point: own([0, 0, 1]).map((v, i) => v - own([0, 0, 0])[i]!) as unknown as Point }, R: { at: own([-0.15, 0.085, 0.66]), bend: knee, point: own([0, 0, 1]).map((v, i) => v - own([0, 0, 0])[i]!) as unknown as Point } },
  };
};

/** How deep a chest goes in: 5 centimetres, in measures of the body. */
const DEEP = 0.057;
const push = (beat: number) => { const up = 0.5 - 0.5 * Math.cos(beat * Math.PI * 2); return up * up * (3 - 2 * up); };
const heart = on(LYING, 'chest', HEART);

/** A hand on the brow and two fingers under the chin. */
const opening = (body: Stance, near: number): Partial<Record<Side, Reach>> => ({
  R: { at: add(on(body, 'head', BROW), 0.02, 0.05, -0.1), bend: [-1, 0.2, -0.5], point: [-0.3, -0.3, 1], palm: DOWN },
  L: { at: add(on(body, 'head', CHIN), 0.17, -0.005, -near), bend: [1, 0.2, -0.4], point: [-1, 0.02, near * 3], palm: UP },
});
/** How long each one takes, for who counts them. */
const BLOW_S = 1.15;
const THRUST_S = 1.3;
export const EACH_S: Partial<Record<Act, number>> = { blows: BLOW_S, babyBlows: BLOW_S, thrusts: THRUST_S, babyThrusts: THRUST_S };
/** A blow or a pull: it draws back slowly and comes in fast. 0 is there, 1 is away. */
const strike = (t: number, seconds: number) => { const p = (t / seconds) % 1; return p < 0.55 ? ease(p / 0.55) : p < 0.68 ? 1 - ease((p - 0.55) / 0.13) : 0; };

const HURT = (zone: number, at?: Point, more: Partial<Lit> = {}): Lit => ({ zone, at, red: 0.95, ...more });
const CALM = (zone: number, at?: Point, more: Partial<Lit> = {}): Lit => ({ zone, at, red: 0, strong: 0.65, ...more });
const COLD = (zone: number, at?: Point, more: Partial<Lit> = {}): Lit => ({ zone, at, red: -1, strong: 0.8, ...more });

/** Both hands around a baby's chest, the thumbs on the middle of it. */
const aroundChest = (down: number): Moment => {
  const chest = on(LYING_BABY, 'chest', [0, 0.44, 0.02], BABY);
  return { patient: LYING_BABY, press: down * 0.8, helper: holding(heels(0.56, 0, 62 + down * 2, { lie: [0, -90, 0] }), () => ({
    L: { at: add(chest, 0.15, 0.03 - down * 0.012, 0.085), bend: [0.4, 0.1, 1], point: [-1, -0.28, -0.12], palm: [-0.15, 0.1, -1], fist: 26 }, R: { at: add(chest, 0.15, 0.03 - down * 0.012, -0.085), bend: [0.4, 0.1, -1], point: [-1, -0.28, 0.12], palm: [-0.15, 0.1, 1], fist: 26 },
  })) };
};

const WOUND: Point = [0.14, -0.27, 0.085];
/** Pressing with both hands on a leg that bleeds. */
const onWound = (t: number): Stance => {
  const wound = add(on(LYING, 'thighL', WOUND), 0, 0.03 - swing(t, 1.8) * 0.006, -0.05);
  return holding(knees(wound[0], wound[2] - 0.4, 58), () => ({
    L: { at: add(wound, 0.012, 0.03), bend: [1, 0, -0.4], point: [-0.45, -0.18, 1], palm: DOWN }, R: { at: add(wound, -0.012), bend: [-1, 0, -0.4], point: [0.3, -0.1, 1], palm: DOWN },
  }));
};

/** An arm held out, for the water to run over it. */
const armOut = (yaw: number) => {
  const own = from(yaw, [0, 0, 0]);
  return holding(feet(0, 0, yaw, { bones: { neck: [16, 10, 0], head: [12, 8, 0], armR: [0, 0, 3], belly: [3, 0, 0] } }), () => ({ L: { at: own([0.2, 1.36, 0.46]), bend: own([0.6, -1, 0]), point: own([-0.1, -0.05, 1]), palm: own([0.25, -1, 0]) } }));
};
const HELD_OUT = armOut(28);
const FOREARM: Point = [0.28, 0.27, 0.03];
const underWater = (extra: readonly Prop[] = []): Moment => {
  const spot = on(HELD_OUT, 'foreL', FOREARM);
  return { patient: HELD_OUT, props: [{ what: 'stream', at: add(spot, 0, 0.02), to: add(spot, 0, 0.95) }, { what: 'stream', at: [spot[0], 0, spot[2] + 0.01], to: add(spot, 0.004, -0.03, 0.01) }, ...extra] };
};

const SEAT_YAW = 38;
const seated = (hand: boolean): Stance => holding(sitting(0, -0.1, SEAT_YAW), (body) => {
  const own = from(SEAT_YAW, [0, 0, 0]);
  const chest = on(body, 'chest', [0.03, 0.47, 0.13]);
  const knee = on(body, 'shinL');
  return {
    ...(hand ? { R: { at: add(chest, ...(own([-0.09, -0.05, 0.05]) as Triple)), bend: own([-1, -0.5, 0]), point: own([1, 0.35, 0.1]), palm: own([0.2, 0.1, -1]) } } : { R: { at: add(on(body, 'shinR'), 0, 0.09, 0), bend: own([-1, 0, -0.2]), point: own([0, -0.6, 1]), palm: own([0, -1, -0.5]) } }),
    L: { at: add(knee, 0, 0.09, 0), bend: own([1, 0, -0.2]), point: own([0, -0.6, 1]), palm: own([0, -1, -0.5]) },
  };
});
const SEATED = seated(false);
const HOLDS_CHEST = seated(true);
/** Kneeling at the left of whoever sits. */
const BESIDE = from(SEAT_YAW, [0, 0, -0.1])([0.6, 0, 0.16]);
/** Next to whoever sits, with a hand on their shoulder. */
const beside = (): Stance => holding(knees(BESIDE[0], BESIDE[2], 16, { lie: [0, SEAT_YAW - 100, 0] }), () => ({ R: { at: add(on(SEATED, 'collarL', [0.19, 0.62, 0]), 0.09, 0.07, 0.04), bend: [0.4, 0, 1], point: [-1, -0.25, -0.2], palm: DOWN } }));
const WALL: Prop = { what: 'wall', at: from(SEAT_YAW, [0, 0, -0.1])([0, 0, -0.44]), front: from(SEAT_YAW, [0, 0, 0])([1, 0, 0]) };

/** On their side, looking at us: the arm below stretched out, the hand above under the cheek, the knee above bent in front. */
const ON_SIDE = grounded(stand({
  at: [0.15, 0.2, -0.05], lie: [14, 0, 90],
  bones: { neck: [-12, 0, 0], head: [-16, 0, 4], thighR: [-8, 0, 0], shinR: [14, 0, 0], footR: [30, 0, 0], footL: [20, 0, 0] },
  hands: { R: { at: [-0.62, 0.05, 0.36], bend: [0.2, 0, 1], point: [-1, 0, 0.25], palm: UP }, L: { at: [-0.5, 0.13, 0.2], bend: [0.5, 0.5, 1], point: [-1, -0.05, -0.05], palm: DOWN } },
  feet: { L: { at: [0.62, 0.06, 0.34], bend: [-0.5, 0.1, 1], point: [0.5, 0, 0.7], palm: [0.2, -1, 0] } },
}));

/** Whoever helps, up on a wharf, over the water. */
const WHARF = 0.3;
const raised = (stance: Stance, by: number): Stance => ({ ...stance, at: stance.at.clone().setY(stance.at.y + by) });

const SUGARS = 6;
const ALL_S = 3.6;
const SPOON_S = 0.7;
/** Where each spoonful is put down: around the jar, in front of it. */
const SPOONS: readonly Point[] = Array.from({ length: SUGARS + 1 }, (_, i) => { const a = -1.16 + (i / SUGARS) * 2.32 + (i === SUGARS ? 0.14 : 0); return [Math.sin(a) * 0.48, 0, Math.cos(a) * 0.4]; });

export const SCRIPTS: Record<Act, Script> = {
  check: {
    play: (t) => {
      const shake = Math.sin(t * 9) * 0.012 * swing(t, 2.4);
      const [near, far] = [on(LYING, 'collarL', [0.17, 0.62, 0.05]), on(LYING, 'collarR', [-0.17, 0.62, 0.05])];
      return { patient: LYING, helper: holding(knees(near[0] - 0.02, -0.5, 52), () => ({
        R: { at: add(near, -0.06, 0.06 + shake, -0.08), bend: [-1, 0, -0.5], point: [0.1, -0.5, 1], palm: DOWN }, L: { at: add(far, 0.06, 0.09 + shake, -0.12), bend: [1, 0.2, -0.5], point: [-0.35, -0.5, 1], palm: DOWN } })) };
    },
    view: { at: [-0.12, 0.5, -0.15], turn: 0.32, tilt: 0.24, far: 3.9 },
  },
  airway: {
    play: () => { const chin = on(TIPPED, 'head', CHIN); return { patient: TIPPED, helper: holding(knees(chin[0] + 0.08, -0.52, 78, { bones: { neck: [4, 36, 0], head: [2, 30, 0] } }), () => opening(TIPPED, 0.05)) }; },
    lights: [CALM(3, [0, 0.74, 0.06])],
    view: { at: [-0.36, 0.34, -0.1], turn: 0.3, tilt: 0.28, far: 2.7 },
  },
  call: {
    play: () => {
      const shoulder = on(LYING, 'collarL', [0.17, 0.62, 0.05]);
      const own: Pose = knees(shoulder[0] + 0.05, -0.55, 14, { bones: { neck: [6, 0, -8], head: [6, 0, -6] } });
      const helper = holding(own, (body) => ({ R: { at: add(on(body, 'head', [-0.115, 0.83, 0.02]), -0.075, -0.12, 0.05), bend: [-1, -0.7, 0.2], point: [0.2, 1, -0.05], palm: [1, -0.15, -0.35], fist: 34 }, L: { at: add(shoulder, 0.03, 0.08, -0.08), bend: [1, 0, -0.4], point: [-0.1, -0.4, 1], palm: DOWN } }));
      return { patient: LYING, helper, props: [{ what: 'phone', at: towards(on(helper, 'head', [-0.115, 0.83, 0.02]), on(helper, 'fingersR'), 0.45), up: [0.2, 1, -0.12], front: [1, -0.15, -0.1] }] };
    },
    view: { at: [-0.1, 0.68, -0.25], turn: 0.3, tilt: 0.18, far: 3.9 },
  },
  press: {
    play: (_, beat) => {
      const down = push(beat);
      const wrist = add(heart, 0, 0.052 - down * DEEP, -0.05);
      return { patient: LYING, press: down, helper: holding(knees(heart[0], heart[2] - 0.5, 58 + down * 7), () => ({
        L: { at: add(wrist, 0.012, 0.03), bend: [1, 0, -0.4], point: [-0.45, -0.18, 1], palm: DOWN }, R: { at: add(wrist, -0.012), bend: [-1, 0, -0.4], point: [0.3, -0.1, 1], palm: DOWN } })) };
    },
    lights: [HURT(4, HEART, { reach: 0.8 })],
    view: { at: [heart[0] + 0.02, 0.5, -0.12], turn: 0.42, tilt: 0.24, far: 3.45 },
  },
  breathe: {
    play: (_t, _beat, air) => {
      const mouth = on(TIPPED, 'head', MOUTH);
      return { patient: TIPPED, press: -air, helper: holding(knees(mouth[0] - 0.1, -0.52, 108, { bones: { neck: [26, 0, 0], head: [20, 0, 0] } }), () => opening(TIPPED, 0.08)) };
    },
    lights: [CALM(4, [0, 0.46, 0.1], { reach: 1.2 })],
    view: { at: [-0.3, 0.3, -0.05], turn: 0.5, tilt: 0.24, far: 2.9 },
  },
  side: {
    play: () => ({ patient: ON_SIDE, helper: holding(knees(-0.05, -0.62, 34), () => ({ R: { at: add(on(ON_SIDE, 'collarL', [0.17, 0.6, 0]), 0, 0.05, -0.1), bend: [-1, 0.2, -0.4], point: [-0.1, -0.35, 1], palm: DOWN }, L: { at: add(on(ON_SIDE, 'pelvis', [0.14, 0.06, 0]), 0, 0.05, -0.1), bend: [1, 0.2, -0.4], point: [0.05, -0.35, 1], palm: DOWN } })) }),
    lights: [CALM(2, MOUTH, { strong: 0.45 })],
    view: { at: [0.04, 0.46, -0.05], turn: 0.18, tilt: 0.34, far: 4.3 },
  },
  cough: {
    alone: true,
    play: (t) => {
      const c = strike(t, 0.9) * swing(t, 3.6);
      return { patient: holding(feet(0, 0, 24, { bones: { belly: [8 + c * 7, 0, 0], chest: [10 + c * 8, 0, 0], neck: [8 + c * 4, 0, 0], head: [4, 0, 0] } }), (body) => {
        const own = from(24, [0, 0, 0]);
        return { R: { at: add(on(body, 'head', MOUTH), ...(own([-0.04, -0.1, 0.09]) as Triple)), bend: own([-1, -0.6, 0.3]), point: own([0.4, 1, -0.2]), palm: own([0.35, -0.1, -1]), fist: 95 }, L: { at: add(on(body, 'chest', [0.03, 0.5, 0.13]), ...(own([0.12, -0.08, 0.05]) as Triple)), bend: own([1, -0.8, 0]), point: own([-1, 0.5, 0]), palm: own([-0.1, 0.05, -1]) } };
      }) };
    },
    lights: [CALM(3, [0, 0.71, 0.05])],
    view: { at: [0, 1.42, 0], turn: 0.1, tilt: 0.1, far: 2.9 },
  },
  blows: {
    play: (t) => {
      const away = strike(t, BLOW_S);
      const jolt = (1 - away) * 2;
      const own = from(90, [0, 0, 0]);
      const patient = holding(feet(-0.1, 0, 90, { bones: { pelvis: [34 + jolt, 0, 0], belly: [12, 0, 0], chest: [10, 0, 0], neck: [-2, 0, 0] }, feet: { L: { at: [0, 0.086, -0.13], bend: own([0, 0, 1]), point: own([0, 0, 1]) }, R: { at: [0, 0.086, 0.13], bend: own([0, 0, 1]), point: own([0, 0, 1]) } } }), (body) => ({
        L: { at: add(on(body, 'shinL'), -0.02, 0.12, -0.02), bend: [0, 0, -1], point: [0.55, -1, 0], palm: [-0.8, -0.5, 0.2] }, R: { at: add(on(body, 'shinR'), -0.02, 0.12, 0.02), bend: [0, 0, 1], point: [0.55, -1, 0], palm: [-0.8, -0.5, -0.2] } }));
      const [blades, breast] = [on(patient, 'chest', BLADES), on(patient, 'chest', [0.03, 0.44, 0.16])];
      return { patient, helper: holding(feet(0.0, -0.4, 12, { bones: { belly: [6, 6, 0], chest: [10, 8 - away * 14, 0], neck: [8, 0, 0], head: [8, 0, 0], collarR: [0, 0, -away * 14] } }), () => ({
        R: { at: towards(add(blades, -0.1, 0.1, -0.04), add(blades, -0.42, 0.42, -0.12), away), bend: [-0.7, 0.35, -0.7], point: [0.75, 0.32, 0.42], palm: [0.5, -0.86, 0] },
        L: { at: add(breast, 0.05, -0.07, -0.1), bend: [0.8, -0.3, -0.3], point: [-0.1, 0.1, 1], palm: [-0.5, 0.86, 0] } })) };
    },
    lights: [HURT(5, BLADES, { reach: 0.62 })],
    view: { at: [0.02, 1.08, -0.05], turn: 0.34, tilt: 0.14, far: 4.3 },
  },
  thrusts: {
    play: (t) => {
      const away = strike(t, THRUST_S);
      const own = from(90, [0, 0, 0]);
      const patient = grounded(stand(feet(0.12, 0, 90, { bones: { pelvis: [6, 0, 0], belly: [8 + (1 - away) * 5, 0, 0], chest: [8, 0, 0], neck: [6, 0, 0], armL: [-24, 0, 16], armR: [-24, 0, -16], foreL: [-34, 0, 0], foreR: [-34, 0, 0], thighL: [-6, 0, 2], thighR: [-6, 0, -2] } })));
      const fist = towards(add(on(patient, 'belly', NAVEL), -0.02, 0.03), add(on(patient, 'belly', NAVEL), 0.07, -0.015), away);
      return { patient, helper: holding(feet(-0.24, 0, 90, { bones: { pelvis: [8, 0, 0], belly: [6, 0, 0], chest: [8, 0, 0], neck: [2, 14, 0] }, feet: { L: { at: [-0.42, 0.086, -0.14], bend: own([0.2, 0, 1]), point: own([0, 0, 1]) }, R: { at: [-0.04, 0.086, 0.07], bend: own([0, 0, 1]), point: own([0, 0, 1]) } } }), () => ({
        L: { at: add(fist, 0.045, 0.012, -0.075), bend: [0.1, -0.5, -1], point: [0.05, 0.1, 1], palm: [-1, 0, 0], fist: 60 }, R: { at: add(fist, 0.03, 0, 0.075), bend: [0.1, -0.5, 1], point: [0.05, 0.1, -1], palm: [-1, 0, 0], fist: 98 } })) };
    },
    lights: [HURT(6, [0, 0.24, 0.12], { reach: 0.62 })],
    view: { at: [0.02, 1.1, 0], turn: -0.62, tilt: 0.1, far: 4.2 },
  },
  babyCheck: {
    play: (t) => {
      const sole = on(LYING_BABY, 'footL', [0.144, -0.98, 0.04], BABY);
      const pat = strike(t, 0.8) * 0.045 * (1 - ease(((t % 3.6) - 2.2) / 0.4));
      const heel = on(LYING_BABY, 'footR', [-0.144, -0.93, -0.06], BABY);
      return { patient: LYING_BABY, helper: holding(heels(0.72, 0, 48, { lie: [0, -90, 0] }), () => ({
        R: { at: add(sole, 0.17 + pat, 0.05, -0.05), bend: [0.4, 0.1, -1], point: [-1, -0.15, 0.2], palm: [-0.5, -0.4, 0.6], fist: 30 }, L: { at: add(heel, 0.13, -0.01, 0.09), bend: [0.4, 0.1, 1], point: [-1, 0.05, -0.3], palm: [0, 0.6, -0.8], fist: 40 } })) };
    },
    baby: true, lights: [CALM(27, undefined, { reach: 1.3 })],
    view: { at: [0.2, 0.44, 0], turn: 0.3, tilt: 0.3, far: 3.2 },
  },
  babyPress: {
    play: (_, beat) => aroundChest(push(beat)),
    baby: true, lights: [HURT(4, HEART, { reach: 0.9 })],
    view: { at: [0.14, 0.36, 0], turn: 0.3, tilt: 0.3, far: 2.8 },
  },
  babyThrusts: {
    play: (t) => aroundChest(1 - strike(t, THRUST_S)),
    baby: true, lights: [HURT(4, HEART, { reach: 0.9 })],
    view: { at: [0.14, 0.36, 0], turn: 0.3, tilt: 0.3, far: 2.8 },
  },
  babyBreathe: {
    play: (_t, _beat, air) => {
      const mouth = on(LYING_BABY, 'head', MOUTH, BABY);
      return { patient: LYING_BABY, press: -air, helper: holding(heels(mouth[0] + 0.71, 0, 93 + Math.min(1, air * 2) * 2, { lie: [0, -90, 0], bones: { neck: [10, 0, 0], head: [10, 0, 0] } }), () => ({
        R: { at: add(on(LYING_BABY, 'head', BROW, BABY), 0.03, 0.07, -0.14), bend: [0.6, 0.4, -1], point: [-0.3, -0.35, 1], palm: DOWN }, L: { at: add(on(LYING_BABY, 'head', CHIN, BABY), 0.15, 0.0, 0.12), bend: [0.6, 0.1, 1], point: [-1, -0.05, -0.6], palm: UP } })) };
    },
    baby: true, lights: [CALM(4, [0, 0.46, 0.1], { reach: 1.2 })],
    view: { at: [-0.02, 0.26, 0], turn: 0.3, tilt: 0.24, far: 2.7 },
  },
  babyBlows: {
    play: (t) => {
      const away = strike(t, BLOW_S);
      const yaw = 40;
      const own = from(yaw, [0, 0, 0]);
      const seat = heels(-0.1, -0.35, 22, { lie: [0, yaw, 0], bones: { neck: [16, 6, 0], head: [12, 4, 0] } });
      const body = grounded(stand(seat));
      const lap = on(body, 'thighL', [0.135, -0.36, 0.11]);
      const head = own([0, -0.34, 0.95]);
      const baby = stand({ at: add(lap, ...(own([-0.02, 0.07, -0.02]) as Triple)), lie: { head, front: own([0, -0.95, -0.34]) }, bones: { head: [-10, 0, 0], armL: [-40, 0, 24], armR: [-40, 0, -24], thighL: [-40, 0, 22], thighR: [-40, 0, -22], shinL: [44, 0, 0], shinR: [44, 0, 0] } }, BABY);
      const blades = on(baby, 'chest', BLADES, BABY);
      return { patient: baby, helper: holding(seat, () => ({
        R: { at: add(blades, ...(own([-0.09, 0.05 + away * 0.2, -0.1 - away * 0.04]) as Triple)), bend: own([-1, 0.3, -0.3]), point: own([0.45, -0.3, 0.8]), palm: own([0.1, -1, -0.3]) },
        L: { at: add(on(baby, 'head', [0, 0.76, 0.12], BABY), ...(own([0.13, -0.02, -0.06]) as Triple)), bend: own([1, -0.3, -0.2]), point: own([-0.9, 0.15, 0.5]), palm: own([0.05, 1, 0.1]) } })) };
    },
    baby: true, lights: [HURT(5, BLADES, { reach: 0.8 })],
    view: { at: [0.06, 0.5, -0.05], turn: 0.2, tilt: 0.3, far: 2.7 },
  },
  bleed: {
    play: (t) => ({ patient: LYING, helper: onWound(t) }),
    lights: [HURT(21, WOUND, { reach: 0.75 })],
    view: { at: [0.42, 0.45, -0.12], turn: 0.4, tilt: 0.26, far: 3.4 },
  },
  band: {
    play: (t) => {
      const [high, low] = [on(LYING, 'thighL', [0.139, -0.07, -0.02]), on(LYING, 'thighL', [0.131, -0.3, -0.01])];
      const turn = Math.sin(t * 1.6) * 0.5;
      const helper = holding(knees(high[0] + 0.02, high[2] - 0.45, 50), () => ({
        L: { at: add(high, 0.1 * Math.cos(turn) + 0.03, 0.17 + 0.03 * Math.sin(turn), -0.05), bend: [1, 0, -0.4], point: [-0.4, -0.65, 0.7], palm: [-0.8, -0.4, 0], fist: 60 }, R: { at: add(high, -0.1 * Math.cos(turn) - 0.03, 0.17 - 0.03 * Math.sin(turn), -0.05), bend: [-1, 0, -0.4], point: [0.4, -0.65, 0.7], palm: [0.8, -0.4, 0], fist: 60 } }));
      return { patient: LYING, helper, props: [{ what: 'band', at: high, up: [high[0] - low[0], high[1] - low[1], high[2] - low[2]], front: [Math.sin(turn) * 0.2, 1, 0] }] };
    },
    lights: [HURT(21, WOUND, { reach: 0.6, strong: 0.6 })],
    view: { at: [0.4, 0.44, -0.12], turn: 0.4, tilt: 0.32, far: 3.2 },
  },
  water: { alone: true, play: () => underWater(), lights: [HURT(17, FOREARM)], view: { at: [0.16, 1.4, 0.2], turn: 0.05, tilt: 0.14, far: 2.7 } },
  wash: { alone: true, play: () => underWater(), lights: [HURT(17, FOREARM, { reach: 0.6, strong: 0.8 })], view: { at: [0.16, 1.4, 0.2], turn: -0.2, tilt: 0.2, far: 2.5 } },
  wrap: {
    alone: true,
    play: () => { const [a, b] = [on(HELD_OUT, 'foreL'), on(HELD_OUT, 'handL')]; return { patient: HELD_OUT, props: [{ what: 'cloth', at: towards(a, b, 0.6), up: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] }] }; },
    lights: [CALM(17, FOREARM, { strong: 0.4 })],
    view: { at: [0.16, 1.4, 0.2], turn: 0.05, tilt: 0.14, far: 2.5 },
  },
  snake: {
    alone: true,
    play: (t) => {
      const own = from(62, [0, 0, 0]);
      const sway = Math.sin(t * 1.7) * 2;
      return { patient: holding(feet(-0.42, -0.05, 62, { bones: { pelvis: [-6, 0, 0], belly: [-4 + sway, 0, 0], chest: [4, 0, 0], neck: [10, 0, 0], head: [10, 0, 0], thighR: [16, 0, -4], shinR: [10, 0, 0], thighL: [-8, 0, 4] } }), (body) => ({
        L: { at: add(on(body, 'chest', [0.2, 0.42, 0.3]), 0, sway * 0.003), bend: own([1, -1, 0]), point: own([0, 0.9, 0.5]), palm: own([0, -0.4, 1]) }, R: { at: add(on(body, 'chest', [-0.2, 0.36, 0.28]), 0, sway * 0.003), bend: own([-1, -1, 0]), point: own([0, 0.9, 0.5]), palm: own([0, -0.4, 1]) } })), props: [{ what: 'snake', at: [0.62, 0, 0.12] }] };
    },
    view: { at: [0, 0.92, 0], turn: 0.1, tilt: 0.16, far: 4.9 },
  },
  still: {
    play: () => { const [shoulder, hip] = [on(LYING, 'collarL', [0.17, 0.62, 0.05]), on(LYING, 'thighL', [0.14, -0.2, 0.06])]; return { patient: LYING, helper: holding(knees((shoulder[0] + hip[0]) / 2 - 0.02, -0.44, 74, { bones: { neck: [8, 14, 0], head: [6, 12, 0] } }), () => ({ R: { at: add(shoulder, 0.06, 0.05, -0.06), bend: [-1, 0, -0.4], point: [-0.35, -0.25, 1], palm: DOWN }, L: { at: add(hip, -0.1, 0.05, -0.05), bend: [1, 0, -0.4], point: [0.35, -0.25, 1], palm: DOWN } })) }; },
    lights: [HURT(26, [-0.17, -0.62, 0.0], { reach: 0.9 })],
    view: { at: [0.44, 0.36, -0.05], turn: 0.3, tilt: 0.28, far: 4.5 },
  },
  stay: {
    // Nothing more to do but be there: a hand on the shoulder, and the other holding theirs.
    play: (t) => {
      const rise = swing(t, 4.4) * 0.008;
      const clasp: Point = [0.12, 0.47 + rise, -0.16];
      const patient = back({ bones: { neck: [6, -12, 0], head: [6, -14, 0] }, hands: { L: { at: add(clasp, 0.02, -0.03, 0.03), bend: [0.8, 0.2, -0.3], point: [-0.5, 0.8, -0.35], palm: [0.2, 0.3, -1], fist: 30 } } });
      const shoulder = on(patient, 'collarL', [0.17, 0.62, 0.05]);
      const palm = towards(on(patient, 'handL'), on(patient, 'fingersL'), 0.7);
      return { patient, press: -rise * 40, helper: holding(heels(0.0, -0.62, 24, { bones: { neck: [14, -14, 0], head: [10, -12, 0] } }), () => ({
        R: { at: add(shoulder, 0.03, 0.06, -0.09), bend: [-1, 0, -0.4], point: [-0.15, -0.3, 1], palm: DOWN }, L: { at: add(palm, 0.075, -0.015, -0.035), bend: [1, -0.3, -0.4], point: [-0.9, 0.25, 0.4], palm: [-0.1, -0.35, 0.9], fist: 44 } })) };
    },
    lights: [CALM(4, [0, 0.44, 0.1], { strong: 0.45, reach: 1.1 })],
    view: { at: [0.04, 0.42, -0.1], turn: 0.3, tilt: 0.24, far: 3.8 },
  },
  headHold: {
    play: () => {
      const head = on(LYING, 'head', [0, 0.87, -0.01]);
      return { patient: LYING, helper: holding(heels(head[0] - 0.6, head[2], 40, { lie: [0, 90, 0] }), () => ({ L: { at: add(head, -0.22, -0.01, -0.105), bend: [-0.4, -0.2, -1], point: [1, 0.05, 0.1], palm: [0, 0.05, 1], fist: 14 }, R: { at: add(head, -0.22, -0.01, 0.105), bend: [-0.4, -0.2, 1], point: [1, 0.05, -0.1], palm: [0, 0.05, -1], fist: 14 } })) };
    },
    lights: [HURT(3, [0, 0.7, -0.03], { reach: 0.9 })],
    view: { at: [-0.44, 0.4, 0], turn: -0.5, tilt: 0.26, far: 3.3 },
  },
  seizure: {
    play: (t) => {
      const s = (rate: number, phase: number) => Math.sin(t * rate + phase) * 3.4;
      const patient = back({ bones: { neck: [6 + s(17, 0) * 0.5, 0, 0], head: [8, s(13, 1) * 0.6, 0], armL: [-6 + s(18, 2), 0, 14], armR: [-6 + s(17, 4), 0, -14], foreL: [-52 + s(19, 1), 0, -42], foreR: [-52 + s(16, 3), 0, 42], fingersL: [70, 0, 0], fingersR: [70, 0, 0], thighL: [-7 + s(17, 5) * 0.6, 0, 6], thighR: [-7 + s(18, 2) * 0.6, 0, -6], shinL: [14, 0, 0], shinR: [14, 0, 0] } });
      const head = on(LYING, 'head', [0, 0.87, -0.05]);
      return { patient, helper: holding(knees(head[0] - 0.02, -0.62, 58), () => ({ R: { at: [head[0] - 0.12, 0.09, -0.12], bend: [-1, 0.2, -0.4], point: [0.2, -0.1, 1], palm: [0.3, -1, 0] }, L: { at: [head[0] + 0.12, 0.09, -0.12], bend: [1, 0.2, -0.4], point: [-0.2, -0.1, 1], palm: [-0.3, -1, 0] } })), props: [{ what: 'pillow', at: [head[0] - 0.02, 0.035, head[2] - 0.02], front: [1, 0, 0] }] };
    },
    view: { at: [-0.1, 0.34, -0.1], turn: 0.34, tilt: 0.34, far: 3.8 },
  },
  face: {
    alone: true,
    play: (t) => ({ patient: grounded(stand(feet(0, 0, 0))), droop: ease((t % 5) / 1.2) * (1 - ease(((t % 5) - 4) / 0.8)) }),
    lights: [HURT(2, [0.05, 0.8, 0.1], { reach: 0.75, strong: 0.75 })],
    view: { at: [0, 1.82, 0], turn: 0.16, tilt: 0.06, far: 1.45 },
  },
  arms: {
    alone: true,
    play: (t) => {
      const falls = ease(((t % 5.4) - 0.9) / 1.9) * (1 - ease(((t % 5.4) - 4.7) / 0.7));
      return { patient: holding(feet(0, 0, 0), () => ({ L: { at: [0.4, 1.84, 0.27], bend: [1, -0.5, 0], point: [0.3, 0.9, 0.35], palm: [-0.1, 0.3, 1] }, R: { at: towards([-0.4, 1.84, 0.27], [-0.42, 1.22, 0.26], falls), bend: [-1, -0.5, 0], point: towards([-0.3, 0.9, 0.35], [-0.25, -0.55, 0.8], falls), palm: towards([0.1, 0.3, 1], [0.1, 0.8, 0.5], falls) } })) };
    },
    lights: [HURT(14, undefined, { reach: 1.1, strong: 0.7 }), HURT(18, undefined, { reach: 1.1, strong: 0.7 })],
    view: { at: [0, 1.5, 0.05], turn: 0.12, tilt: 0.08, far: 3.3 },
  },
  sit: {
    play: () => ({ patient: HOLDS_CHEST, props: [WALL], helper: beside() }),
    lights: [HURT(4, [0.05, 0.46, 0.08], { reach: 1.05 }), HURT(13, undefined, { strong: 0.6, reach: 1.1 }), HURT(2, [0, 0.76, 0.07], { strong: 0.5, reach: 0.7 })],
    view: { at: [0.2, 0.62, 0], turn: 0.05, tilt: 0.16, far: 4.1 },
  },
  buoy: {
    play: (t) => {
      const bob = Math.sin(t * 2.1) * 0.03;
      const patient = stand({ at: [0.78, -0.36 + bob, -0.05], lie: [0, -62, 0], bones: { neck: [-14, 0, 0], head: [-10, 0, 0] }, hands: { L: { at: [0.62, 0.34 + bob + Math.sin(t * 5) * 0.05, 0.24], bend: [0.2, -0.4, 1], point: [-0.4, 0.9, 0], palm: [-0.8, -0.3, 0] }, R: { at: [0.6, 0.3 + bob - Math.sin(t * 5) * 0.05, -0.3], bend: [0.2, -0.4, -1], point: [-0.4, 0.9, 0], palm: [-0.8, -0.3, 0] } } });
      const helper = raised(holding(knees(-0.68, 0, 44, { lie: [0, 90, 0] }), () => ({ R: { at: [-0.12, 0.5, 0.1], bend: [-0.2, -0.6, 1], point: [1, -0.2, 0], palm: [0, 0, -1], fist: 90 }, L: { at: [-0.26, 0.42, -0.08], bend: [-0.2, -0.6, -1], point: [1, -0.2, 0.1], palm: [0, 0, 1], fist: 90 } })), WHARF);
      const ring: Point = [0.4, 0.03 + bob * 0.8, 0.06];
      return { patient, helper, props: [{ what: 'dock', at: [-0.72, WHARF, 0] }, { what: 'buoy', at: ring, up: [Math.sin(t * 1.4) * 0.08, 1, 0.05] }, { what: 'rope', at: add(ring, -0.2, 0.03), to: on(helper, 'fingersR') }] };
    },
    wet: true,
    view: { at: [0, 0.6, 0], turn: 0.24, tilt: 0.24, far: 4.8 },
  },
  breaker: {
    play: (t) => {
      const down = ease(((t % 4) - 1) / 0.35) * (1 - ease(((t % 4) - 3.4) / 0.5));
      const patient = stand({ at: [0.62, 0.16, 0.12], lie: { head: [-0.55, 0, 0.84], front: UP }, bones: { armL: [-10, 0, 34], armR: [4, 0, -20], foreL: [-10, 0, 0], neck: [0, 14, 0], thighL: [0, 0, 6], thighR: [0, 0, -6], footL: [26, 12, 0], footR: [26, -12, 0] } });
      const hand = on(patient, 'fingersL');
      return { patient, helper: holding(feet(-0.42, -0.3, -96, { bones: { neck: [-4, 0, 0] } }), () => ({ R: { at: [-0.72, 1.62 - down * 0.05, -0.36], bend: [0.3, -1, -0.6], point: [-1, 0.25, 0.1], palm: [0, -1, 0], fist: 40 } })), props: [{ what: 'panel', at: [-0.96, 1.55, -0.34], up: UP, front: [0, 0, -1] }, { what: 'cable', at: add(hand, 0.01, 0.01, 0), up: UP, front: [0.3, 0, 1] }] };
    },
    lights: [HURT(19, undefined, { reach: 1.2 })],
    view: { at: [-0.02, 0.9, 0], turn: 0.3, tilt: 0.24, far: 5.2 },
  },
  pen: {
    play: (t) => {
      const own = from(SEAT_YAW, [0, 0, 0]);
      const spot = on(SEATED, 'thighR', [-0.215, -0.17, 0]);
      const out = own([-1, 0.3, 0]);
      const away = strike(t, 3.4) * 0.1;
      const grip: Point = [spot[0] + out[0] * (0.09 + away), spot[1] + out[1] * (0.09 + away), spot[2] + out[2] * (0.09 + away)];
      const patient = stand({ ...sitting(0, -0.1, SEAT_YAW), at: [SEATED.at.x, SEATED.at.y, SEATED.at.z], hands: { R: { at: add(grip, ...(own([-0.03, 0.1, -0.06]) as Triple)), bend: own([-1, 0.4, -0.6]), point: own([0.1, -0.75, 0.75]), palm: own([1, 0.1, 0]), fist: 88 }, L: { at: add(on(SEATED, 'shinL'), 0, 0.09, 0), bend: own([1, 0, -0.2]), point: own([0, -0.6, 1]), palm: own([0, -1, -0.5]) } } });
      return { patient, helper: beside(), props: [WALL, { what: 'pen', at: grip, up: out }] };
    },
    lights: [CALM(22, [-0.2, -0.17, 0], { strong: 0.8 })],
    view: { at: [0.16, 0.56, 0], turn: 0.3, tilt: 0.16, far: 3.8 },
  },
  fever: {
    play: () => {
      const patient = back({ bones: { neck: [10, 0, 0], head: [10, 0, 0] } });
      const brow = on(patient, 'head', BROW);
      return { patient, helper: holding(knees(brow[0] + 0.16, -0.46, 64, { bones: { neck: [10, -14, 0], head: [6, -12, 0] } }), () => ({ R: { at: add(brow, 0.05, 0.05, -0.11), bend: [-1, 0, -0.4], point: [-0.3, -0.25, 1], palm: DOWN }, L: { at: add(on(patient, 'foreL'), 0.04, 0.08, -0.05), bend: [1, 0, -0.4], point: [0.2, -0.4, 1], palm: DOWN } })), props: [{ what: 'pillow', at: [brow[0], 0.035, 0.08], front: [1, 0, 0] }] };
    },
    lights: [HURT(7, undefined, { reach: 1.1 }), HURT(2, [0, 0.83, 0.11], { reach: 0.7, strong: 0.8 }), HURT(1, [0, 0.93, 0.02], { reach: 0.8, strong: 0.45 })],
    view: { at: [-0.05, 0.46, -0.05], turn: 0.26, tilt: 0.36, far: 3.9 },
  },
  drink: {
    play: (t) => {
      const lift = swing(t, 4.2) * 0.05;
      const mouth = on(SEATED, 'head', MOUTH);
      const own = from(SEAT_YAW, [0, 0, 0]);
      const cup = add(mouth, ...(own([0.02, -0.055 + lift * 0.3, 0.055]) as Triple));
      return { patient: SEATED, props: [WALL, { what: 'cup', at: cup, up: own([0, 1, -0.25 - lift * 3]) }], helper: holding(knees(BESIDE[0], BESIDE[2] + 0.06, 24, { lie: [0, SEAT_YAW - 104, 0] }), () => ({ R: { at: add(cup, ...(own([0.13, -0.03, 0.08]) as Triple)), bend: own([0.6, -1, 1]), point: own([-1, 0.2, -0.45]), palm: own([-0.5, 0, -1]), fist: 46 }, L: { at: add(on(SEATED, 'shinL'), 0.05, 0.05, 0.02), bend: [1, 0, 0.3], point: [-1, -0.3, 0.1], palm: DOWN } })) };
    },
    view: { at: [0.18, 0.62, 0.02], turn: 0.1, tilt: 0.16, far: 3.9 },
  },
  cool: {
    play: (t) => {
      const fan = Math.sin(t * 5.2);
      const patient = back({ bones: { armL: [0, 0, 40], armR: [0, 0, -40] } });
      const helper = holding(knees(-0.2, -0.52, 34, { bones: { neck: [6, -8, 0] } }), () => ({ R: { at: [-0.44, 0.66 + fan * 0.05, -0.14 + fan * 0.04], bend: [-1, -0.5, -0.3], point: [0.15, 0.55, 0.8 - fan * 0.3], palm: [0.9, 0, 0], fist: 76 }, L: { at: add(on(patient, 'foreL'), 0.04, 0.08, -0.06), bend: [1, 0, -0.4], point: [0.1, -0.4, 1], palm: DOWN } }));
      return { patient, helper, props: [{ what: 'card', at: on(helper, 'fingersR'), up: [0.22, 1, 0.35 + fan * 0.55], front: [0.25, -0.3, 1] }] };
    },
    lights: [COLD(3), COLD(11, [0.16, 0.5, 0.0]), COLD(12, [-0.16, 0.5, 0.0]), COLD(9, [0, 0.02, 0.08])],
    view: { at: [0.05, 0.5, -0.12], turn: 0.3, tilt: 0.28, far: 4.1 },
  },
  legs: {
    play: () => {
      const patient = stand({ at: [0.1, LYING.at.y, 0.1], lie: FLAT, bones: { armL: [4, 0, 16], armR: [4, 0, -16], foreL: [22, 0, 0], foreR: [22, 0, 0], thighL: [-38, 0, 2], thighR: [-38, 0, -2], shinL: [6, 0, 0], shinR: [6, 0, 0], footL: [10, 0, 0], footR: [10, 0, 0] } });
      const [a, b] = [on(patient, 'footL', [0.144, -0.93, -0.09]), on(patient, 'footR', [-0.144, -0.93, -0.09])];
      return { patient, helper: holding(knees(a[0] + 0.42, 0.1, 6, { lie: [0, -90, 0] }), () => ({ R: { at: add(a, 0.07, -0.07, -0.03), bend: [0.4, -1, -0.6], point: [-1, 0.3, 0.1], palm: UP, fist: 24 }, L: { at: add(b, 0.07, -0.07, 0.03), bend: [0.4, -1, 0.6], point: [-1, 0.3, -0.1], palm: UP, fist: 24 } })) };
    },
    lights: [CALM(1, undefined, { strong: 0.5 })],
    view: { at: [0.42, 0.5, 0.05], turn: 0.2, tilt: 0.2, far: 5.2 },
  },
  jar: {
    // Six of sugar and half of salt: all of them at first, and then one after the other, as they are counted.
    play: (t) => {
      const turn = t % (ALL_S + SPOONS.length * SPOON_S + ALL_S);
      return { props: [{ what: 'jar', at: [0, 0, 0] }, ...SPOONS.filter((_, i) => turn < ALL_S || turn > ALL_S + (i + 0.6) * SPOON_S).map((at, i): Prop => ({ what: i < SUGARS ? 'sugar' : 'salt', at }))] };
    },
    nobody: true,
    view: { at: [0, 0.24, 0.12], turn: 0, tilt: 0.36, far: 2.1 },
  },
  labour: {
    // Standing, a hand on the belly, and somebody who rubs the small of her back.
    play: (t) => {
      const yaw = 58;
      const own = from(yaw, [0, 0, 0]);
      const sway = Math.sin(t * 1.3) * 1.5;
      const patient = holding(feet(0.1, 0.05, yaw, { bones: { pelvis: [10 + sway, 0, 0], belly: [2, 0, 0], chest: [4, 0, 0], neck: [14, 0, 0], head: [10, 0, 0], thighL: [-14 - sway, 0, 5], thighR: [-6 - sway, 0, -5], shinL: [6, 0, 0] } }), (body) => {
        const womb = on(body, 'belly', [0, 0.205, 0.31]);
        return { L: { at: add(womb, ...(own([0.13, 0.05, -0.05]) as Triple)), bend: own([1, -0.6, -0.3]), point: own([-0.75, -0.3, 0.35]), palm: own([-0.5, -0.4, -0.8]) }, R: { at: add(womb, ...(own([-0.13, -0.05, -0.07]) as Triple)), bend: own([-1, -0.6, -0.3]), point: own([0.7, -0.45, 0.35]), palm: own([0.5, 0.2, -0.85]) } };
      });
      const small = on(patient, 'pelvis', [0, 0.12, -0.17]);
      const shoulder = on(patient, 'collarR', [-0.17, 0.62, -0.03]);
      const rub = Math.sin(t * 2.4) * 0.035;
      return { patient, helper: holding(feet(small[0] - 0.33, small[2] - 0.2, 62, { bones: { belly: [8, 0, 0], chest: [6, 0, 0], neck: [12, 0, 0], head: [8, 0, 0] } }), () => ({
        L: { at: add(small, ...(own([0.02, 0.02 + rub, -0.1]) as Triple)), bend: own([0.6, -0.8, -0.6]), point: own([0.25, 0.5, 0.8]), palm: own([0, 0, 1]) }, R: { at: add(shoulder, ...(own([-0.03, 0.09, -0.1]) as Triple)), bend: own([-1, -0.6, -0.4]), point: own([0.2, 0.2, 1]), palm: DOWN } })) };
    },
    expecting: true, lights: [CALM(6, [0, 0.2, 0.2], { reach: 1.5, strong: 0.5 })],
    view: { at: [-0.02, 0.99, 0], turn: 0.02, tilt: 0.12, far: 5 },
  },
  birth: {
    play: (t) => {
      const own = from(SEAT_YAW, [0, 0, 0]);
      const tight = swing(t, 5) * 0.012;
      const patient = holding(sitting(0, -0.1, SEAT_YAW, { bones: { pelvis: [-34, 0, 0], belly: [0, 0, 0], chest: [6, 0, 0], neck: [2, 0, 0], head: [2, 0, 0] } }), (body) => {
        const womb = on(body, 'belly', [0, 0.2, 0.3]);
        return { R: { at: add(womb, ...(own([-0.17, 0.05 - tight, -0.04]) as Triple)), bend: own([-1, -0.4, -0.3]), point: own([0.7, -0.25, 0.5]), palm: own([0.35, -0.5, -0.8]) }, L: { at: add(womb, ...(own([0.17, 0.05 - tight, -0.04]) as Triple)), bend: own([1, -0.4, -0.3]), point: own([-0.7, -0.25, 0.5]), palm: own([-0.35, -0.5, -0.8]) } };
      });
      return { patient, props: [WALL], helper: beside() };
    },
    expecting: true, lights: [CALM(6, [0, 0.2, 0.2], { reach: 1.5, strong: 0.55 })],
    view: { at: [0.2, 0.6, 0], turn: 0.05, tilt: 0.16, far: 4.1 },
  },
  born: {
    play: (t) => {
      const own = from(SEAT_YAW, [0, 0, 0]);
      const breath = swing(t, 4) * 0.006;
      const seat = sitting(0, -0.1, SEAT_YAW, { bones: { pelvis: [-40, 0, 0], belly: [0, 0, 0], chest: [6, 0, 0], neck: [18, 0, 0], head: [16, 0, 0] } });
      const body = grounded(stand(seat));
      const breast = on(body, 'chest', [0, 0.36, 0.17]);
      // Lying on their mother, belly to belly, the head up near her chin.
      const child = stand({ at: add(breast, ...(own([0.015, -0.03 + breath, 0.075]) as Triple)), lie: { head: own([0.05, 0.8, -0.5]), front: own([-0.1, -0.5, -0.8]) }, bones: { head: [-6, 38, 0], neck: [-4, 20, 0], armL: [-60, 0, 40], armR: [-60, 0, -40], foreL: [-60, 0, 0], foreR: [-60, 0, 0], thighL: [-84, 0, 32], thighR: [-84, 0, -32], shinL: [96, 0, 0], shinR: [96, 0, 0] } }, BABY);
      const spine = on(child, 'chest', BLADES, BABY);
      return { patient: holding(seat, () => ({
        L: { at: add(spine, ...(own([0.13, 0.03, 0.02]) as Triple)), bend: own([1, -0.7, 0.2]), point: own([-1, 0.15, 0.1]), palm: own([-0.1, -0.35, -1]) }, R: { at: add(on(child, 'pelvis', [0, -0.02, -0.13], BABY), ...(own([-0.12, -0.02, 0.01]) as Triple)), bend: own([-1, -0.7, 0.2]), point: own([1, 0.1, 0.05]), palm: own([0.1, 0.4, -1]) } })), child, props: [WALL], helper: beside() };
    },
    lights: [CALM(4, [0, 0.4, 0.12], { reach: 1.3, strong: 0.5 })],
    view: { at: [0.16, 0.7, 0], turn: 0.1, tilt: 0.2, far: 3.5 },
  },
};
