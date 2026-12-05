import { civilizationById, CIVILIZATIONS, type CivilizationId } from '../../civilizations/registry.ts';
import type { Emotion } from '../behavior.ts';
import { INTENT, readIntent, type Intent } from './intent.ts';

/**
 * Roxi Core (Omnis IV): the orchestration that turns what the member said
 * into a plan, through these layers:
 *
 * - perception: the words (core/intent.ts) and the screen they were said on;
 * - context: whether the member is signed in, whether the conversational
 *   agent is available on their plan;
 * - intention: one intent, with a confidence;
 * - reasoning, cost-aware: routine intents are handled here, on the phone,
 *   at no cost; only what needs real reasoning goes to the agent (a paid
 *   model with tools). Navigation, greetings and searches never reach it;
 * - action, validated: every action is checked against what Roxi may do. She
 *   reads, finds, opens and prepares; she never publishes, pays or sends;
 * - emotion: a restrained mood for her body (roxi/behavior.ts);
 * - communication: whether to speak at all. She speaks only when spoken to,
 *   says little, and stays silent while the member is still typing.
 *
 * Pure: it decides, it does not do. The screen carries the plan out.
 */
export type Context = {
  /** The member pressed send (true) or is still typing (false). */
  submitted: boolean;
  signedIn: boolean;
  /** The conversational agent can be reached on this member's plan and device. */
  agentAvailable: boolean;
};

export type Action =
  | { do: 'open'; civ: CivilizationId; target: { kind: 'district'; id: string } | { kind: 'web'; path: string } }
  | { do: 'home' }
  | { do: 'search'; civ: CivilizationId | null; scopes: readonly string[]; query: string }
  | { do: 'handoff'; text: string };

export type Plan = {
  intent: Intent;
  actions: Action[];
  /** One short line, or null to stay silent. */
  say: string | null;
  emotion: Emotion;
  /** Where the thinking happens: on the phone, or with the agent (paid). */
  cost: 'local' | 'agent';
};

/** What Roxi may do herself. Publishing, paying and sending are the member's own taps, always. */
export const ALLOWED: ReadonlySet<Action['do']> = new Set(['open', 'home', 'search', 'handoff']);

/** Every scope the server can search (platform/src/server/domains/roxi/service.ts). */
const SERVER_SCOPES: ReadonlySet<string> = new Set(CIVILIZATIONS.flatMap((c) => c.scopes));

/** Deterministic validation: an action Roxi may take, aimed at something that exists. */
export function validate(a: Action, ctx: Context): { ok: true } | { ok: false; reason: 'not_allowed' | 'unknown' | 'signed_out' } {
  if (!ALLOWED.has(a.do)) return { ok: false, reason: 'not_allowed' };
  if (a.do === 'open' && !civilizationById(a.civ)) return { ok: false, reason: 'unknown' };
  if (a.do === 'search') {
    if (!a.scopes.length || !a.scopes.every((s) => SERVER_SCOPES.has(s))) return { ok: false, reason: 'unknown' };
    if (!ctx.signedIn) return { ok: false, reason: 'signed_out' };
  }
  return { ok: true };
}

const EMOTION: Readonly<Record<Intent['kind'], Emotion>> = {
  open: 'focused', find: 'focused', greet: 'warm', home: 'calm', urgent: 'concerned', ask: 'calm',
};

/** All record searches, for a need whose civilization is not clear. */
const ALL_SCOPES: readonly string[] = [...SERVER_SCOPES];

const SIGNED_OUT = 'Entra a tu cuenta (Más → Tu cuenta) y lo busco por ti.';
const URGENT_LINE = 'Si una vida está en peligro, llama ya a los servicios de emergencia de tu país.';

type Local = (actions: Action[], line: string | null) => Plan;
type Planner = (intent: Intent, text: string, ctx: Context, local: Local) => Plan;

const openPlan = (id: CivilizationId, local: Local): Plan => {
  const civ = civilizationById(id);
  return civ ? local([{ do: 'open', civ: civ.id, target: civ.open }], `Te llevo a ${civ.name}.`) : local([], null);
};

/** One planner per intent: what Roxi does for it, and what she says. */
const PLANNERS: Readonly<Record<Intent['kind'], Planner>> = {
  open: (intent, _text, _ctx, local) => (intent.kind === 'open' ? openPlan(intent.civ, local) : local([], null)),
  home: (_intent, _text, _ctx, local) => local([{ do: 'home' }], null),
  greet: (_intent, _text, _ctx, local) => local([], 'Hola. Dime qué buscas y te llevo.'),
  urgent: (intent, _text, _ctx, local) => {
    const civ = intent.kind === 'urgent' && intent.civ ? civilizationById(intent.civ) : undefined;
    return local(civ ? [{ do: 'open', civ: civ.id, target: civ.open }] : [], URGENT_LINE);
  },
  find: (intent, _text, _ctx, local) => {
    if (intent.kind !== 'find') return local([], null);
    const civ = intent.civ ? civilizationById(intent.civ) : undefined;
    const placed = Boolean(civ?.scopes.length);
    const scopes = placed && civ ? civ.scopes : ALL_SCOPES;
    const where = placed && civ ? ` en ${civ.name}` : '';
    return local([{ do: 'search', civ: civ?.id ?? null, scopes, query: intent.query }], `Busco «${intent.query}»${where}.`);
  },
  ask: (intent, text, ctx, local) => {
    // Real reasoning: the agent, when it is there and the member asked (never while typing).
    if (ctx.agentAvailable && ctx.submitted && intent.confidence < INTENT.actOn) {
      return { intent, actions: [{ do: 'handoff', text }], say: null, emotion: EMOTION.ask, cost: 'agent' };
    }
    // No agent: still useful, locally: look through every record search with the words.
    const words = text.trim();
    return local(words ? [{ do: 'search', civ: null, scopes: ALL_SCOPES, query: words }] : [], null);
  },
};

/** The plan for what the member said. */
export function plan(text: string, ctx: Context): Plan {
  const intent = readIntent(text);
  const emotion = EMOTION[intent.kind];
  const local: Local = (actions, line) => {
    const valid = actions.filter((a) => validate(a, ctx).ok);
    const blocked = actions.some((a) => {
      const v = validate(a, ctx);
      return !v.ok && v.reason === 'signed_out';
    });
    const said = blocked ? SIGNED_OUT : line;
    return { intent, actions: valid, say: ctx.submitted ? said : null, emotion, cost: 'local' };
  };
  return PLANNERS[intent.kind](intent, text, ctx, local);
}
