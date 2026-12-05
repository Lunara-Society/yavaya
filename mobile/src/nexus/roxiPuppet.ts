/* eslint-disable ts-patterns/no-magic-numbers -- a body map: the landmarks of Roxi's photograph (646 x 2048 px) and the ranges of each movement */
/**
 * Roxi moves (owner's direction: her appearance stays exactly the same, and
 * she moves with body language that answers what happens). Her photograph is
 * laid on a fine mesh and the mesh is bent, so every pixel on screen is hers;
 * nothing is redrawn, generated or replaced.
 *
 * Movements, each kept small enough to stay natural on a single photograph:
 * - breathing: the chest widens and the shoulders rise a little;
 * - weight shift: the hips and everything above sway over planted feet;
 * - attention: the head turns and tilts toward the district coming to her,
 *   and the upper body leans in a little;
 * - acknowledgement: a short nod when something succeeds or a district
 *   arrives in her hand.
 *
 * What a single photograph cannot do: raise an arm, open a hand, blink or move
 * the eyes, walk. Those need a rigged 3D model or a video of her made from her
 * exact references.
 *
 * Pure and worklet-safe (tested under node; bent on the UI thread per frame).
 */

/** Roxi's photograph, in pixels. */
export const PHOTO = { w: 646, h: 2048 } as const;
/** Landmarks in the photograph's pixels. */
export const BODY_MAP = {
  /** Where the head turns: the base of the neck. */
  neck: { x: 310, y: 360 },
  /** The head moves fully above this line and not at all below `headEnd`. */
  headFull: 300,
  headEnd: 400,
  /** The chest, for breathing. */
  chestTop: 380,
  chestBottom: 720,
  /** The waist, where a lean bends. */
  waist: 960,
  /** Below the knees the legs stay planted. */
  knee: 1400,
  feet: 2040,
  centreX: 323,
} as const;

const COLS = 10;
const ROWS = 48;

/** Mesh: (COLS+1) x (ROWS+1) points, rows denser around the head. */
function rowY(r: number): number {
  const u = r / ROWS;
  // Ease: more rows near the top (head and shoulders), where the movement is.
  return PHOTO.h * (u * 0.55 + u * u * 0.45);
}

export const TEX: readonly { x: number; y: number }[] = Array.from({ length: (ROWS + 1) * (COLS + 1) }, (_, k) => {
  const r = Math.floor(k / (COLS + 1));
  const c = k % (COLS + 1);
  return { x: (PHOTO.w * c) / COLS, y: rowY(r) };
});

export const INDICES: readonly number[] = Array.from({ length: ROWS * COLS }, (_, q) => {
  const r = Math.floor(q / COLS);
  const c = q % COLS;
  const a = r * (COLS + 1) + c;
  const b = a + 1;
  const d = a + COLS + 1;
  const e = d + 1;
  return [a, b, d, b, e, d];
}).flat();

/** A pose: each value in -1..1 (breath 0..1). */
export type Pose = { breath: number; sway: number; lean: number; tilt: number; turn: number; nod: number };
export const REST: Pose = { breath: 0, sway: 0, lean: 0, tilt: 0, turn: 0, nod: 0 };

/** The size of each movement at full strength. */
export const RANGE = {
  swayPx: 9,
  leanPx: 14,
  breathWiden: 0.012,
  breathRisePx: 3.5,
  tiltRad: 0.06,
  turnPx: 7,
  turnSquash: 0.035,
  nodPx: 7,
} as const;

