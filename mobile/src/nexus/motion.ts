/* eslint-disable ts-patterns/no-magic-numbers -- a behaviour table: each movement's springs, distances and rates are named once, here */
/* eslint-disable ts-patterns/no-param-reassign -- per-frame physics: bodies are updated in place, allocating nothing sixty times a second */
/**
 * The District Movement Library (directive, chapter 10).
 *
 * Every district object is a Body3 moved by one integrator: critically damped
 * springs on position, rotation, scale and presence. A behaviour never plays
 * a recorded clip; it only says where the body wants to be this frame. Swap
 * the behaviour at any moment and the body carries its velocity into the new
 * target, so motion accelerates, decelerates and stays continuous. Behaviours
 * are reusable for every district and every object Roxi will ever hold.
 *
 * Units: world metres and radians. Pure functions, no engine imports, so the
 * whole library is tested in Node.
 */

export type V3 = [number, number, number];

export type Body3 = {
  p: V3; v: V3;
  /** Yaw, pitch, roll and their velocities. */
  r: V3; w: V3;
  s: number; sv: number;
  /** Presence: 0 dissolved, 1 fully materialised. */
  a: number; av: number;
  /** Where the body lives when nothing is asking anything of it. */
  home: V3;
};

export type Target = { p: V3; r: V3; s: number; a: number; omega: number };

export type Behaviour =
  | { kind: 'materialize' }
  | { kind: 'float'; amp?: number; rate?: number; seed?: number }
  | { kind: 'approach'; to: V3; stop?: number }
  | { kind: 'retreat'; from: V3; dist?: number }
  | { kind: 'rotate'; rate: number; axis?: 0 | 1 | 2 }
  | { kind: 'tilt'; pitch: number; roll?: number }
  | { kind: 'orbit'; center: V3; radius: number; rate: number; phase?: number; lift?: number }
  | { kind: 'enlarge'; scale?: number }
  | { kind: 'shrink'; scale?: number }
  | { kind: 'follow'; target: V3; offset?: V3 }
  | { kind: 'align'; origin: V3; index: number; spacing: number; axis?: 0 | 1 | 2 }
  | { kind: 'separate'; others: V3[]; radius: number }
  | { kind: 'combine'; center: V3; index: number; count: number }
  | { kind: 'transfer'; from: V3; to: V3; progress: number; arc?: number }
  | { kind: 'expand'; front: V3; scale?: number }
  | { kind: 'return' }
  | { kind: 'dissolve' };

/** Spring stiffness per behaviour: quick for touches, unhurried for idle life. */
export const OMEGA = {
  slow: 3.2,
  calm: 5.5,
  brisk: 8,
  snap: 12,
} as const;

export function body3(home: V3, s = 1, a = 0): Body3 {
  return { p: [...home], v: [0, 0, 0], r: [0, 0, 0], w: [0, 0, 0], s, sv: 0, a, av: 0, home: [...home] };
}

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
const lerp = (a: V3, b: V3, k: number): V3 => add(a, mul(sub(b, a), k));

type Of<K extends Behaviour['kind']> = Extract<Behaviour, { kind: K }>;
type Rule<K extends Behaviour['kind']> = (b: Body3, beh: Of<K>, t: number, rest: Target) => Target;

