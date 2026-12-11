/* eslint-disable ts-patterns/no-magic-numbers -- the engine's physical constants and stage proportions, each named once in the tables below */
/* eslint-disable ts-patterns/no-param-reassign, ts-patterns/no-loop-statements -- a per-frame physics step on the UI thread: it updates one preallocated world in place with plain loops so that sixty frames a second allocate nothing (no garbage-collection pauses mid-gesture) */
/**
 * The Obsidian Gravity engine (the owner's directive, chapters 04 and 05).
 *
 * One spatial engine with interconnected states, not separate pages:
 * - Constellation and Helix (Nexus): the portals ride an elliptical loop
 *   around Roxi, in front of her at the bottom and behind her at the top;
 *   a swipe turns the loop with momentum and it settles with a portal in
 *   front of her.
 * - Contextual Focus: the portal that settles in front (or the one touched)
 *   leaves its place, comes to the foreground and turns into a crystal;
 *   released, it returns to its place.
 * - Intelligent Swarm: left alone, the loop tightens around Roxi and drifts.
 * - Infinite Horizon (Atlas): the portals recede to the horizon behind the globe.
 * - Directo: a fixed grid, for stable, predictable access.
 *
 * Every portal is a body with position, depth, scale and opacity, a mass
 * and a velocity per axis. Each frame they move toward their pose with a
 * critically damped spring (no bouncing, no overshoot), and a deterministic
 * separation pass keeps plates from covering each other. Pure functions on a
 * plain array (worklets on the UI thread; plain functions in the tests).
 */

export type Mode = 'nexus' | 'atlas' | 'directo';
export const MODE_CODE: Record<Mode, number> = { nexus: 0, atlas: 1, directo: 2 };

/** Per body: x, y (px), z (-1 back .. 1 front), s (scale), a (opacity), then their velocities. */
export const BODY = 10;
const X = 0, Y = 1, Z = 2, S = 3, A = 4;
/** Offsets of a body's fields, for readers outside the engine. */
export const B = { x: X, y: Y, z: Z, s: S, a: A } as const;

/** Per body material state, the shader's uniforms: see nexusShaders.ts. */
export const MAT = 9;
export const M = { active: 0, circuit: 1, materialize: 2, pointy: 3, open: 4, fog: 5, pressX: 6, pressY: 7, pressAt: 8 } as const;

/** A plate is 220 x 200 local units; this many px per unit at scale 1, as a share of the screen width. */
export const PLATE = { w: 220, h: 200, unitPerWidth: 0.235 / 200 } as const;

export type Stage = {
  w: number; h: number;
  /** Roxi: centre x, the floor line under her feet, her height. */
  roxiX: number; floorY: number; roxiH: number;
  /** The loop around her. */
  cx: number; cy: number; rx: number; ry: number;
  /** Where a focused portal floats: at her waist, in front. */
  focusX: number; focusY: number;
  /** Directo grid: first row centre and cell size. */
  gridTop: number; gridLeft: number; cellW: number; cellH: number;
  /** Atlas: the horizon line. */
  horizonY: number;
  /** px per local unit at scale 1. */
  unit: number;
  /** Places no portal may cover while Roxi stands there (chapter 11): her face and both hands. */
  clear: number[];
};

/** Roxi's face and hands as shares of her figure (the owner's image 2, 646 x 2048): centre x, centre y, half width, half height. */
export const ROXI_ZONES = [
  [-0.015, 0.1, 0.16, 0.085],
  [-0.425, 0.53, 0.12, 0.06],
  [0.43, 0.53, 0.12, 0.06],
] as const;
/** Her width as a share of her height, from the same image. */
export const ROXI_ASPECT = 646 / 2048;
/** Numbers per clear zone: centre x, centre y, half width, half height. */
export const ZONE = 4;

/**
 * How large the world in front stands, against 1 for a world at the front of the ring: about twice
 * the area of 0.10.6's 1.12, the hero of the screen, still between her hands (AX-D072).
 */
export const FOCUS_SCALE = 1.45;
/** Ring sizes by depth (AX-D072): the front arc larger, the worlds behind her smaller and darker. */
export const RING = { back: 0.42, gain: 0.48, curve: 1.6, fog: 0.72 } as const;

