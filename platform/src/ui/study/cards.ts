import { STUDY } from '@/config/study';

/**
 * Cards to study with (docs/STUDY.md): what somebody wrote in their notebook, turned into questions, and when each one comes back.
 * All of it is on their telephone. Days are whole numbers, and it is always told which one is today.
 */
export type Card = { q: string; a: string; /** How many times in a row it was known. */ box: number; /** The day it comes back. */ due: number };
export type Deck = { id: string; name: string; /** "2027-01-15" */ exam?: string; cards: readonly Card[] };

const DAY = 86_400_000;
/** The day of a moment, where they are. */
export const dayOf = (date: Date): number => Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / DAY);
/** "2027-01-15", as a date field sends it. Tester: https://regex101.com/?flavor=javascript&regex=%5E%28%5Cd%7B4%7D%29-%28%5Cd%7B2%7D%29-%28%5Cd%7B2%7D%29%24 */
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
export function examDay(exam: string | undefined): number | undefined {
  const parts = DATE.exec(exam ?? '');
  const at = parts ? Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : Number.NaN;
  return Number.isNaN(at) ? undefined : Math.floor(at / DAY);
}

/** What stands before a point of a list. Matches "1. ", "2) " and "- "; rejects "1821 fue". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cs*%28%3F%3A%5Cd%7B1%2C3%7D%5B.%29%5D%5Cs%2B%7C%5B-%E2%80%A2*%5D%5Cs%2B%29 */
const POINT = /^\s*(?:\d{1,3}[.)]\s+|[-•*]\s+)/;
/** Who asks and who answers. Matches "P: " and "Pregunta: "; rejects "Pan: ". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%28%3F%3Apregunta%7Cquestion%7Cp%7Cq%29%5Cs*%5B%3A.%29%5D%5Cs* */
const ASKS = /^(?:pregunta|question|p|q)\s*[:.)]\s*/i;
/** The same for the answer. Matches "R: " and "Respuesta: "; rejects "Rosa: ". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%28%3F%3Arespuesta%7Canswer%7Cr%7Ca%29%5Cs*%5B%3A.%29%5D%5Cs* */
const ANSWERS = /^(?:respuesta|answer|r|a)\s*[:.)]\s*/i;
/** What parts a question from its answer, the clearest first: the end of the question, a tab, "=", a dash with its spaces, a colon. */
const PARTS: readonly RegExp[] = [
  // The space after "?". Matches in "¿Capital de Honduras? Tegucigalpa"; rejects "¿Sí?". Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3C%3D%5C%3F%29%5Cs*%5B%3A%3D%E2%80%93%E2%80%94-%5D%3F%5Cs*%28%3F%3D%5CS%29
  /(?<=\?)\s*[:=–—-]?\s*(?=\S)/,
  // A tab, as it comes from a table. Tester: https://regex101.com/?flavor=javascript&regex=%5Ct%2B
  /\t+/,
  // Matches the "=" of "perro = dog"; rejects ">=". Tester: https://regex101.com/?flavor=javascript&regex=%5Cs*%28%3F%3C%21%5B%3C%3E%21%5D%29%3D%2B%5Cs*
  /\s*(?<![<>!])=+\s*/,
  // Matches the " - " of "perro - dog"; rejects "auto-escuela". Tester: https://regex101.com/?flavor=javascript&regex=%5Cs%2B%5B%E2%80%93%E2%80%94-%5D%2B%5Cs%2B
  /\s+[–—-]+\s+/,
  // Matches the ": " of "Agua: H2O"; rejects "8:30". Tester: https://regex101.com/?flavor=javascript&regex=%5Cs*%3A%5Cs%2B
  /\s*:\s+/,
];
const tidy = (text: string): string => text.normalize('NFC').trim().slice(0, STUDY.side);
/** "Dos más dos = 4" → both sides, or none. In a sum the last "=" is the one: "2 + 2 = 1 + 3 = 4" is asked whole. */
function part(line: string): { q: string; a: string } | null {
  for (const sign of PARTS) {
    const found = sign.exec(line);
    if (!found || found.index === 0) continue;
    const [q, a] = [tidy(line.slice(0, found.index)), tidy(line.slice(found.index + found[0].length))];
    if (q && a) return { q, a };
  }
  return null;
}

