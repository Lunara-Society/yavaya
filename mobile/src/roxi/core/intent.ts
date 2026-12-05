/* eslint-disable ts-patterns/no-magic-numbers -- confidence levels and weights, named in the INTENT table */
import { CIVILIZATIONS, type Civilization, type CivilizationId } from '../../civilizations/registry.ts';

/**
 * Roxi Core, perception of words (Omnis IV): a local, deterministic reader of
 * what the member typed or said. It answers routine requests (go somewhere,
 * find something in a civilization, a greeting, an urgent need) on the phone,
 * at no cost and with no delay. Anything it is not sure of is handed to the
 * conversational agent, which reasons with real tools (core/router.ts).
 *
 * It never guesses past its evidence: a request it cannot place with enough
 * confidence becomes `ask`, never a wrong action.
 */
export type Intent =
  | { kind: 'open'; civ: CivilizationId; confidence: number }
  | { kind: 'find'; civ: CivilizationId | null; query: string; confidence: number }
  | { kind: 'greet'; confidence: number }
  | { kind: 'home'; confidence: number }
  | { kind: 'urgent'; civ: CivilizationId | null; query: string; confidence: number }
  | { kind: 'ask'; text: string; confidence: number };

export const INTENT = {
  /** A civilization named on its own, or after a "go to" verb. */
  open: 0.95,
  /** A search whose civilization is clear from its words. */
  findPlaced: 0.8,
  /** A search with no clear civilization: still local (all scopes), a little less sure. */
  findOpen: 0.65,
  greet: 0.9,
  home: 0.9,
  urgent: 0.85,
  /** Below this the router hands the request to the agent. */
  actOn: 0.6,
} as const;

/** Combining accent marks left by NFD: matches the mark in "é" (e + ´), not the letter "e". */
const ACCENTS = /[\u0300-\u036f]/g;
/** Punctuation dropped from a request: matches "¿", "?", "¡", "!", ".", ",", ";", ":"; keeps letters such as "ñ". */
const PUNCTUATION = /[¿?¡!.,;:]/g;
/** Runs of white space: matches "  " and a tab, collapsed to one space; does not match "a". */
const SPACES = /\s+/g;

/** Lower case, no accents, no punctuation, single spaces. */
export function normal(text: string): string {
  return text.normalize('NFD').replace(ACCENTS, '').toLowerCase().replace(PUNCTUATION, ' ').replace(SPACES, ' ').trim();
}

const GO = ['abre', 'abrir', 'ir a', 've a', 'vamos a', 'llevame a', 'muestrame', 'ensename', 'entra a', 'open', 'go to', 'show me'];
const FIND = ['busco', 'buscar', 'busca', 'necesito', 'quiero', 'quisiera', 'hay', 'donde', 'encuentra', 'encontrar', 'find', 'looking for', 'i need', 'i want'];
const GREET = ['hola', 'buenos dias', 'buenas tardes', 'buenas noches', 'buenas', 'hey', 'hello', 'hi', 'que tal', 'saludos'];
const HOME = ['inicio', 'volver al inicio', 'pantalla principal', 'home'];
const URGENT = ['urgente', 'emergencia', 'auxilio', 'socorro', 'accidente', 'ayuda ya', 'rapido por favor', 'emergency', 'urgent'];
/** Words that carry no search meaning on their own. */
const FILLER = new Set(['un', 'una', 'unos', 'unas', 'el', 'la', 'los', 'las', 'de', 'del', 'en', 'para', 'por', 'que', 'me', 'mi', 'a', 'y', 'o', 'con', 'algo', 'alguien', 'cerca', 'aqui', 'a', 'the', 'an', 'for', 'some', 'near', 'me']);

const has = (text: string, phrase: string): boolean => ` ${text} `.includes(` ${phrase} `);
const startsWithAny = (text: string, list: readonly string[]): string | undefined => list.find((p) => text === p || text.startsWith(`${p} `));

/**
 * Words that say what someone does, not what it is about ("vendo", "compro"):
 * they point at Mercadito only weakly, so "vendo semilla de maíz" goes to Campo.
 */
const GENERIC = new Set(['comprar', 'compro', 'vender', 'vendo', 'venta', 'precio', 'buy', 'sell', 'ayuda', 'help']);
const GENERIC_WEIGHT = 0.5;

/** How strongly the words point at each civilization: its words present, generic ones counting half. */
function placeOf(text: string): { civ: Civilization | null; hits: number } {
  const weight = (w: string) => (GENERIC.has(normal(w)) ? GENERIC_WEIGHT : 1);
  const scored = CIVILIZATIONS.map((c) => ({ c, hits: c.words.filter((w) => has(text, normal(w))).reduce((sum, w) => sum + weight(w), 0) }));
  const best = scored.reduce((a, b) => (b.hits > a.hits ? b : a), { c: null as Civilization | null, hits: 0 });
  const tied = scored.filter((s) => s.hits === best.hits && s.hits > 0).length > 1;
  return tied ? { civ: null, hits: best.hits } : { civ: best.c, hits: best.hits };
}

/** A civilization named exactly (its name, or one of its words when that is all the member wrote). */
function named(rest: string): Civilization | undefined {
  return CIVILIZATIONS.find((c) => normal(c.name) === rest || normal(c.id) === rest)
    ?? CIVILIZATIONS.find((c) => c.words.slice(0, 2).some((w) => normal(w) === rest));
}

/** The words left for searching, without the verbs, fillers and the civilization's own name (its scope already says it). */
function queryOf(text: string, verb: string | undefined, civ?: Civilization | null): string {
  const rest = verb ? text.slice(verb.length).trim() : text;
  const words = rest.split(' ').filter((w) => w && !FILLER.has(w));
  const names = new Set(civ ? [...normal(civ.name).split(' '), civ.id] : []);
  const kept = words.filter((w) => !names.has(w));
  return (kept.length ? kept : words).join(' ');
}

export function readIntent(raw: string): Intent {
  const text = normal(raw);
  if (!text) return { kind: 'ask', text: raw, confidence: 0 };
  if (URGENT.some((u) => has(text, u))) {
    const place = placeOf(text);
    return { kind: 'urgent', civ: place.civ?.id ?? null, query: queryOf(text, undefined), confidence: INTENT.urgent };
  }
  if (HOME.includes(text)) return { kind: 'home', confidence: INTENT.home };
  if (GREET.includes(text)) return { kind: 'greet', confidence: INTENT.greet };
  const go = startsWithAny(text, GO);
  const target = named(go ? text.slice(go.length).trim() : text);
  if (target) return { kind: 'open', civ: target.id, confidence: INTENT.open };
  const verb = startsWithAny(text, FIND);
  const words = text.split(' ').length;
  // A question about Roxi, reasons or advice needs the agent; a short need is a search.
  const looksLikeQuestion = raw.includes('?') && (has(text, 'por que') || has(text, 'como') || has(text, 'cual') || has(text, 'que es') || has(text, 'why') || has(text, 'how'));
  if (looksLikeQuestion || words > 12) return { kind: 'ask', text: raw, confidence: 0.3 };
  const place = placeOf(text);
  const query = queryOf(text, verb, place.civ);
  if (!query) return { kind: 'ask', text: raw, confidence: 0.2 };
  if (place.civ) return { kind: 'find', civ: place.civ.id, query, confidence: INTENT.findPlaced };
  if (verb || words <= 4) return { kind: 'find', civ: null, query, confidence: INTENT.findOpen };
  return { kind: 'ask', text: raw, confidence: 0.4 };
}
