import { plain } from '../ask/listen.ts';
import { FILLERS, HELPS, HINDERS, NUMBERS, OF_THE_JOB, QUESTIONS, type Help, type Hinder, type JobKind, type Question } from '../words/interview.ts';

/**
 * What can be seen in an answer that somebody said out loud: that they told something that happened, gave a number, said what
 * they did; and what gets in its way. Simple rules in the open. A person listens better, and the screen says so.
 */
export type Tone = 'good' | 'care';
export type Said = { text: string; tone: Tone | null };
export type Look = { said: Said[]; good: Help[]; better: Hinder[]; filler: { word: string; times: number } | null };

type Span = readonly [from: number, to: number];
const SPACES = /\s+/;
/** What is not a letter or a number. Matches the comma of "años,"; rejects "ñ". Tester: https://regex101.com/?flavor=javascript&flags=gu&regex=%5B%5E%5Cp%7BL%7D%5Cp%7BN%7D%5D */
const MARKS = /[^\p{L}\p{N}]/gu;
/** A number in figures. Matches "60" and "3.500"; rejects "a60". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Cd%5B%5Cd.%2C%5D*%24 */
const FIGURES = /^\d[\d.,]*$/;

const wordsOf = (answer: string): string[] => answer.trim().split(SPACES).filter(Boolean);
const bare = (word: string): string => plain(word).replace(MARKS, '');
const fits = (word: string | undefined, want: string): boolean => word !== undefined && (want.endsWith('*') ? word.startsWith(want.slice(0, -1)) : word === want);

/** Everywhere these words are said, one right after the other. */
function whereSaid(words: readonly string[], phrases: readonly string[]): Span[] {
  return phrases.flatMap((phrase) => {
    const wanted = phrase.split(' ');
    return words.flatMap((_, i): Span[] => (wanted.every((want, k) => fits(words[i + k], want)) ? [[i, i + wanted.length]] : []));
  });
}
const numbersIn = (written: readonly string[], words: readonly string[]): Span[] => words.flatMap((word, i): Span[] => (FIGURES.test(written[i]!) || NUMBERS.some((want) => fits(word, want)) ? [[i, Math.min(i + 2, words.length)]] : []));
const fillersIn = (words: readonly string[]): Array<{ word: string; at: Span[] }> => FILLERS.map(({ word, after, not }) => ({
  word,
  at: whereSaid(words, [word]).filter(([from, to]) => (!after || after.includes(words[to] ?? '')) && !(not ?? []).includes(words[from - 1] ?? '')),
}));

/** Fewer than this says too little; many more is a speech. */
const FEW = 18;
const FEW_BRIEF = 5;
const MANY = 170;
/** From here on listeners in Spanish begin to lose the thread (E. Rodero, Media Psychology, 2015). */
export const FAST = 190;
const FILLED = 3;
const SHOWN = 2;

export function lookAt(answer: string, question: Question, pace: number | null): Look {
  const written = wordsOf(answer);
  const words = written.map(bare);
  const helps: Record<Help, Span[]> = {
    story: whereSaid(words, HELPS.story),
    number: question.id === 'ask' ? [] : numbersIn(written, words),
    ended: whereSaid(words, HELPS.ended),
    did: whereSaid(words, HELPS.did),
    asks: question.id === 'ask' ? whereSaid(words, HELPS.asks) : [],
  };
  const fillers = fillersIn(words);
  const filled = fillers.reduce((sum, { at }) => sum + at.length, 0) >= FILLED;
  const most = fillers.reduce((top, next) => (next.at.length > top.at.length ? next : top));
  const blame = whereSaid(words, HINDERS.blame);
  const down = whereSaid(words, HINDERS.down);
  const no = question.id === 'ask' && helps.asks.length === 0 ? whereSaid(words, HINDERS.no) : [];
  const saidNo = question.id === 'ask' && helps.asks.length === 0 && (no.length > 0 || words[0] === 'no');
  const hinders: Record<Hinder, boolean> = {
    blame: blame.length > 0,
    down: down.length > 0,
    no: saidNo,
    short: !saidNo && words.length < (question.brief ? FEW_BRIEF : FEW),
    story: Boolean(question.story) && helps.story.length === 0,
    long: words.length > MANY,
    fast: pace !== null && pace > FAST,
    filler: filled,
  };
  const tones = new Map<number, Tone>();
  const paint = (spans: readonly Span[], tone: Tone) => spans.forEach(([from, to]) => words.slice(from, to).forEach((_, k) => tones.set(from + k, tone)));
  paint(Object.values(helps).flat(), 'good');
  paint([...blame, ...down, ...no, ...(filled ? fillers.flatMap(({ at }) => at) : [])], 'care');
  return {
    said: written.map((text, i) => ({ text, tone: tones.get(i) ?? null })),
    good: (Object.keys(helps) as Help[]).filter((key) => helps[key].length > 0).slice(0, SHOWN),
    better: (Object.keys(hinders) as Hinder[]).filter((key) => hinders[key]).slice(0, SHOWN),
    filler: filled ? { word: most.word, times: most.at.length } : null,
  };
}

/** Who they are first, their questions last; in between what this work asks, and what they have practised least. */
export function interviewOf(kind: JobKind, practised: Readonly<Record<string, number>>): Question[] {
  const least = (ids: readonly string[]) => ids.reduce((low, id) => ((practised[id] ?? 0) < (practised[low] ?? 0) ? id : low));
  const later = ['problem', 'weak', 'when', 'pay', ...(kind === 'first' ? [] : ['left'])];
  return [QUESTIONS.you!, QUESTIONS[least(['why', 'best'])]!, ...OF_THE_JOB[kind], QUESTIONS[least(later)]!, QUESTIONS.ask!];
}

/** What came up most in the whole interview: one thing to take home. */
export function mostOf(looks: readonly Look[]): Hinder | null {
  const all = looks.flatMap(({ better }) => better);
  return all.reduce<Hinder | null>((top, key) => (top === null || all.filter((other) => other === key).length > all.filter((other) => other === top).length ? key : top), null);
}
