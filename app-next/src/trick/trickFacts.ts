import { heard, isWord, plain, sound, type Heard, type Token } from '../ask/listen.ts';
import { CHEAP_ENDINGS, CUES, HIDING_LINKS, STEPS_FOR, type SignId, type StepId } from '../words/trick.ts';

/** What gives a message away as a trick, where on it, and what to do. It reads words; it cannot know who wrote them. */

export type Span = readonly [from: number, to: number];
export type Sign = { id: SignId; weight: number; at: Span[] };
export type Level = 'threat' | 'many' | 'some' | 'key' | 'none';
export type Reading = { signs: Sign[]; level: Level; score: number; steps: StepId[] };

type Placed = Token & { from: number; to: number; sentence: number };
/** One word or number. Matches "hola" and "15" in "¡hola, 15!". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5Ba-z0-9%5D%2B */
const WORDS = /[a-z0-9]+/g;
/** Where a sentence ends: matches ". " and a new line; rejects the dots of "3.50" and "bit.ly/x". Tester: https://regex101.com/?flavor=javascript&regex=%5B.!%3F%5D%28%3F%3D%5Cs%29%7C%5Cn */
const SENTENCE_ENDS = /[.!?](?=\s)|\n/;

function place(text: string): Placed[] {
  const flat = plain(text);
  return [...flat.matchAll(WORDS)].reduce<Placed[]>((all, { 0: letters, index }) => {
    const last = all.at(-1);
    const sentence = last ? last.sentence + (SENTENCE_ENDS.test(flat.slice(last.to, index)) ? 1 : 0) : 0;
    return [...all, { letters, sound: sound(letters), from: index, to: index + letters.length, sentence }];
  }, []);
}

/** The words of a cue stand at most this many words from the first to the last. */
const NEAR = 9;
/** "No comparta su código" is good advice, not a trick. */
const DENIALS = ['no', 'nunca', 'jamas'];
const BEFORE = 3;

const cues = Object.entries(CUES).map(([id, { weight, said }]) => ({ id: id as SignId, weight, said: said.map((line) => line.split(' ')) }));
const vocabulary = new Map<string, Heard>(cues.flatMap(({ said }) => said.flat()).map((word) => [word, heard(word)]));

/** Where the words of a cue are all near each other in one sentence, each time a different word of the message. */
function whereSaid(words: readonly string[], found: ReadonlyMap<string, number[]>, all: readonly Placed[]): Span[] {
  const [first, ...others] = words;
  const starts = found.get(first!) ?? [];
  return starts.flatMap((start): Span[] => {
    const used = others.reduce<number[] | null>((taken, word) => {
      if (!taken) return null;
      const near = (found.get(word) ?? []).filter((i) => !taken.includes(i) && Math.abs(i - start) < NEAR && all[i]!.sentence === all[start]!.sentence);
      const closest = near.sort((a, b) => Math.abs(a - start) - Math.abs(b - start))[0];
      return closest === undefined ? null : [...taken, closest];
    }, [start]);
    if (!used) return [];
    const [from, to] = [Math.min(...used), Math.max(...used)];
    const denied = !words.some((word) => DENIALS.includes(word)) && all.slice(Math.max(0, from - BEFORE), to).some((word) => word.sentence === all[from]!.sentence && DENIALS.includes(word.letters));
    return denied ? [] : [[all[from]!.from, all[to]!.to]];
  });
}

