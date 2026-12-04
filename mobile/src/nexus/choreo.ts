/* eslint-disable ts-patterns/no-magic-numbers -- the choreography's beat sheet: each stage's length in seconds, named once below */
/* eslint-disable ts-patterns/no-param-reassign -- the choreography state is one small object advanced in place each frame */
/**
 * Roxi and district choreography (directive, chapter 15).
 *
 * When a district is chosen the scene plays one sequence, the same for every
 * district: Roxi looks at the portal, turns, the portal approaches her hand,
 * aligns above her palm and steadies there, the other districts make room,
 * she presents it to the member, activates it with her other hand, and it
 * reconstructs into the district. Every stage can be interrupted; an
 * interrupted sequence sends the portal home along its current velocity.
 *
 * Roxi's body stages (look, turn, reach) are carried as intents. A body that
 * cannot perform them yet (the photographed Roxi) plays them as short beats,
 * so the portal's part of the sequence is real today and her part switches on
 * as soon as her 3D body exists, with no change here.
 */
import type { Behaviour, V3 } from './motion';

export const STAGES = ['look', 'turn', 'approach', 'align', 'stabilize', 'reposition', 'present', 'activate', 'reconstruct'] as const;
export type StageName = (typeof STAGES)[number];
export type Phase = 'idle' | StageName | 'done' | 'returning';

/** Seconds per stage for a body that can move, and the beat it shrinks to for one that cannot. */
export const BEATS: Record<StageName, { full: number; body?: 'look' | 'turn' | 'reach' }> = {
  look: { full: 0.28, body: 'look' },
  turn: { full: 0.32, body: 'turn' },
  approach: { full: 0.42 },
  align: { full: 0.18, body: 'reach' },
  stabilize: { full: 0.22 },
  reposition: { full: 0.2 },
  present: { full: 0.34 },
  activate: { full: 0.2, body: 'reach' },
  reconstruct: { full: 0.45 },
};
const STILL_BEAT = 0.06;
const RETURN_S = 0.6;

export type Actor = { look: boolean; turn: boolean; reach: boolean };
/** The photographed Roxi: her body cannot move yet. */
export const PHOTO_ROXI: Actor = { look: false, turn: false, reach: false };

export type Choreo = { phase: Phase; portal: number; since: number; contactAt: number };

export function choreo(): Choreo {
  return { phase: 'idle', portal: -1, since: 0, contactAt: -1 };
}

export function lengthOf(stage: StageName, actor: Actor): number {
  const b = BEATS[stage];
  return b.body && !actor[b.body] ? STILL_BEAT : b.full;
}

/** Total seconds from choice to district for this actor. */
export function totalOf(actor: Actor): number {
  return STAGES.reduce((sum, s) => sum + lengthOf(s, actor), 0);
}

export function begin(c: Choreo, portal: number, t: number): void {
  c.phase = STAGES[0];
  c.portal = portal;
  c.since = t;
  c.contactAt = -1;
}

/** Stop wherever the sequence is; the portal goes home. Nothing to stop when idle or done. */
export function interrupt(c: Choreo, t: number): boolean {
  if (c.phase === 'idle' || c.phase === 'done' || c.phase === 'returning') return false;
  c.phase = 'returning';
  c.since = t;
  return true;
}

/**
 * Advance to the stage due at time t. Returns the stages entered on this call,
 * in order, so the caller can fire one-time events (a sound, a ripple).
 */
export function advance(c: Choreo, t: number, actor: Actor): Phase[] {
  const entered: Phase[] = [];
  if (c.phase === 'returning' && t - c.since >= RETURN_S) {
    c.phase = 'idle';
    c.portal = -1;
    entered.push('idle');
  }
  const due = (): void => {
    const i = STAGES.indexOf(c.phase as StageName);
    if (i < 0 || t - c.since < lengthOf(STAGES[i], actor)) return;
    c.since += lengthOf(STAGES[i], actor);
    c.phase = i + 1 < STAGES.length ? STAGES[i + 1] : 'done';
    if (c.phase === 'activate') c.contactAt = c.since;
    entered.push(c.phase);
    due();
  };
  due();
  return entered;
}

/** How far through the current stage, 0 to 1. */
export function progressOf(c: Choreo, t: number, actor: Actor): number {
  const i = STAGES.indexOf(c.phase as StageName);
  if (i < 0) return c.phase === 'returning' ? Math.min(1, (t - c.since) / RETURN_S) : 1;
  return Math.min(1, (t - c.since) / lengthOf(STAGES[i], actor));
}

export type Anchors = { palm: V3; otherHand: V3; eyes: V3; front: V3 };
export type Cue = {
  /** What the chosen portal does now. */
  portal: Behaviour;
  /** Room the other districts must leave around her hand, in metres (0: none). */
  clearRadius: number;
  /** What Roxi's body is asked to do: where to look, which hand reaches. */
  roxi: { lookAt: V3 | null; reach: 'palm' | 'other' | null };
};

const ABOVE_PALM = 0.16;

/** The cue for the current stage: one rule for every district. */
export function cueOf(c: Choreo, a: Anchors, t: number, actor: Actor): Cue {
  const over: V3 = [a.palm[0], a.palm[1] + ABOVE_PALM, a.palm[2]];
  const rest: Cue = { portal: { kind: 'float' }, clearRadius: 0, roxi: { lookAt: null, reach: null } };
  const RULES: Record<Phase, () => Cue> = {
    idle: () => rest,
    done: () => ({ ...rest, portal: { kind: 'expand', front: a.front } }),
    returning: () => ({ ...rest, portal: { kind: 'return' } }),
    look: () => ({ ...rest, roxi: { lookAt: null, reach: null } }),
    turn: () => ({ ...rest, portal: { kind: 'enlarge', scale: 1.1 } }),
    approach: () => ({ ...rest, portal: { kind: 'approach', to: over }, clearRadius: 0.2, roxi: { lookAt: over, reach: 'palm' } }),
    align: () => ({ ...rest, portal: { kind: 'follow', target: over }, clearRadius: 0.3, roxi: { lookAt: over, reach: 'palm' } }),
    stabilize: () => ({ ...rest, portal: { kind: 'follow', target: over, offset: [0, Math.sin(t * 9) * 0.004, 0] }, clearRadius: 0.35, roxi: { lookAt: over, reach: 'palm' } }),
    reposition: () => ({ ...rest, portal: { kind: 'follow', target: over }, clearRadius: 0.45, roxi: { lookAt: a.front, reach: 'palm' } }),
    present: () => ({ ...rest, portal: { kind: 'transfer', from: over, to: a.front, progress: progressOf(c, t, actor) * 0.55, arc: 0.06 }, clearRadius: 0.45, roxi: { lookAt: a.front, reach: 'palm' } }),
    activate: () => ({ ...rest, portal: { kind: 'follow', target: lerp3(over, a.front, 0.55) }, clearRadius: 0.45, roxi: { lookAt: a.front, reach: 'other' } }),
    reconstruct: () => ({ ...rest, portal: { kind: 'expand', front: a.front, scale: 1 + progressOf(c, t, actor) * 5 }, clearRadius: 0.6, roxi: { lookAt: a.front, reach: null } }),
  };
  const cue = RULES[c.phase]();
  if (c.phase === 'look' && actor.look) cue.roxi.lookAt = a.eyes;
  return cue;
}

function lerp3(a: V3, b: V3, k: number): V3 {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
