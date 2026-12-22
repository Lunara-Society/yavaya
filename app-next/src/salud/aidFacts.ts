import { listen, readCues, scoreOf } from '../ask/listen.ts';
import { AID, AID_CUES, GUIDES, type Guide, type Step, type Topic, type Who } from '../words/aid.ts';

/**
 * How "Primeros auxilios" goes from one step to the next, what it says out loud and what it writes down. What the steps say,
 * and where each one comes from: words/aid.ts and docs/salud/FIRST-AID.md.
 */

/** Where somebody is: in which guide, for whom, and at which step. One past the last step is the end. */
export type Spot = { topic: Topic; who: Who; step: number };

export const TOPICS = Object.keys(GUIDES) as Topic[];
export const isTopic = (name: string | undefined): name is Topic => name !== undefined && Object.hasOwn(GUIDES, name);
export const guideOf = (topic: Topic): Guide => GUIDES[topic];
/** Who it is asked about: a child and a baby are not helped as a grown person is. */
export const whoIn = (topic: Topic): Array<{ value: Who; label: string }> => Object.entries(guideOf(topic).who ?? {}).map(([who, label]) => ({ value: who as Who, label }));

export function stepsOf(topic: Topic, who: Who): readonly Step[] {
  const { steps, child, baby } = guideOf(topic);
  return { adult: steps, child: child ?? steps, baby: baby ?? steps }[who];
}
export const stepAt = ({ topic, who, step }: Spot): Step | undefined => stepsOf(topic, who)[step];

/** Where an answer leads: "blows", "respira/push" or "respira:baby/push". A step that does not exist is the end. */
export function goTo(here: Spot, to: string): Spot {
  const [step, where] = to.split('/').reverse();
  const [topic = here.topic, who = here.who] = (where?.split(':') ?? []) as [Topic?, Who?];
  const steps = stepsOf(topic, who);
  const at = steps.findIndex(({ id }) => id === step);
  return { topic, who, step: at < 0 ? steps.length : at };
}
export const start = (topic: Topic, who?: Who): Spot => ({ topic, who: who ?? 'adult', step: 0 });
/** The next one, when nothing is asked. */
export function after(here: Spot): Spot {
  const next = stepAt(here)?.next;
  return next ? goTo(here, next) : { ...here, step: here.step + 1 };
}
/** The same step for somebody else. */
export const forWho = (here: Spot, who: Who): Spot => goTo({ ...here, who }, stepAt(here)?.id ?? '');

/** ---- What is said ---- */
/** Everything that is not a digit. Matches the "-" of "800-222"; never matches "8". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_DIGITS = /\D/g;
/** Signs a voice stumbles on. Matches "«" in "«¿Me oís?»"; rejects "¿". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5B%C2%AB%C2%BB%5D */
const QUOTES = /[«»]/g;
/** A sentence that is already closed. Matches "Ya." and "¿Tose?"; rejects "Ya". Tester: https://regex101.com/?flavor=javascript&regex=%5B.%3F%21%5D%24 */
const CLOSED = /[.?!]$/;
const NUMBER = '{n}';

export const written = (text: string, number: string): string => text.replaceAll(NUMBER, number);
/** A phone number as it is dialled, one digit after another: "nine, one, one" and not "nine hundred and eleven". */
export const digits = (number: string): string => [...number.replace(NOT_DIGITS, '')].join(' ');
export function aloud({ say, more, no }: Step, number: string): string {
  const lines = [say, more, no && `${AID.dont}: ${no.join('. ')}`].filter((line) => typeof line === 'string');
  return lines.map((line) => written(line, digits(number)).replace(QUOTES, '')).map((line) => (CLOSED.test(line) ? line : `${line}.`)).join(' ');
}

/** ---- What happened, from how they tell it ---- */
const CUES = TOPICS.map((topic) => ({ topic, cues: readCues(AID_CUES[topic]) }));
export function topicOf(text: string): Topic | null {
  const said = listen(text);
  const best = CUES.map(({ topic, cues }) => ({ topic, score: scoreOf(cues, said) })).sort((a, b) => b.score - a.score)[0]!;
  return best.score > 0 ? best.topic : null;
}

/** ---- What the doctor will ask: when, and for how long ---- */
export type Note = { what: string; at: number; /** In seconds, for what begins and ends. */ lasted?: number };
const HOUR_MS = 3_600_000;
const MINUTE_S = 60;
/** What was written down in another emergency is not of this one. */
const FRESH_MS = 12 * HOUR_MS;
export const fresh = (notes: readonly Note[], now: number): Note[] => notes.filter(({ at }) => now - at < FRESH_MS);
/** One note for each thing: what is written again is corrected, not added. */
export const noting = (notes: readonly Note[], note: Note): Note[] => [...fresh(notes, note.at).filter(({ what }) => what !== note.what), note].sort((a, b) => a.at - b.at);

export const hourOf = (at: number): string => new Date(at).toLocaleTimeString('es-NI', { hour: 'numeric', minute: '2-digit' });
export function lengthOf(seconds: number): string {
  const [minutes, rest] = [Math.floor(seconds / MINUTE_S), Math.round(seconds % MINUTE_S)];
  return [minutes > 0 && AID.minutes(minutes), (rest > 0 || minutes === 0) && AID.secondsLong(rest)].filter(Boolean).join(AID.and);
}
export const noteLine = ({ what, at, lasted }: Note): string => (lasted === undefined ? AID.notedAt(what, hourOf(at)) : AID.lasted(what, lengthOf(lasted)));
export const clock = (seconds: number): string => `${Math.floor(seconds / MINUTE_S)}:${String(Math.floor(seconds % MINUTE_S)).padStart(2, '0')}`;

/** ---- Practising the beat ---- */
/** The guidelines' limits. */
export const SLOWEST = 100;
export const FASTEST = 120;
/** After this, whoever taps has stopped and begins again. */
export const STOPPED_MS = 1600;
const LAST = 6;
/** How many a minute, from when each tap came; null until there are enough to say. */
export function rateOf(taps: readonly number[]): number | null {
  const last = taps.slice(-LAST);
  if (last.length < 3) return null;
  return Math.round((MINUTE_S * 1000 * (last.length - 1)) / (last.at(-1)! - last[0]!));
}
export function paceOf(rate: number): 'slow' | 'good' | 'fast' {
  if (rate < SLOWEST) return 'slow';
  return rate > FASTEST ? 'fast' : 'good';
}
