/* eslint-disable ts-patterns/no-magic-numbers -- the BEHAVE table names every timing and strength of her behaviour */
import type { Mind } from '../nexus/roxiPuppet';

/**
 * Roxi's behaviour (Omnis III): one state machine that joins what is
 * happening (a district coming to her, the member touching, a world she is
 * examining, a success, her voice) to how her body moves. Pure and
 * worklet-safe: it runs on the UI thread every frame and is tested under node.
 *
 * Principles it keeps:
 * - Intention before movement: her gaze goes first; her body follows a beat
 *   later, never the other way round.
 * - One act at a time, by priority, and never flickering: a calmer act only
 *   replaces a livelier one after the livelier one has lasted a moment.
 * - Restraint: emotions change her by small amounts (less sway when focused,
 *   a slight lean in when concerned, a little warmth toward the member). No
 *   exaggerated performance.
 * - Her appearance never changes: this only drives the bend of her own
 *   photograph (nexus/roxiPuppet.ts).
 */
export type Act = 'idle' | 'attending' | 'anticipating' | 'examining' | 'acknowledging' | 'listening' | 'thinking' | 'speaking';
export type Emotion = 'calm' | 'warm' | 'focused' | 'concerned';
export type Voice = 'none' | 'listening' | 'thinking' | 'speaking';

export const BEHAVE = {
  /** Seconds her body waits after her gaze moves (intention before movement). */
  anticipateS: 0.22,
  /** How long a new target counts as "coming to her". */
  anticipationS: 0.6,
  /** A calmer act may replace the current one only after this long. */
  minDwellS: 0.4,
  /** How long an acknowledgement lasts (her nod). */
  acknowledgeS: 0.9,
  /** Easing rates, per second: gaze is quick, the body slower. */
  gazeEase: 7,
  bodyEase: 2.2,
  engageEase: 3,
  holdEase: 2,
  moodEase: 1.2,
  /** Where she looks while thinking (aside), -1..1. */
  thinkingLook: -0.35,
  /** A target counts as new when it moves more than this. */
  targetStep: 0.05,
} as const;

/** Priority of each act: higher wins at once; lower waits for the dwell. */
const PRIORITY: Readonly<Record<Act, number>> = {
  idle: 0, attending: 1, examining: 2, anticipating: 3, acknowledging: 4, thinking: 5, listening: 6, speaking: 7,
};

/** How engaged each act keeps her, 0..1. */
const ENGAGE: Readonly<Record<Act, number>> = {
  idle: 0, attending: 1, examining: 1, anticipating: 1, acknowledging: 1, thinking: 0.4, listening: 1, speaking: 1,
};

/** What each emotion does to her: idle sway kept (1 = all), and warmth toward the member (a small tilt and lean). */
const MOOD: Readonly<Record<Emotion, { sway: number; warmth: number }>> = {
  calm: { sway: 1, warmth: 0 },
  warm: { sway: 0.9, warmth: 0.12 },
  focused: { sway: 0.5, warmth: 0 },
  concerned: { sway: 0.4, warmth: 0.06 },
};

export type Behavior = {
  act: Act;
  /** When the current act began (seconds). */
  since: number;
  /** The calmer act waiting to take over, and since when it has been wanted without a break. */
  pending: Act;
  pendingAt: number;
  /** Where her attention is going, and when it last changed. */
  target: number;
  targetAt: number;
  look: number;
  body: number;
  engage: number;
  hold: number;
  nodAt: number;
  sway: number;
  warmth: number;
};

export type Signals = {
  t: number;
  dt: number;
  /** Where her attention should be: -1 her right (screen left) .. 1. */
  target: number;
  /** The member touched the home a moment ago, or the ring is spinning. */
  attending: boolean;
  /** How far into examining the world in front of her (world/living.ts examineOf), 0..1. */
  examine: number;
  /** Something arrived or succeeded this frame: she acknowledges it. */
  news: boolean;
  voice: Voice;
  emotion: Emotion;
  /** Reduced motion: no anticipation, no idle movement beyond breathing. */
  still: boolean;
};

export const REST_BEHAVIOR: Behavior = {
  act: 'idle', since: 0, pending: 'idle', pendingAt: 0, target: 0, targetAt: -100, look: 0, body: 0, engage: 0, hold: 0, nodAt: -100, sway: 1, warmth: 0,
};

function wanted(b: Behavior, s: Signals, nodAt: number, targetAt: number): Act {
  'worklet';
  if (s.voice === 'speaking') return 'speaking';
  if (s.voice === 'listening') return 'listening';
  if (s.voice === 'thinking') return 'thinking';
  if (s.t - nodAt < BEHAVE.acknowledgeS) return 'acknowledging';
  if (!s.still && s.t - targetAt < BEHAVE.anticipationS) return 'anticipating';
  if (s.examine > 0.5) return 'examining';
  if (s.attending) return 'attending';
  return 'idle';
}

function ease(from: number, to: number, rate: number, dt: number): number {
  'worklet';
  return from + (to - from) * Math.min(1, dt * rate);
}

/** One step of her behaviour. */
export function behave(b: Behavior, s: Signals): Behavior {
  'worklet';
  const moved = Math.abs(s.target - b.target) > BEHAVE.targetStep;
  const target = moved ? s.target : b.target;
  const targetAt = moved ? s.t : b.targetAt;
  const nodAt = s.news && s.t - b.nodAt > BEHAVE.acknowledgeS ? s.t : b.nodAt;
  const want = wanted(b, s, nodAt, targetAt);
  const livelier = PRIORITY[want] > PRIORITY[b.act];
  // A calmer act takes over only once it has been wanted without a break for the dwell,
  // and the current act has lasted that long too: a signal that comes and goes never makes her twitch.
  const pending = want;
  const pendingAt = want === b.pending ? b.pendingAt : s.t;
  const settled = s.t - b.since >= BEHAVE.minDwellS && s.t - pendingAt >= BEHAVE.minDwellS;
  const act = want === b.act || livelier || settled ? want : b.act;
  const since = act === b.act ? b.since : s.t;

  const gazeTo = act === 'thinking' ? BEHAVE.thinkingLook : target;
  const mood = MOOD[s.emotion];
  if (s.still) {
    return { act, since, pending, pendingAt, target, targetAt, look: gazeTo, body: gazeTo, engage: ENGAGE[act], hold: 0, nodAt, sway: 0, warmth: mood.warmth };
  }
  // Gaze leads; the body starts only after the anticipation beat.
  const look = ease(b.look, gazeTo, BEHAVE.gazeEase, s.dt);
  const bodyReady = s.t - targetAt >= BEHAVE.anticipateS;
  const body = bodyReady ? ease(b.body, gazeTo, BEHAVE.bodyEase, s.dt) : b.body;
  return {
    act, since, pending, pendingAt, target, targetAt, look, body,
    engage: ease(b.engage, ENGAGE[act], BEHAVE.engageEase, s.dt),
    hold: ease(b.hold, act === 'examining' ? s.examine : 0, BEHAVE.holdEase, s.dt),
    nodAt,
    sway: ease(b.sway, mood.sway, BEHAVE.moodEase, s.dt),
    warmth: ease(b.warmth, mood.warmth, BEHAVE.moodEase, s.dt),
  };
}

/** What the puppet reads (nexus/roxiPuppet.ts poseAt). */
export function mindOf(b: Behavior): Mind {
  'worklet';
  return { look: b.look, nodAt: b.nodAt, engage: b.engage, body: b.body, hold: b.hold, sway: b.sway, warmth: b.warmth };
}