/** Stage proportions, measured on the owner's concept (image 1, 941 x 1672). */
const P = {
  floor: 0.90, roxiH: 0.84,
  // The worlds stand on the floor in an oval round her feet (AX-D078, the owner's approval): her face,
  // body and hands stay clear, and the far side of the oval passes behind her legs.
  cy: 0.79, rx: 0.37, ry: 0.12,
  // The world in front stands on the floor at her feet, in front of her boots.
  focusY: 0.87,
  gridTop: 0.30, gridSide: 16, cellRatio: 0.86,
  horizon: 0.05,
} as const;

export function stageOf(w: number, h: number, top: number, bottom: number): Stage {
  const usable = h - top - bottom;
  const at = (k: number) => top + usable * k;
  const cellW = (w - 2 * P.gridSide) / 4;
  return {
    w, h,
    roxiX: w / 2, floorY: at(P.floor), roxiH: usable * P.roxiH,
    cx: w / 2, cy: at(P.cy), rx: w * P.rx, ry: usable * P.ry,
    focusX: w / 2, focusY: at(P.focusY),
    gridTop: at(P.gridTop), gridLeft: P.gridSide, cellW, cellH: cellW * P.cellRatio,
    horizonY: at(P.horizon),
    unit: w * PLATE.unitPerWidth,
    clear: zonesOf(w / 2, at(P.floor), usable * P.roxiH),
  };
}

/** Her face and hands in screen px, from where she stands and how tall she is. */
export function zonesOf(x: number, floorY: number, height: number): number[] {
  const top = floorY - height;
  const width = height * ROXI_ASPECT;
  return ROXI_ZONES.flatMap(([cx, cy, hw, hh]) => [x + cx * width, top + cy * height, hw * width, hh * height]);
}

/**
 * Chapter 11: a portal in front of Roxi may not sit over her face or her
 * hands. Any that does slides sideways, out of the zone, on the side it is
 * already on. The focused portal is exempt: it is meant to float at her hand.
 */
export function keepClear(poses: number[], n: number, unit: number, skip: number, clear: number[]): void {
  'worklet';
  for (let i = 0; i < n; i++) {
    const o = i * 6;
    if (i === skip || poses[o + 2] < 0 || poses[o + 4] < 0.05) continue;
    const r = PLATE.w * 0.5 * unit * poses[o + 3] * 0.8;
    for (let z = 0; z < clear.length; z += ZONE) {
      const dx = poses[o] - clear[z];
      const reachX = clear[z + 2] + r;
      if (Math.abs(dx) >= reachX || Math.abs(poses[o + 1] - clear[z + 1]) >= clear[z + 3] + r * 0.85) continue;
      poses[o] = clear[z] + (dx < 0 ? -reachX : reachX);
    }
  }
}

/** The loop leaves a gap above her head; this is half the arc it covers. */
export const ARC = 2.88;
/** Physics. */
export const PHYS = {
  omega: 7.5,
  maxDt: 1 / 30,
  friction: 3.2,
  settleVel: 0.02,
  snapOmega: 9,
  dragSlot: 64,
  idleAfter: 7,
  swarmDrift: 0.006,
  separation: 0.9,
} as const;

/** Each portal's mass, fixed and different, so the loop moves like a flock rather than a wheel. */
export function massOf(i: number): number {
  'worklet';
  const h = Math.sin(i * 12.9898) * 43758.5453;
  return 0.85 + 0.45 * (h - Math.floor(h));
}

/** Where portal i sits on the loop (0..1, 0.5 = in front of her) for a phase. */
export function slotOf(i: number, n: number, phase: number): number {
  'worklet';
  const k = i / n + phase;
  return k - Math.floor(k);
}

/** The phase that puts portal i in front of her, nearest to the current phase. */
export function phaseFor(i: number, n: number, phase: number): number {
  'worklet';
  const base = 0.5 - i / n;
  return base + Math.round(phase - base);
}

/** The nearest phase at which some portal stands in front of her. */
export function snapPhase(n: number, phase: number): number {
  'worklet';
  return 0.5 + Math.round((phase - 0.5) * n) / n;
}

/** Which portal stands in front at a snapped phase. */
export function frontOf(n: number, phase: number): number {
  'worklet';
  const i = Math.round((0.5 - phase) * n);
  return ((i % n) + n) % n;
}

/**
 * The portal she presents right now, as the member sees it: the one in focus,
 * or, while a swipe's loop is still settling, the one it is settling on (it has
 * already risen to her hand). -1 while the loop is dragged or coasting.
 * A tap on this portal is a tap on the world in front (AX-D070).
 */
