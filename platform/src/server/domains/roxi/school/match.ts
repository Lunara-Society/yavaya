import { heard, isWord, listen, plain, type Heard, type Token } from '../guides/listen';
import { howRare, standsFor } from '../writing/hear';
import { meaningOf, shelfOf, type Shelf } from '../writing/meaning';
import { table } from '../writing/table';
import type { Lesson } from './lesson';

/**
 * Which lesson somebody is asking for. What she learned by herself (hear.ts) needs a minute of learning and cannot change
 * while she is awake; a lesson has to be found the moment that it is published. So each way of asking is compared with the
 * message by its words: how much of the one is in the other, where a rare word counts and "quiero" hardly does.
 */

/** Enough to go ahead; and enough to ask "is it this?". Measured in tests/unit/roxi-school.test.ts. */
export const [TAKE, NEAR] = [0.6, 0.38];
/** Almost word by word: it is this, whatever else it could be. */
export const ALMOST_SAME = 0.78;

/** Said with anything. They count this much. */
const LIGHT = 0.12;
const LIGHTS = table(Object.fromEntries(
  'de del la el lo los las un una unos unas que y e o u a al en para por con sin mi mis tu tus su sus me te se le les nos es son esta este esto eso esa ese como cual cuales quiero quisiera necesito necesitaria ocupo ayuda ayudame ayudas ayudarme puedes podes podrias puede hacer hago hace hazme haceme haz has has dame dime decime favor porfa porfavor roxi hola buenas algo alguna algun algunas unos muy mas si no ya hay tengo tener va voy ir i want need help please the an for to of my how do can you make give'.split(' ').map((word) => [word, true] as const),
));
/** A word that no lesson has says that it may be about something else: it counts against, but less than what they share counts for. */
const UNKNOWN = 0.5;
/** A word of every day ("mañana", "hermana") says less than a rare one ("exponer"), and one of a single lesson more than one of many. */
const [EVERY_DAY, OF_MANY] = [0.25, 0.6];
/** The same word said another way ("vender", "vendiendo"), and another word for the same ("tienda", "negocio"). */
const [SAME_ROOT, SAME_THING] = [0.85, 0.6];
const ROOT = 5;
/** All that the way of asking says has to be there; what else they tell ("de mis nacatamales, en Masaya") matters less. */
const THEIRS = 0.3;
/** One light word in common is nothing. */
const LEAST = 0.5;

type Word = { sound: string; root: string; things: readonly string[]; light: boolean; rare: number };
/** Plural and singular are one. Matches the end of "ventas" and "flores"; rejects "mes". Tester: https://regex101.com/?flavor=javascript&flags=u&regex=%28%3F%3C%3D%5Cp%7BL%7D%7B3%7D%29%28%3F%3Aes%7Cs%29%24 */
const PLURAL = /(?<=\p{L}{3})(?:es|s)$/u;
const wordOf = ({ letters, sound }: Token): Word => {
  const one = sound.replace(PLURAL, '');
  return { sound: one, root: one.length > ROOT ? one.slice(0, ROOT) : one, things: standsFor(letters), light: LIGHTS[letters] === true, rare: Math.max(EVERY_DAY, (howRare({ sound }) - 0.55) / 0.45) };
};
const wordsOf = (text: string): Array<Word & { token: Token }> => {
  const seen = new Set<string>();
  return listen(text).flatMap((token) => { const word = wordOf(token); if (seen.has(word.sound)) return []; seen.add(word.sound); return [{ ...word, token }]; });
};
/**
 * The words of the ways of asking, kept from one book to the next. A teacher hands in ten lessons at a time and each time the
 * book is made again: with thousands of them, listening to every one again kept the whole site waiting for a second.
 */
const listened = new Map<string, Word[]>();
const LISTENED_MOST = 130_000;
function wordsKept(text: string): Word[] {
  const there = listened.get(text);
  if (there) return there;
  if (listened.size >= LISTENED_MOST) listened.clear();
  const words = wordsOf(text).map(({ token: _, ...word }) => word);
  listened.set(text, words);
  return words;
}