function smooth(e0: number, e1: number, x: number): number {
  'worklet';
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Where each mesh point lands for a pose, in the photograph's pixels. */
export function deform(p: Pose): { x: number; y: number }[] {
  'worklet';
  const m = BODY_MAP;
  const cos = Math.cos(p.tilt * RANGE.tiltRad);
  const sin = Math.sin(p.tilt * RANGE.tiltRad);
  return TEX.map((t) => {
    let x = t.x;
    let y = t.y;
    // Weight shift: 0 at the feet, full from the hips up.
    const hip = smooth(m.feet, m.knee, y);
    x += p.sway * RANGE.swayPx * hip;
    // Lean: bends at the waist; the higher, the further.
    const above = Math.max(0, (m.waist - y) / m.waist);
    x += p.lean * RANGE.leanPx * above;
    // Breathing: the chest widens from the centre line and the shoulders rise.
    const chest = smooth(m.chestTop - 80, m.chestTop + 60, y) * smooth(m.chestBottom + 120, m.chestBottom - 80, y);
    x += (t.x - m.centreX) * RANGE.breathWiden * p.breath * chest;
    y -= RANGE.breathRisePx * p.breath * smooth(m.chestBottom, m.chestTop, y);
    // The head: tilts around the neck, turns (a small shift with the far side narrowing) and nods.
    const head = smooth(m.headEnd, m.headFull, t.y);
    if (head > 0) {
      const dx = x - m.neck.x;
      const dy = y - m.neck.y;
      const rx = m.neck.x + dx * cos - dy * sin;
      const ry = m.neck.y + dx * sin + dy * cos;
      const side = (t.x - m.centreX) / m.centreX;
      const turnX = p.turn * (RANGE.turnPx - side * p.turn * RANGE.turnSquash * m.centreX * 0.5);
      x = x + (rx - x) * head + turnX * head;
      y = y + (ry - y) * head + p.nod * RANGE.nodPx * head * smooth(m.headEnd, 0, t.y);
    }
    return { x, y };
  });
}

/** Behaviour: what makes her move, eased on the UI thread. */
export type Mind = {
  /** Where her attention is, -1 (her right on screen left) .. 1, eased. */
  look: number;
  /** When she last acknowledged something (seconds of the room's clock), or a large negative. */
  nodAt: number;
  /** How engaged she is (a district is coming to her or was just touched), eased 0..1. */
  engage: number;
  /** Where her body is turned, -1..1; lags her gaze (roxi/behavior.ts). Defaults to `look`. */
  body?: number;
  /** Head lowered over a world she is examining, 0..1. */
  hold?: number;
  /** Share of her idle weight shift kept (emotion: less when focused), 0..1. Defaults to 1. */
  sway?: number;
  /** A little warmth toward the member: a slight tilt and lean, 0..~0.15. */
  warmth?: number;
};
export const CALM_MIND: Mind = { look: 0, nodAt: -100, engage: 0 };

const BREATH_HZ = 1 / 4.4;
const SWAY_HZ = 1 / 9.5;
const NOD_S = 0.9;

/** Her pose at time t (seconds) for a state of mind. Still: breathing only, at half size. */
export function poseAt(t: number, mind: Mind, still: boolean): Pose {
  'worklet';
  const breath = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * BREATH_HZ);
  if (still) return { breath: breath * 0.5, sway: 0, lean: 0, tilt: 0, turn: 0, nod: 0 };
  const keep = mind.sway ?? 1;
  const warmth = mind.warmth ?? 0;
  const idleSway = Math.sin(t * Math.PI * 2 * SWAY_HZ) * (1 - mind.engage * 0.6) * keep;
  const since = t - mind.nodAt;
  const pulse = since >= 0 && since < NOD_S ? Math.sin((since / NOD_S) * Math.PI) : 0;
  return {
    breath,
    sway: idleSway * 0.8 + mind.look * 0.35,
    // The body follows the gaze a beat later (roxi/behavior.ts), and leans in a little with warmth.
    lean: (mind.body ?? mind.look) * mind.engage * 0.6 + warmth * 0.5,
    tilt: mind.look * 0.7 + Math.sin(t * 0.37) * 0.15 * keep + warmth,
    turn: mind.look * (0.4 + mind.engage * 0.6),
    // A nod, or her head lowered over a world she is examining.
    nod: Math.max(pulse, (mind.hold ?? 0) * 0.35),
  };
}