export function frontNow(w: Pick<World, 'mode' | 'focus' | 'dragging' | 'snapping' | 'phaseVel' | 'phase'>, n: number): number {
  'worklet';
  if (w.focus >= 0) return w.focus;
  const coasting = w.snapping === 0 && Math.abs(w.phaseVel) > PHYS.settleVel;
  if (w.mode !== 0 || w.dragging !== 0 || w.snapping === 1 || coasting) return -1;
  return frontOf(n, snapPhase(n, w.phase));
}

/** The pose one body wants: [x, y, z, s, a, fog]. */
export function poseOf(mode: number, i: number, n: number, phase: number, focus: number, idle: number, t: number, st: Stage, out: number[]): void {
  'worklet';
  if (mode === 2) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    out[0] = st.gridLeft + st.cellW * (col + 0.5);
    out[1] = st.gridTop + st.cellH * (row + 0.5);
    out[2] = 0.4; out[3] = (st.cellW * 0.94) / (PLATE.w * st.unit); out[4] = 1; out[5] = 0;
    return;
  }
  if (mode === 1) {
    const u = i / (n - 1) - 0.5;
    out[0] = st.cx + u * st.w * 0.9;
    out[1] = st.horizonY + Math.abs(u) * 34 + Math.sin(t * 0.4 + i) * 2;
    out[2] = -1; out[3] = 0.36; out[4] = 0.55; out[5] = 0.55;
    return;
  }
  if (i === focus) {
    out[0] = st.focusX + Math.sin(t * 0.7) * 3;
    out[1] = st.focusY + Math.sin(t * 0.9) * 4;
    out[2] = 1.2; out[3] = FOCUS_SCALE; out[4] = 1; out[5] = 0;
    return;
  }
  const k = slotOf(i, n, phase + idle * PHYS.swarmDrift * t);
  const ang = (k - 0.5) * 2 * ARC;
  const tighten = 1 - 0.07 * idle;
  const z = Math.cos(ang);
  out[0] = st.cx + st.rx * tighten * Math.sin(ang);
  out[1] = st.cy + st.ry * tighten * z + Math.sin(t * 0.6 + i * 1.7) * 3 * (0.4 + idle);
  out[2] = z;
  const near = (z + 1) * 0.5;
  out[3] = RING.back + RING.gain * Math.pow(near, RING.curve);
  const edge = Math.min(1, Math.max(0, (ARC - Math.abs(ang)) / 0.4));
  out[4] = edge * edge * (3 - 2 * edge);
  out[5] = (1 - near) * RING.fog;
}

/**
 * Keeps plates from covering each other: any two closer than their radii are
 * pushed apart along the line between them, the lighter and deeper one more.
 * Deterministic (fixed order, fixed iterations).
 */
export function separate(poses: number[], n: number, unit: number, skip: number): void {
  'worklet';
  for (let it = 0; it < 2; it++) {
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        if (a === skip || b === skip) continue;
        const ia = a * 6, ib = b * 6;
        if (poses[ia + 4] < 0.05 || poses[ib + 4] < 0.05) continue;
        const dx = poses[ib] - poses[ia];
        const dy = poses[ib + 1] - poses[ia + 1];
        const ra = PLATE.w * 0.5 * unit * poses[ia + 3] * 0.8;
        const rb = PLATE.w * 0.5 * unit * poses[ib + 3] * 0.8;
        const want = (ra + rb) * PHYS.separation;
        // Neighbours on the floor oval stand side by side (AX-D079): their sideways gap counts more.
        const d2 = dx * dx * 0.75 + dy * dy;
        if (d2 >= want * want || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const push = (want - d) / d;
        const wa = poses[ib + 2] >= poses[ia + 2] ? 0.65 : 0.35;
        poses[ia] -= dx * push * wa * 0.5;
        poses[ia + 1] -= dy * push * wa * 0.5;
        poses[ib] += dx * push * (1 - wa) * 0.5;
        poses[ib + 1] += dy * push * (1 - wa) * 0.5;
      }
    }
  }
}

/** One critically damped spring step for value x with velocity v toward target. */
export function spring(x: number, v: number, target: number, omega: number, dt: number): [number, number] {
  'worklet';
  const nv = v + (omega * omega * (target - x) - 2 * omega * v) * dt;
  return [x + nv * dt, nv];
}

