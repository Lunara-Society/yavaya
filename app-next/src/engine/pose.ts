import * as THREE from 'three';
import { BONES, JOINTS, PALMS, TIPS, type Bone, type Point } from './bodySkin.ts';

/**
 * How the body of bodyMesh.ts takes a posture. A posture is written as a person would say it: where the hips are, how far each
 * joint is turned, and where the hands and the feet have to be; elbows and knees find their own place. Free of React and of the
 * phone. Measures are the body's own: it is 2 tall, so 1 is some 87 centimetres. x is to its left, y is up, z is in front of it.
 */
export type { Bone, Point };
/** Degrees around x, y and z. Around x, a back leans forward, a thigh goes back and a knee bends when it is more than 0. */
export type Turn = readonly [number, number, number];
/** Where a hand or a foot goes: the wrist or the ankle, which way the elbow or the knee looks, where the fingers point and where the palm looks. */
export type Reach = { at: Point; bend: Point; point?: Point; palm?: Point; /** How closed the hand is, in degrees: 0 open, 100 a fist. */ fist?: number };
export type Side = 'L' | 'R';
export type Pose = {
  /** Where the middle of the hips is. */
  at: Point;
  /** How the whole body is turned: by some degrees, or by where its head and its front look. */
  lie?: Turn | { head: Point; front: Point };
  bones?: Partial<Record<Bone, Turn>>;
  hands?: Partial<Record<Side, Reach>>;
  feet?: Partial<Record<Side, Reach>>;
};
/** The posture worked out: how each bone is turned inside the one it grows from. */
export type Stance = { at: THREE.Vector3; turns: THREE.Quaternion[] };
/** How large each bone is next to the one it grows from: a baby has a large head and short legs. */
export type Build = Partial<Record<Bone, number>>;

const PARENT: Record<Bone, Bone | null> = {
  pelvis: null, belly: 'pelvis', chest: 'belly', neck: 'chest', head: 'neck',
  collarL: 'chest', armL: 'collarL', foreL: 'armL', handL: 'foreL', fingersL: 'handL',
  collarR: 'chest', armR: 'collarR', foreR: 'armR', handR: 'foreR', fingersR: 'handR',
  thighL: 'pelvis', shinL: 'thighL', footL: 'shinL', thighR: 'pelvis', shinR: 'thighR', footR: 'shinR',
};
const place = (bone: Bone) => BONES.indexOf(bone);
const GROWS_FROM = BONES.map((bone) => { const parent = PARENT[bone]; return parent ? place(parent) : -1; });
const REST = BONES.map((bone) => new THREE.Vector3(...JOINTS[bone]));
const vector = (point: Point) => new THREE.Vector3(...point);
const between = (from: Bone, to: Bone) => vector(JOINTS[to]).sub(vector(JOINTS[from]));
const lying = (lie: Pose['lie']) => (lie && 'head' in lie ? aim(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), vector(lie.head), vector(lie.front)) : turned(lie as Turn | undefined));
const turned = (turn: Turn | undefined) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...(turn ?? [0, 0, 0]).map(THREE.MathUtils.degToRad) as [number, number, number]));

type Placed = { at: THREE.Vector3; turn: THREE.Quaternion; size: number }[];

/** Where every joint is, and how every bone is turned, seen from outside. */
function walk({ at, turns }: Stance, build: Build): Placed {
  return turns.reduce<Placed>((done, own, i) => {
    const parent = done[GROWS_FROM[i]!];
    const grows = build[BONES[i]!] ?? 1;
    if (!parent) return [{ at: at.clone(), turn: own.clone(), size: grows }];
    const from = REST[i]!.clone().sub(REST[GROWS_FROM[i]!]!).multiplyScalar(parent.size).applyQuaternion(parent.turn).add(parent.at);
    done.push({ at: from, turn: parent.turn.clone().multiply(own), size: parent.size * grows });
    return done;
  }, []);
}

/** The turn that takes one pair of directions to another: the first exactly, the second as near as it goes. */
function aim(from: THREE.Vector3, side: THREE.Vector3, to: THREE.Vector3, toSide: THREE.Vector3): THREE.Quaternion {
  const frame = (a: THREE.Vector3, b: THREE.Vector3) => {
    const x = a.clone().normalize();
    const z = x.clone().cross(b).normalize();
    return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z);
  };
  return new THREE.Quaternion().setFromRotationMatrix(frame(to, toSide).multiply(frame(from, side).transpose()));
}

/** Straighter than this, an arm looks broken. */
const STRETCH = 0.998;
type Limb = { root: Bone; middle: Bone; end: Bone; fingers?: Bone; along: THREE.Vector3; flat: THREE.Vector3 };
const HANDS: Record<Side, Limb> = {
  L: { root: 'armL', middle: 'foreL', end: 'handL', fingers: 'fingersL', along: between('handL', 'fingersL'), flat: vector(PALMS.L) },
  R: { root: 'armR', middle: 'foreR', end: 'handR', fingers: 'fingersR', along: between('handR', 'fingersR'), flat: vector(PALMS.R) },
};
const FEET: Record<Side, Limb> = {
  L: { root: 'thighL', middle: 'shinL', end: 'footL', along: new THREE.Vector3(0, 0, 1), flat: new THREE.Vector3(0, -1, 0) },
  R: { root: 'thighR', middle: 'shinR', end: 'footR', along: new THREE.Vector3(0, 0, 1), flat: new THREE.Vector3(0, -1, 0) },
};

