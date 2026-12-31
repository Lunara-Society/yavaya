import 'server-only';
import { listen } from '../guides/listen';
import { ANYWAY, BODY_PARTS, ELSEWHERE, ILL, SORROW, TELLING, UNWELL, WRONG } from './care-words';
import { exact, hear, says } from './hear';
import { INTENTS, PHRASES } from './intents';
import { bodyIn, meaningOf, shelfOf, type Meaning, type Shelf } from './meaning';
import { talk, type About, type Say } from './talk';

/**
 * Is it about somebody's body? Then she says what she cannot do and who can. What she learned for everything (hear.ts) hears
 * it in single words: "tengo un bulto en el seno" sounded to her like cooking, and "otra persona me toma el turno" like a pill.
 * Here it is gone over, from what is surest to what is least: the words that people use for it (care-words.ts); how much
 * every word of the message tells of it, which she learned from thousands of sentences (scripts/roxi-meaning); and how near
 * the whole of it is to ways of telling it. It only decides who has to answer: what she answers does not change.
 *
 * How well it goes, on questions that nobody had used to make it: docs/roxi/WRITING.md.
 */
const lines = { anyway: ANYWAY, ill: ILL, part: BODY_PARTS, wrong: WRONG, elsewhere: ELSEWHERE, unwell: UNWELL, sorrow: SORROW };
const exactly = Object.fromEntries(Object.entries(lines).map(([which, all]) => [which, all.map(exact)])) as Record<keyof typeof lines, Array<ReturnType<typeof exact>>>;
type Has = (which: keyof typeof lines) => boolean;
const hasIn = (text: string): Has => { const said = listen(text); return (which) => exactly[which].some((line) => says(said, line)); };
/**
 * By its words: an illness, or something wrong with a part of a body, and nothing that shows that it is about something else.
 * Null: they do not tell. `alone`: she has nothing else for it, and then "me siento mal" is enough.
 */
function byWords(has: Has, alone: boolean): boolean | null {
  if (has('anyway')) return true;
  if (has('elsewhere')) return false;
  return has('ill') || (has('part') && has('wrong')) || (alone && has('unwell')) || null;
}

/** Learned together with the numbers of the words: what these add to them, and what all of them have to make up for. */
const [PART, SOMETHING_WRONG, NOT_WELL, START] = [0.55, 0.84, 1.03, -2.02];
const ENOUGH = 0.5;
const byNumbers = (text: string, has: Has): boolean => (bodyIn(text) ?? START) + (has('part') ? PART : 0) + (has('wrong') ? SOMETHING_WRONG : 0) + (has('unwell') ? NOT_WELL : 0) + START > ENOUGH;

const nearest = (all: Float32Array): number => { let most = 0; for (const one of all) most = Math.max(most, one); return most; };
/** What is said of a life in danger, or by somebody sad, is as near to a body as the body itself. */
const OF_THE_SAME: ReadonlySet<string> = new Set(['health', 'emergency', 'violence', 'self_harm', 'company']);
let [telling, others]: [Shelf | null, Shelf | null] = [null, null];
const nearIt = (meaning: Meaning): number => nearest((telling ??= shelfOf([...PHRASES.health!.split('|'), ...TELLING]))(meaning));
const nearAnother = (meaning: Meaning): number => nearest((others ??= shelfOf(INTENTS.filter((what) => !OF_THE_SAME.has(what)).flatMap((what) => PHRASES[what]!.split('|'))))(meaning));
/** How near it is to somebody telling of their body, from 0 to 1. Without the table of meanings, 0: the words decide alone. */
export const nearTheBody = (text: string): number => { const meaning = meaningOf(text); return meaning ? nearIt(meaning) : 0; };

/** Almost the same as one of the ways of telling it; near enough when she had suspected it by herself; and near enough when its words say so. */
const [THE_SAME, SUSPECTED, NEAR_ENOUGH] = [0.8, 0.6, 0.42];
/** It may be a little nearer to something that she does. */
const A_LITTLE = 0.1;
function isAboutIt(text: string, alone: boolean, suspected: boolean): boolean {
  const has = hasIn(text);
  const [words, meaning] = [byWords(has, alone), meaningOf(text)];
  if (words !== null || !meaning) return words ?? suspected;
  const near = nearIt(meaning);
  return near >= THE_SAME || (suspected && near >= SUSPECTED) || (near >= NEAR_ENOUGH && byNumbers(text, has) && near >= nearAnother(meaning) - A_LITTLE);
}

/** A lesson is not about this: what is said of a body is checked with an official source by the team (school/check.ts). */
export const aboutTheBody = (text: string): boolean => isAboutIt(text, false, false);

/** She heard it for herself, and not only a word of it; and what she is this sure of is no guess. */
export const HEARD = 0.5;
const NO_DOUBT = 0.9;
/** What she guesses with her general ear. The rest she reads by exact words: a sum with its numbers, a note, a danger. */
const GUESSED: ReadonlySet<Say['do']> = new Set<Say['do']>(['lost', 'choose', 'guide', 'ask_country', 'ask']);
/** She may be hearing somebody who is sad. Then only an illness said by its name goes to a doctor; the rest is listened to. */
const MAY_BE_SAD = 0.3;

type Talked = ReturnType<typeof talk>;
/** What she says to the last of these messages (talk.ts), gone over: "ask a doctor" where it belongs and only there, and somebody sad is listened to. Any danger stays. */
export function talkWithCare(messages: readonly string[], about: About): Talked {
  const say = talk(messages, about);
  const suspected = say.do === 'words' && say.key === 'health';
  if (!suspected && !GUESSED.has(say.do)) return say;
  const text = messages[messages.length - 1] ?? '';
  const heard = hear(text);
  const [sure, has] = [heard[0]?.sure ?? 0, hasIn(text)];
  const instead = (other: Say): Talked => ({ ...other, ...(say.country ? { country: say.country } : {}) });
  const alone = suspected || say.do === 'lost' || say.do === 'choose';
  const guess = alone || sure < NO_DOUBT;
  const ill = byWords(has, false) === true;
  if (guess && !ill && has('sorrow')) return say.do === 'guide' && say.id === 'company' ? say : instead({ do: 'guide', id: 'company' });
  if (suspected && sure >= HEARD) return say;
  const sad = heard.some((one) => one.what === 'company' && one.sure >= MAY_BE_SAD);
  const itIs = sad ? ill : guess ? isAboutIt(text, alone, suspected) : has('anyway') || nearTheBody(text) >= THE_SAME;
  if (itIs === suspected) return say;
  // It only sounded like an illness. Somebody who is sad is heard in what else it sounded like.
  return instead(itIs ? { do: 'words', key: 'health' } : heard[0]?.what === 'company' ? { do: 'guide', id: 'company' } : { do: 'lost' });
}