/** How lit a portal's scene is in Atlas and Directo; in Nexus it follows depth (undefined here). */
const ACTIVE_BY_MODE: Record<number, number | undefined> = { 1: 0.3, 2: 1 };

export type World = {
  t: number;
  /** snapping: 0 free, 1 turning to a chosen portal, 2 settling after a swipe. */
  phase: number; phaseVel: number; dragging: number; snapping: number;
  focus: number; idle: number; lastTouch: number;
  mode: number; opening: number; openAt: number;
  entry: number;
  /** The worlds' own arrival (0..1): it follows entry, except while the intro holds the home (AX-D079). */
  rise: number;
  /** 1 while the intro film drives entry and rise; the world's own arrival clock waits. */
  held: number;
  /** The portal that came into focus on the last step, or -1. */
  news: number;
  bodies: number[]; mats: number[]; poses: number[];
  /**
   * Per portal, how large it stands when it is not the one in focus (Omnis II,
   * civilizations/arrange.ts): 1 for the places this member uses most, a little
   * less for the rest. Positions never change; only emphasis does.
   */
  scale: number[];
};

export function makeWorld(n: number, st: Stage): World {
  const bodies = new Array(n * BODY).fill(0);
  for (let i = 0; i < n; i++) {
    bodies[i * BODY + X] = st.cx; bodies[i * BODY + Y] = st.cy; bodies[i * BODY + S] = 0.4;
  }
  return {
    t: 0, phase: snapPhase(n, 0.5), phaseVel: 0, dragging: 0, snapping: 0,
    focus: -1, idle: 0, lastTouch: 0,
    mode: 0, opening: -1, openAt: 0, entry: 0, rise: 0, held: 0, news: -1,
    bodies, mats: new Array(n * MAT).fill(0), poses: new Array(n * 6).fill(0),
    scale: new Array(n).fill(1),
  };
}

/**
 * Advances the world by dt. Returns the portal that just came into focus
 * (or -1), so the shell can say its name.
 */
/**
 * The home is kept while a place is open (AX-D071), so it must not come back half-opened: the world
 * that opened returns to its place, nothing is mid-opening, and every plate stands where it belongs.
 */
export function comeBack(w: World, n: number, st: Stage): void {
  'worklet';
  w.opening = -1;
  w.lastTouch = w.t;
  const pose = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    poseOf(w.mode, i, n, w.phase, w.focus, 0, w.t, st, pose);
    const o = i * BODY;
    w.bodies[o + B.x] = pose[0];
    w.bodies[o + B.y] = pose[1];
    w.bodies[o + B.z] = pose[2];
    w.bodies[o + B.s] = pose[3];
    w.bodies[o + B.a] = pose[4];
    w.mats[i * MAT + M.open] = 0;
  }
}