export type Written = { cards: ReadonlyArray<{ q: string; a: string }>; /** Lines that have no answer yet. */ alone: readonly string[]; /** There were more than fit. */ over: boolean };
/** Notes as people write them: one line for each, or the question and its answer below. */
export function readNotes(text: string): Written {
  const cards = new Map<string, string>();
  const alone: string[] = [];
  let waiting: string | null = null;
  const letGo = () => { if (waiting) alone.push(waiting); waiting = null; };
  for (const raw of text.split('\n')) {
    const line = raw.replace(POINT, '').trim();
    if (!line) continue;
    if (waiting && ANSWERS.test(line)) { cards.set(waiting, tidy(line.replace(ANSWERS, ''))); waiting = null; continue; }
    if (ASKS.test(line)) { letGo(); const asked = line.replace(ASKS, ''); const both = part(asked); if (both) cards.set(both.q, both.a); else waiting = tidy(asked); continue; }
    const both = part(line);
    if (both) { letGo(); cards.set(both.q, both.a); continue; }
    // The question on one line, and what comes under it is the answer.
    if (waiting?.endsWith('?') && !line.endsWith('?')) { cards.set(waiting, tidy(line)); waiting = null; continue; }
    letGo();
    waiting = tidy(line);
  }
  letGo();
  const all = [...cards].filter(([q, a]) => q && a).map(([q, a]) => ({ q, a }));
  return { cards: all.slice(0, STUDY.cards), alone, over: all.length > STUDY.cards };
}
/** The cards as lines again, to change them. */
export const asNotes = (cards: ReadonlyArray<{ q: string; a: string }>): string => cards.map(({ q, a }) => `${q}${q.endsWith('?') ? ' ' : ' = '}${a}`).join('\n');

/** New notes keep what was already learned of the questions that are still there. */
export function withNotes(before: readonly Card[], notes: Written['cards'], today: number): Card[] {
  const known = new Map(before.map((card) => [card.q, card]));
  return notes.map(({ q, a }) => { const card = known.get(q); return card ? { ...card, a } : { q, a, box: 0, due: today }; });
}

/** After an answer: known, it waits longer each time; not known, it begins again today. Before an exam all of them come back the day before. */
export function answered(card: Card, knew: boolean, today: number, exam?: number): Card {
  if (!knew) return { ...card, box: 0, due: today };
  const box = Math.min(card.box + 1, STUDY.waits.length - 1);
  const due = today + STUDY.waits[box]!;
  return { ...card, box, due: exam !== undefined && today < exam && due >= exam ? Math.max(today + 1, exam - 1) : due };
}
/** Which ones are for today: the ones that are known least go first. */
export const forToday = (cards: readonly Card[], today: number): number[] => cards.map((card, i) => ({ card, i })).filter(({ card }) => card.due <= today).sort((a, b) => a.card.box - b.card.box || a.i - b.i).map(({ i }) => i);
/** The line that waits, after an answer to its first one. */
export const nextTurn = (line: readonly number[], knew: boolean): number[] => { const [first, ...rest] = line; return knew || first === undefined ? rest : [...rest.slice(0, STUDY.again), first, ...rest.slice(STUDY.again)]; };
export const learned = (cards: readonly Card[]): number => cards.filter(({ box }) => box >= STUDY.known).length;
/** When the next ones come back, in days from today; none if they are for today or there are none. */
export function nextIn(cards: readonly Card[], today: number): { days: number; many: number } | null {
  const later = cards.filter(({ due }) => due > today);
  if (!later.length) return null;
  const first = Math.min(...later.map(({ due }) => due));
  return { days: first - today, many: later.filter(({ due }) => due === first).length };
}

// Kept on this telephone ------------------------------------------------------------
const HERE = 'yavaya-repaso-1';
const isCard = (one: unknown): one is Card => { const card = one as Card | null; return typeof card === 'object' && card !== null && typeof card.q === 'string' && typeof card.a === 'string' && Number.isInteger(card.box) && Number.isInteger(card.due); };
const isDeck = (one: unknown): one is Deck => { const deck = one as Deck | null; return typeof deck === 'object' && deck !== null && typeof deck.id === 'string' && typeof deck.name === 'string' && Array.isArray(deck.cards) && deck.cards.every(isCard); };
export function keptDecks(): Deck[] { try { const all = JSON.parse(localStorage.getItem(HERE) ?? '[]') as unknown; return Array.isArray(all) ? all.filter(isDeck) : []; } catch { return []; } }
/** False when this telephone does not keep it: then it has to be told. */
export function keepDecks(decks: readonly Deck[]): boolean { try { localStorage.setItem(HERE, JSON.stringify(decks.slice(0, STUDY.sets))); return true; } catch { return false; } }