type Ask = { lesson: number; words: Word[]; total: number; /** What its light words weigh, all together. */ light: number };
/** A word in a way of asking: `at` which one, and what it weighs there. */
type Place = { at: number; weight: number; like: number };
/** What can be looked for: a lesson, or anything else with a name and ways of saying it. */
type Named = { title: string; asks: readonly string[] };
export type Hit<T extends Named = Lesson> = { lesson: T; score: number };
export type Book<T extends Named = Lesson> = {
  lessons: readonly T[];
  /** `skip`: as if these were not in it. */
  find: (text: string, limit?: number, skip?: (one: T) => boolean) => Hit<T>[];
  /** By what it means and not by its words (writing/meaning.ts): 1 is the same, and two things that have nothing in common are near 0. */
  means: (text: string, limit?: number) => Hit<T>[];
  /** The one with exactly this name: what a button sends. */
  named: (text: string) => T | undefined;
};

/** Words shorter than this are not mended (listen.ts): among short ones, one letter makes another word. */
const MENDED = 7;
const UNTOUCHED = 3;

const into = (all: Map<string, Set<number>>, key: string, at: number): void => { const there = all.get(key); if (there) there.add(at); else all.set(key, new Set([at])); };

export function bookOf<T extends Named = Lesson>(lessons: readonly T[]): Book<T> {
  const asks: Ask[] = [];
  const names = new Map(lessons.map((lesson) => [plain(lesson.title).trim(), lesson]));
  /** By each sound, root and thing, the words that have it: with thousands of lessons, only those are looked at. */
  const where = new Map<string, Place[]>();
  const keysOf = ({ sound, root, things }: Word): Array<readonly [string, number]> => [[`s ${sound}`, 1], ...(root.length >= ROOT ? [[`r ${root}`, SAME_ROOT] as const] : []), ...things.map((thing) => [`t ${thing}`, SAME_THING] as const)];
  const inLessons = new Map<string, Set<number>>();
  lessons.forEach((lesson, i) => {
    for (const text of [lesson.title, ...lesson.asks]) {
      const words = wordsKept(text);
      for (const word of words) into(inLessons, word.sound, i);
      asks.push({ lesson: i, words, total: 0, light: 0 });
    }
  });
  const most = Math.log(1 + lessons.length) || 1;
  const own = (sound: string): number => OF_MANY + (1 - OF_MANY) * (Math.log(1 + lessons.length / inLessons.get(sound)!.size) / most);
  const weight = ({ sound, light, rare }: Word): number => (light ? LIGHT : rare * (inLessons.has(sound) ? own(sound) : UNKNOWN));
  /** Ways of asking with nothing but light words. */
  const plainOnes = asks.flatMap(({ words }, i) => (words.every(({ light }) => light) ? [i] : []));
  asks.forEach((ask, at) => {
    for (const word of ask.words) {
      const heavy = weight(word);
      ask.total += heavy;
      if (word.light) { ask.light += heavy; continue; }
      const place: Place = { at, weight: heavy, like: 0 };
      for (const [key] of keysOf(word)) { const there = where.get(key); if (there) there.push(place); else where.set(key, [place]); }
    }
  });
  /** How much of what each way of asking says is in the message, not counting the light words. Written over at every question. */
  const solids = new Float64Array(asks.length);
  /** By how each word begins and by how it ends: one slip of the thumb leaves one of the two as it was. */
  let vocabulary: Map<string, Array<{ sound: string; word: Heard }>> | null = null;
  const ends = (word: string): string[] => [`^${word.slice(0, UNTOUCHED)}`, `${word.slice(-UNTOUCHED)}$`];
  const allWords = () => {
    const all = new Map<string, Array<{ sound: string; word: Heard }>>();
    for (const sound of inLessons.keys()) if (sound.length >= MENDED - 1) { const one = { sound, word: { ...heard(sound), sound } }; for (const key of ends(sound)) { const there = all.get(key); if (there) there.push(one); else all.set(key, [one]); } }
    return all;
  };

  /** A slip of the thumb: "publicasion" is the word that a lesson has. */
  const mended = (word: Word & { token: Token }): Word => {
    if (word.light || inLessons.has(word.sound)) return word;
    // Only for a word that nobody has: many books are made and never asked one.
    vocabulary ??= allWords();
    const { sound, letters } = word.token;
    const near = [...new Set([sound, letters, word.sound].flatMap(ends))].flatMap((key) => vocabulary!.get(key) ?? []).find((one) => isWord(word.token, one.word));
    return near ? { ...word, sound: near.sound, root: near.sound.slice(0, ROOT) } : word;
  };
  let shelf: Shelf | null = null;
  /** The same message is asked about more than once before it is answered. */
  let asked: { text: string; hits: Hit<T>[] } | null = null;
  const alike = (a: Word, b: Word): number => (a.sound === b.sound ? 1 : a.root.length >= ROOT && a.root === b.root ? SAME_ROOT : a.things.some((thing) => b.things.includes(thing)) ? SAME_THING : 0);

  return {
    lessons,
    named: (text) => names.get(plain(text).trim()),
    means(text, limit = 3) {
      if (asked?.text === text) return asked.hits.slice(0, limit);
      const meaning = lessons.length ? meaningOf(text) : null;
      if (!meaning) return [];
      // Only when somebody asks: a book made for a check is never asked this.
      const near = (shelf ??= shelfOf(lessons.flatMap(({ title, asks: ways }) => [title, ...ways])))(meaning);
      const best = new Float32Array(lessons.length).fill(-1);
      near.forEach((score, at) => { const { lesson } = asks[at]!; if (score > best[lesson]!) best[lesson] = score; });
      asked = { text, hits: lessons.map((lesson, i) => ({ lesson, score: best[i]! })).sort((a, b) => b.score - a.score) };
      return asked.hits.slice(0, limit);
    },
    find(text, limit = 3, skip = () => false) {
      const theirs = wordsOf(text).map(mended);
      if (!theirs.length || !lessons.length) return [];
      const all = theirs.reduce((sum, word) => sum + weight(word), 0);
      const best = new Map<number, number>();
      const near = new Set(plainOnes);
      // Added up word by word, from the words to the ways of asking: "cuidar" may be in thousands of them, and few have anything else in common.
      const touched: Place[] = [];
      for (const word of theirs) for (const [key, like] of keysOf(word)) for (const place of where.get(key) ?? []) {
        near.add(place.at);
        if (place.like >= like) continue;
        if (!place.like) touched.push(place);
        solids[place.at]! += place.weight * (like - place.like);
        place.like = like;
      }
      for (const at of near) {
        const { lesson, words, total, light } = asks[at]!;
        const solid = solids[at]!;
        // Even with all of its light words, it would not be near enough.
        if (((solid + light) / total) ** (1 - THEIRS) < NEAR || (solid < LEAST && solid + light < total * ALMOST_SAME)) continue;
        let [given, asked] = [0, solid];
        for (const word of words) if (word.light) asked += weight(word) * Math.max(0, ...theirs.map((one) => alike(word, one)));
        if (solid < LEAST && asked < total * ALMOST_SAME) continue;
        for (const word of theirs) given += weight(word) * Math.max(0, ...words.map((one) => alike(one, word)));
        const score = (asked / total) ** (1 - THEIRS) * (given / all) ** THEIRS;
        if (score > (best.get(lesson) ?? 0)) best.set(lesson, score);
      }
      for (const place of touched) { solids[place.at] = 0; place.like = 0; }
      return [...best].map(([i, score]) => ({ lesson: lessons[i]!, score })).filter(({ lesson, score }) => score >= NEAR && !skip(lesson)).sort((a, b) => b.score - a.score).slice(0, limit);
    },
  };
}
