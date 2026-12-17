/**
 * When Roxi is on screen, as pure data so it can be tested without a phone.
 *
 * She has three clips (AX-D086): she appears, idles in a loop, and leaves. The owner's
 * rule (NEW_APP_PLAN.md): she greets the member when the app opens, then leaves; the Roxi
 * button brings her back; she stays while she helps and leaves when done.
 *
 * Except for the explicit Mercadito shortcut, a clip is never cut short: asking her to leave while she is still appearing waits until
 * she has appeared, and calling her while she is leaving brings her back once she has left.
 */
export type Phase = 'hidden' | 'appearing' | 'idle' | 'leaving';

export type Presence = {
  phase: Phase;
  /** Set when she was asked to leave before she finished appearing. */
  leaveAfterAppear: boolean;
  /** Set when she was called back before she finished leaving. */
  returnAfterLeave: boolean;
};

export type PresenceEvent =
  /** The app opened, or the member tapped the Roxi button. */
  | { type: 'call' }
  /** The greeting is over, or the conversation ended. */
  | { type: 'dismiss' }
  /** The appear clip reached its last frame. */
  | { type: 'appeared' }
  /** The disappear clip reached its last frame. */
  | { type: 'left' }
  /** Explicit shortcut while greeting. The stage hides it during a conversation. */
  | { type: 'market' };

export const HIDDEN: Presence = { phase: 'hidden', leaveAfterAppear: false, returnAfterLeave: false };

const APPEARING: Presence = { ...HIDDEN, phase: 'appearing' };
const IDLE: Presence = { ...HIDDEN, phase: 'idle' };
const LEAVING: Presence = { ...HIDDEN, phase: 'leaving' };

/** For each event, what each phase becomes. */
const STEP: Record<PresenceEvent['type'], Record<Phase, (s: Presence) => Presence>> = {
  market: {
    hidden: () => HIDDEN,
    appearing: () => HIDDEN,
    idle: () => HIDDEN,
    leaving: () => HIDDEN,
  },
  call: {
    hidden: () => APPEARING,
    // Appearing or already here: she stays.
    appearing: (s) => ({ ...s, leaveAfterAppear: false }),
    idle: (s) => s,
    leaving: (s) => ({ ...s, returnAfterLeave: true }),
  },
  dismiss: {
    hidden: (s) => s,
    appearing: (s) => ({ ...s, leaveAfterAppear: true }),
    idle: () => LEAVING,
    leaving: (s) => ({ ...s, returnAfterLeave: false }),
  },
  appeared: {
    hidden: (s) => s,
    appearing: (s) => (s.leaveAfterAppear ? LEAVING : IDLE),
    idle: (s) => s,
    leaving: (s) => s,
  },
  left: {
    hidden: (s) => s,
    appearing: (s) => s,
    idle: (s) => s,
    leaving: (s) => (s.returnAfterLeave ? APPEARING : HIDDEN),
  },
};

export const next = (state: Presence, event: PresenceEvent): Presence => STEP[event.type][state.phase](state);

/** Whether the Roxi button calls her (she is away or leaving) or ends her visit (she is here). */
export const buttonCalls = (state: Presence): boolean =>
  state.phase === 'hidden' || (state.phase === 'leaving' && !state.returnAfterLeave);