/** An address on the internet. Matches "https://bit.ly/x", "premios.top/claro" and "www.bac.net"; rejects "Hola.Como". Tester: https://regex101.com/?flavor=javascript&flags=gi&regex=%28%3F%3Ahttps%3F%3A%5C%2F%5C%2F%7Cwww%5C.%29%5CS%2B%7C%5Cb%28%3F%3A%5Ba-z0-9-%5D%2B%5C.%29%2B%5Ba-z%5D%7B2%2C%7D%5C%2F%5CS%2A */
const LINKS = /(?:https?:\/\/|www\.)\S+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}\/\S*/gi;
/** The part of an address that says whose it is. Matches "bit.ly" in "https://www.bit.ly/x?y". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%5E%28%3F%3Ahttps%3F%3A%5C%2F%5C%2F%29%3F%28%3F%3Awww%5C.%29%3F%28%5B%5E%5Cs%5C%2F%3F%23%3A%5D%2B%29 */
const OWNER = /^(?:https?:\/\/)?(?:www\.)?([^\s/?#:]+)/i;
/** Only numbers and dots: "192.168.4.10". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5B%5Cd.%5D%2B%24 */
const ONLY_NUMBERS = /^[\d.]+$/;
const MANY_DASHES = 3;
function hides(link: string): boolean {
  const owner = OWNER.exec(link)?.[1]?.toLowerCase() ?? '';
  return HIDING_LINKS.includes(owner) || CHEAP_ENDINGS.includes(owner.split('.').at(-1)!) || ONLY_NUMBERS.test(owner) || owner.includes('xn--') || owner.split('-').length > MANY_DASHES || link.toLowerCase().startsWith('http://');
}
const LINK_WEIGHT = 2;
const linksIn = (text: string): Span[] => [...text.matchAll(LINKS)].filter(({ 0: link }) => hides(link)).map(({ 0: link, index }) => [index, index + link.length]);

/** "Su código es 482913", "código: 123-456": a key that was sent to its owner. Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3Acodigo%7Ccode%29%5B%5E.!%3F%5Cn%5D%7B0%2C50%7D%3F%5Cb%28%3F%3A%5Cd%7B4%2C8%7D%7C%5Cd%7B3%7D-%5Cd%7B3%7D%29%5Cb%7C%5Cb%28%3F%3A%5Cd%7B4%2C8%7D%7C%5Cd%7B3%7D-%5Cd%7B3%7D%29%5Cb%5B%5E.!%3F%5Cn%5D%7B0%2C30%7D%3F%28%3F%3Acodigo%7Ccode%29 */
const OWN_KEY = /(?:codigo|code)[^.!?\n]{0,50}?\b(?:\d{4,8}|\d{3}-\d{3})\b|\b(?:\d{4,8}|\d{3}-\d{3})\b[^.!?\n]{0,30}?(?:codigo|code)/;

const MANY = 5;
const SOME = 2;
function levelOf(signs: readonly Sign[], score: number, text: string): Level {
  if (signs.some(({ id }) => id === 'threat')) return 'threat';
  if (score >= MANY) return 'many';
  if (score >= SOME) return 'some';
  return OWN_KEY.test(plain(text)) ? 'key' : 'none';
}
function stepsFor(level: Level, signs: readonly Sign[]): StepId[] {
  if (level === 'threat') return ['noPay', 'keepProof', 'tell'];
  if (level === 'key') return ['keepCode'];
  if (level === 'none') return [];
  return ['wait', ...new Set(signs.flatMap(({ id }) => STEPS_FOR[id] ?? []))];
}

/** Spans that touch or cross become one. */
const joined = (spans: readonly Span[]): Span[] => [...spans].sort((a, b) => a[0] - b[0]).reduce<Span[]>((all, span) => {
  const last = all.at(-1);
  return last && span[0] <= last[1] ? [...all.slice(0, -1), [last[0], Math.max(last[1], span[1])]] : [...all, span];
}, []);

/** Letters are compared one by one with what is shown, so a letter and its accent must be one: call it on what is shown. */
export const shown = (message: string): string => message.normalize('NFC').trim();

export function readMessage(text: string): Reading {
  const all = place(text);
  const found = new Map([...vocabulary].map(([word, ear]) => [word, all.flatMap((token, i) => (isWord(token, ear) ? [i] : []))]));
  const said = cues.map(({ id, weight, said: lines }): Sign => ({ id, weight, at: joined(lines.flatMap((words) => whereSaid(words, found, all))) }));
  const signs = [...said, { id: 'link' as const, weight: LINK_WEIGHT, at: linksIn(text) }].filter(({ at }) => at.length > 0).sort((a, b) => b.weight - a.weight);
  const score = signs.reduce((sum, { weight }) => sum + weight, 0);
  const level = levelOf(signs, score, text);
  return { signs, level, score, steps: stepsFor(level, signs) };
}

export type Part = { text: string; signs: SignId[] };
/** The message cut where a sign begins or ends, each part with what it gives away. */
export function partsOf(text: string, signs: readonly Sign[]): Part[] {
  const cuts = [...new Set([0, text.length, ...signs.flatMap(({ at }) => at.flat())])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((from, i) => ({ text: text.slice(from, cuts[i + 1]), signs: signs.filter(({ at }) => at.some(([start, end]) => start <= from && end >= cuts[i + 1]!)).map(({ id }) => id) }));
}