/** Bends a limb so that its end is where it has to be, with its elbow or knee to the side it was told. */
function bend(stance: Stance, build: Build, limb: Limb, { at, bend: way, point, palm, fist }: Reach): void {
  const [root, middle, end] = [place(limb.root), place(limb.middle), place(limb.end)];
  const placed = walk(stance, build);
  const holder = placed[GROWS_FROM[root]!]!;
  const start = placed[root]!.at;
  const [upper, lower] = [between(limb.root, limb.middle), between(limb.middle, limb.end)];
  const [a, b] = [upper.length() * placed[root]!.size, lower.length() * placed[middle]!.size];
  const line = vector(at).sub(start);
  const far = Math.min(line.length(), (a + b) * STRETCH);
  line.normalize();
  // The elbow is off the line by as much as the two bones need to fit in it.
  const along = (a * a - b * b + far * far) / (2 * far);
  const off = vector(way).addScaledVector(line, -vector(way).dot(line)).normalize();
  const knee = start.clone().addScaledVector(line, along).addScaledVector(off, Math.sqrt(Math.max(0, a * a - along * along)));
  const hinge = upper.clone().cross(lower);
  const wrist = start.clone().addScaledVector(line, far);
  const [first, second] = [knee.clone().sub(start), wrist.sub(knee)];
  // A leg at rest is all but straight: its knee looks forward. An arm hangs a little bent.
  const [rests, bends] = [hinge.length() > 0.02 ? hinge : new THREE.Vector3(-1, 0, 0), first.clone().cross(second)];
  if (bends.length() < 1e-4) bends.copy(off).cross(line).negate();
  const outside = { root: aim(upper, rests, first, bends), middle: aim(lower, rests, second, bends) };
  stance.turns[root] = holder.turn.clone().invert().multiply(outside.root);
  stance.turns[middle] = outside.root.clone().invert().multiply(outside.middle);
  if (point) stance.turns[end] = outside.middle.clone().invert().multiply(aim(limb.along, limb.flat, vector(point), vector(palm ?? [0, -1, 0])));
  if (fist && limb.fingers) stance.turns[place(limb.fingers)] = new THREE.Quaternion().setFromAxisAngle(limb.along.clone().cross(limb.flat).normalize(), THREE.MathUtils.degToRad(fist));
}

/** Works out a posture. */
export function stand({ at, lie, bones = {}, hands = {}, feet = {} }: Pose, build: Build = {}): Stance {
  const stance: Stance = { at: vector(at), turns: BONES.map((bone) => turned(bones[bone])) };
  stance.turns[0] = lying(lie).multiply(stance.turns[0]!);
  const sides: readonly Side[] = ['L', 'R'];
  sides.forEach((side) => {
    const [hand, foot] = [hands[side], feet[side]];
    if (foot) bend(stance, build, FEET[side], foot);
    if (hand) bend(stance, build, HANDS[side], hand);
  });
  return stance;
}

/** On the way from one posture to another. */
export const mix = (from: Stance, to: Stance, part: number): Stance => ({
  at: from.at.clone().lerp(to.at, part),
  turns: from.turns.map((turn, i) => turn.clone().slerp(to.turns[i]!, part)),
});

/** Where a place of the body at rest is now, when it follows one bone. */
export function whereIs(stance: Stance, build: Build, bone: Bone, rest: Point = JOINTS[bone]): THREE.Vector3 {
  const { at, turn, size } = walk(stance, build)[place(bone)]!;
  return vector(rest).sub(REST[place(bone)]!).multiplyScalar(size).applyQuaternion(turn).add(at);
}

/** Three rows of four numbers a bone: what the shader carries the skin with. */
export const ROWS = 3;
export function carry(stance: Stance, build: Build, into: THREE.Vector4[]): void {
  const matrix = new THREE.Matrix4();
  walk(stance, build).forEach(({ at, turn, size }, i) => {
    const from = REST[i]!.clone().multiplyScalar(-size).applyQuaternion(turn).add(at);
    const e = matrix.makeRotationFromQuaternion(turn).elements;
    Array.from({ length: ROWS }, (_, row) => row).forEach((row) => {
      into[i * ROWS + row]!.set(e[row]! * size, e[row + 4]! * size, e[row + 8]! * size, from.getComponent(row));
    });
  });
}

/** Points that touch the ground when somebody stands, kneels, sits or lies: how low the lowest is. */
const TOUCHES: readonly (readonly [Bone, Point, number])[] = [
  ['footL', [0.144, -0.96, -0.09], 0.035], ['footR', [-0.144, -0.96, -0.09], 0.035], ['footL', TIPS.toeL, 0.018], ['footR', TIPS.toeR, 0.018],
  ['shinL', JOINTS.shinL, 0.062], ['shinR', JOINTS.shinR, 0.062], ['pelvis', [0.09, -0.02, -0.09], 0.085], ['pelvis', [-0.09, -0.02, -0.09], 0.085],
  ['chest', [0.09, 0.5, -0.1], 0.06], ['chest', [-0.09, 0.5, -0.1], 0.06], ['head', [0, 0.88, -0.03], 0.09],
  ['collarL', JOINTS.armL, 0.07], ['collarR', JOINTS.armR, 0.07], ['foreL', JOINTS.foreL, 0.04], ['foreR', JOINTS.foreR, 0.04],
];
/** The same posture with its lowest point on the ground. */
export function grounded(stance: Stance, build: Build = {}): Stance {
  const placed = walk(stance, build);
  const low = Math.min(...TOUCHES.map(([bone, rest, thick]) => {
    const { at, turn, size } = placed[place(bone)]!;
    return vector(rest).sub(REST[place(bone)]!).multiplyScalar(size).applyQuaternion(turn).add(at).y - thick * size;
  }));
  return { ...stance, at: stance.at.clone().setY(stance.at.y - low) };
}