export function step(w: World, n: number, st: Stage, dt0: number, still: boolean): number {
  'worklet';
  const dt = Math.min(dt0, PHYS.maxDt);
  w.t += dt;
  if (w.held === 0) {
    w.entry = still ? 1 : Math.min(1, w.entry + dt / 1.6);
    w.rise = w.entry;
  }
  let focused = -1;
  // A finger on the loop, or a loop coasting after a swipe, lets go of the portal it held:
  // otherwise the old one would float back to her hand while the loop still turns.
  let coasting = false;
  if (w.mode === 0 && w.dragging !== 0) w.focus = -1;
  // The loop's phase: dragged, coasting with friction, then settling on a portal.
  if (w.mode === 0 && w.dragging === 0) {
    if (Math.abs(w.phaseVel) > PHYS.settleVel && w.snapping === 0) {
      coasting = true;
      w.focus = -1;
      w.phase += w.phaseVel * dt;
      w.phaseVel *= Math.exp(-PHYS.friction * dt);
    } else {
      // Once a swipe's loop starts settling it stays settling (2), so it cannot slip back into coasting.
      if (w.snapping === 0 && w.focus < 0) w.snapping = 2;
      const target = w.snapping !== 0 && w.focus >= 0 ? phaseFor(w.focus, n, w.phase) : snapPhase(n, w.phase);
      const r = spring(w.phase, w.phaseVel, target, PHYS.snapOmega, dt);
      w.phase = r[0]; w.phaseVel = r[1];
      if (Math.abs(w.phase - target) < 0.0015 && Math.abs(w.phaseVel) < 0.01) {
        const f = frontOf(n, w.phase);
        if (f !== w.focus || w.snapping !== 0) { w.focus = f; focused = f; }
        w.snapping = 0;
      }
    }
  }
  w.idle = w.mode === 0 && w.dragging === 0 && !still ? Math.min(1, Math.max(0, (w.t - w.lastTouch - PHYS.idleAfter) / 3)) : 0;
  // The portal at her hand: none while the loop moves fast; the chosen one once it slows; and
  // after a swipe, the one the loop is settling on, so the new portal rises as the loop stops.
  const slow = Math.abs(w.phaseVel) <= PHYS.settleVel * 4;
  const landing = w.mode === 0 && w.focus < 0 && w.snapping !== 1 && w.dragging === 0 && !coasting ? frontOf(n, snapPhase(n, w.phase)) : -1;
  const held = Math.max(w.focus, landing);
  const swarmFocus = w.dragging !== 0 || coasting || !slow ? -1 : held;
  const pose = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    poseOf(w.mode, i, n, w.phase, swarmFocus, w.idle, w.t, st, pose);
    if (i === w.opening) {
      const o = Math.min(1, (w.t - w.openAt) / 0.45);
      pose[0] = st.w / 2; pose[1] = st.h * 0.46; pose[2] = 1.5; pose[3] = FOCUS_SCALE + o * 2.2; pose[4] = 1 - Math.max(0, o - 0.7) / 0.3;
    } else if (w.opening >= 0) {
      pose[4] *= 0.3;
    }
    // Emphasis: the places used most stand full size; the one in focus always does.
    if (w.mode === 0 && i !== swarmFocus && i !== w.opening) pose[3] *= w.scale[i] ?? 1;
    for (let k = 0; k < 6; k++) w.poses[i * 6 + k] = pose[k];
  }
  if (w.mode === 0) {
    separate(w.poses, n, st.unit, swarmFocus);
    keepClear(w.poses, n, st.unit, swarmFocus, st.clear);
  }
  for (let i = 0; i < n; i++) {
    const b = i * BODY;
    const om = (still ? 60 : PHYS.omega) / Math.sqrt(massOf(i));
    for (let k = 0; k < 5; k++) {
      const r = spring(w.bodies[b + k], w.bodies[b + 5 + k], w.poses[i * 6 + k], om, dt);
      w.bodies[b + k] = r[0]; w.bodies[b + 5 + k] = r[1];
    }
    // Material states follow the body: the shader receives these numbers.
    const m = i * MAT;
    const stagger = Math.min(1, Math.max(0, w.rise * 1.7 - i * 0.035));
    const isFocus = i === swarmFocus && w.mode === 0;
    const z = w.bodies[b + Z];
    const wantActive = isFocus ? 1 : ACTIVE_BY_MODE[w.mode] ?? 0.5 + 0.38 * (z + 1) * 0.5;
    const ease = 1 - Math.exp(-dt * 6);
    w.mats[m + M.active] += (wantActive - w.mats[m + M.active]) * ease;
    w.mats[m + M.circuit] = Math.min(1, stagger * 1.6);
    w.mats[m + M.materialize] = Math.max(0, Math.min(1, stagger * 1.4 - 0.3));
    w.mats[m + M.pointy] += ((isFocus || i === w.opening ? 1 : 0) - w.mats[m + M.pointy]) * ease;
    w.mats[m + M.open] = i === w.opening ? Math.min(1, (w.t - w.openAt) / 0.45) : w.mats[m + M.open] * (1 - ease);
    w.mats[m + M.fog] += (w.poses[i * 6 + 5] - w.mats[m + M.fog]) * ease;
  }
  w.news = focused;
  return focused;
}

/**
 * Which portal a finger at (x, y) touches: the nearest plate under it, the
 * one in front winning where two overlap. -1 when it touches none.
 */
export function pickAt(w: World, n: number, x: number, y: number, unit: number): number {
  'worklet';
  let best = -1;
  let bestZ = -Infinity;
  for (let i = 0; i < n; i++) {
    const b = i * BODY;
    if (w.bodies[b + A] < 0.25) continue;
    const s = w.bodies[b + S] * unit;
    const dx = (x - w.bodies[b + X]) / (PLATE.w * 0.5 * s * 0.92);
    const dy = (y - w.bodies[b + Y]) / (PLATE.h * 0.5 * s * 0.88);
    if (dx * dx + dy * dy <= 1 && w.bodies[b + Z] > bestZ) {
      best = i;
      bestZ = w.bodies[b + Z];
    }
  }
  return best;
}