/** One rule per movement: where it wants the body at time t. */
const RULES: { [K in Behaviour['kind']]: Rule<K> } = {
  materialize: (_b, _beh, _t, rest) => rest,
  float: (b, beh, t, rest) => {
    const amp = beh.amp ?? 0.025;
    const rate = beh.rate ?? 0.9;
    const k = beh.seed ?? 0;
    return {
      ...rest,
      p: add(b.home, [Math.sin(t * rate * 0.7 + k) * amp * 0.4, Math.sin(t * rate + k * 1.7) * amp, 0]),
      r: [Math.sin(t * rate * 0.5 + k) * 0.06, 0, Math.sin(t * rate * 0.6 + k * 2.3) * 0.03],
      omega: OMEGA.slow,
    };
  },
  approach: (b, beh, _t, rest) => {
    const d = sub(beh.to, b.home);
    const n = len(d);
    const stop = beh.stop ?? 0;
    const p = n <= stop || n < 1e-9 ? b.home : add(b.home, mul(d, (n - stop) / n));
    return { ...rest, p, omega: OMEGA.brisk };
  },
  retreat: (b, beh, _t, rest) => {
    const d = sub(b.home, beh.from);
    const n = len(d) || 1;
    return { ...rest, p: add(b.home, mul(d, (beh.dist ?? 0.4) / n)), s: 0.85, a: 0.7 };
  },
  rotate: (_b, beh, t, rest) => {
    const r: V3 = [0, 0, 0];
    r[beh.axis ?? 0] = t * beh.rate;
    return { ...rest, r, omega: OMEGA.snap };
  },
  tilt: (_b, beh, _t, rest) => ({ ...rest, r: [0, beh.pitch, beh.roll ?? 0] }),
  orbit: (_b, beh, t, rest) => {
    const ang = t * beh.rate + (beh.phase ?? 0);
    return { ...rest, p: add(beh.center, [Math.sin(ang) * beh.radius, beh.lift ?? 0, Math.cos(ang) * beh.radius]), r: [ang, 0, 0], omega: OMEGA.brisk };
  },
  enlarge: (b, beh, _t, rest) => ({ ...rest, p: b.p, s: beh.scale ?? 1.4, omega: OMEGA.brisk }),
  shrink: (b, beh, _t, rest) => ({ ...rest, p: b.p, s: beh.scale ?? 0.6, omega: OMEGA.brisk }),
  follow: (_b, beh, _t, rest) => ({ ...rest, p: add(beh.target, beh.offset ?? [0, 0, 0]) }),
  align: (_b, beh, _t, rest) => {
    const off: V3 = [0, 0, 0];
    off[beh.axis ?? 0] = beh.index * beh.spacing;
    return { ...rest, p: add(beh.origin, off), omega: OMEGA.brisk };
  },
  separate: (b, beh, _t, rest) => {
    const push = beh.others.reduce<V3>((acc, o) => {
      const d = sub(b.home, o);
      const n = len(d);
      if (n >= beh.radius || n < 1e-6) return acc;
      return add(acc, mul(d, (beh.radius - n) / n));
    }, [0, 0, 0]);
    return { ...rest, p: add(b.home, push), omega: OMEGA.brisk };
  },
  combine: (_b, beh, _t, rest) => {
    const ang = (beh.index / Math.max(1, beh.count)) * Math.PI * 2;
    return { ...rest, p: add(beh.center, [Math.cos(ang) * 0.06, Math.sin(ang) * 0.06, 0]), s: 0.45, omega: OMEGA.brisk };
  },
  transfer: (_b, beh, _t, rest) => {
    const k = Math.min(1, Math.max(0, beh.progress));
    const lift = Math.sin(k * Math.PI) * (beh.arc ?? 0.18);
    return { ...rest, p: add(lerp(beh.from, beh.to, k), [0, lift, 0]), r: [k * Math.PI, 0, 0], omega: OMEGA.snap };
  },
  expand: (_b, beh, _t, rest) => ({ ...rest, p: beh.front, s: beh.scale ?? 6, omega: OMEGA.brisk }),
  return: (_b, _beh, _t, rest) => rest,
  dissolve: (b, _beh, _t, rest) => ({ ...rest, p: b.p, s: b.s * 1.08, a: 0 }),
};

/** Where this behaviour wants the body at time t. Never mutates the body. */
export function targetOf(b: Body3, beh: Behaviour, t: number): Target {
  const rest: Target = { p: b.home, r: [0, 0, 0], s: 1, a: 1, omega: OMEGA.calm };
  const rule = RULES[beh.kind] as Rule<typeof beh.kind>;
  return rule(b, beh as never, t, rest);
}

/** One critically damped spring step; returns [value, velocity]. */
export function damp(x: number, v: number, to: number, omega: number, dt: number): [number, number] {
  const nv = v + (omega * omega * (to - x) - 2 * omega * v) * dt;
  return [x + nv * dt, nv];
}

/**
 * Moves the body one step toward the target. Velocity is kept across target
 * changes, so an interrupted movement bends into the next one instead of
 * jumping. Long frames are split so a slow phone never overshoots.
 */
export function integrate(b: Body3, to: Target, dt0: number): void {
  const steps = Math.max(1, Math.ceil(dt0 / (1 / 60)));
  const dt = dt0 / steps;
  Array.from({ length: steps }).forEach(() => {
    [0, 1, 2].forEach((k) => {
      [b.p[k], b.v[k]] = damp(b.p[k], b.v[k], to.p[k], to.omega, dt);
      [b.r[k], b.w[k]] = damp(b.r[k], b.w[k], to.r[k], to.omega, dt);
    });
    [b.s, b.sv] = damp(b.s, b.sv, to.s, to.omega, dt);
    [b.a, b.av] = damp(b.a, b.av, to.a, to.omega, dt);
  });
  b.a = Math.min(1, Math.max(0, b.a));
}

/** Advance a body under a behaviour: the one call the engine makes per frame. */
export function drive(b: Body3, beh: Behaviour, t: number, dt: number): void {
  integrate(b, targetOf(b, beh, t), dt);
}

/** Every movement the directive names, so the engine and the tests share one list. */
export const LIBRARY = [
  'materialize', 'float', 'approach', 'retreat', 'rotate', 'tilt', 'orbit', 'enlarge', 'shrink',
  'follow', 'align', 'separate', 'combine', 'transfer', 'expand', 'return', 'dissolve',
] as const;
