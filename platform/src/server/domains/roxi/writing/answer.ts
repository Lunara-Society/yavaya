import 'server-only';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { mindLine } from '../mind/key';
import { needsMind, think, type Thinker } from '../mind/think';
import type { Lesson } from '../school/lesson';
import { NEAR } from '../school/match';
import { IS_IT_THIS, meant } from '../school/nearest';
import { ofAWord, play } from '../school/play';
import { countUse, whatSheWasTaught } from '../school/store';
import { bring } from '../shield';
import { guideLink, NOTHING, reply, type Reply, type Who } from './reply';
import { answerLesson, digest, whichLesson } from './reply-lesson';
import { talkWithCare as talk } from './care';
import type { About, Say } from './talk';

/**
 * One answer of Roxi's, on the page and on WhatsApp: the exact part first (talk.ts, reply.ts), and the brain when that one
 * does not know (docs/roxi/BRAIN.md). Between the two is what a teacher taught her (docs/roxi/SCHOOL.md): it is as sure as the
 * exact part, and it is for what that one does not do. Without a brain, or when its free day is over, it is the exact part alone.
 */
export type Turn = {
  text: string;
  /** What the exact part was asked instead, in words it understands. */
  as?: string;
  /** What the brain answered. The exact part does not go over these: it did not take part in them. */
  said?: string;
  /** What the exact part answered, in short: so that the brain knows what they are talking about. */
  told?: string;
};
export type Asked = Omit<Thinker, 'turns' | 'locale' | 'now' | 'timeZone' | 'country' | 'member' | 'taught'>;
export type Said = { reply: Reply; say: Say | null; country?: string; /** With a lesson. */ taught?: true };
/** With this many words they told her already what a recipe would ask. Her brain, if there is one, writes it at once. */
const TOLD_IT_ALL = 16;
/** As many lessons as her brain is told about. */
const TOLD_OF = 2;
/** What she answers by herself and may be next to what they wanted. Never next to a danger, a sum or something of theirs. */
const MAY_BE_NEXT: ReadonlySet<Say['do']> = new Set<Say['do']>(['guide', 'search', 'plans', 'no_ad']);
const titlesOf = (lessons: readonly Lesson[]): string[] => lessons.map(({ title }) => title);

export async function answer(executor: Executor, turns: readonly Turn[], about: About, asker: Who, asked: Asked): Promise<Said> {
  const who: Who = { ...asker, from: asked.network };
  const words = writingWords(who.locale).mind;
  const last = turns[turns.length - 1]!;
  const before = turns.slice(0, -1).filter(({ said }) => !said).map(({ text, as }) => as ?? text);
  const spoken = [...turns.slice(0, -1).map(({ text, said, told }) => ({ text, ...(said ?? told ? { said: said ?? told } : {}) })), { text: last.text }];
  let near: readonly Lesson[] = [];
  const ask = (country?: string, alone = false) => think(executor, { ...asked, ...(near.length ? { taught: near.slice(0, TOLD_OF).map(digest) } : {}), ...(alone ? { alone } : {}), turns: spoken, locale: who.locale, now: who.now, timeZone: who.timeZone, ...(country ? { country } : {}), ...(who.member ? { member: who.member } : {}) });

  if (asked.photo) {
    const thought = await ask(about.country);
    if (thought?.is === 'said') return { reply: { ...NOTHING, lines: thought.lines, thought: true }, say: null };
    if (thought?.is === 'health' || thought?.is === 'alarm') return exactly(executor, thought.is === 'health' ? { do: 'words', key: 'health' } : { do: 'danger', what: thought.what }, who);
    return { reply: { ...NOTHING, lines: thought?.is === 'tired' ? [...words.tired] : [...words.noPhoto] }, say: { do: 'lost' } };
  }

  const book = await whatSheWasTaught(executor);
  const { now: lesson, mine, begins } = play(book, [...before, last.text], (upTo) => talk(upTo, about));
  const more = begins && last.text.trim().split(' ').length >= TOLD_IT_ALL && (await mindLine(executor)) !== null;
  if (lesson && !more) {
    if (lesson.is === 'answer' || lesson.is === 'made') await countUse(executor, lesson.lesson.slug);
    const said = answerLesson(lesson, who.locale);
    // They asked in their own words, and it may be the one next to it.
    if (lesson.is === 'answer' && who.place === 'web' && !book.named(last.text)) {
      const { near: all, score } = meant(book, last.text);
      const others = score >= IS_IT_THIS ? titlesOf(all.filter((one) => one !== lesson.lesson)) : [];
      if (others.length) return { reply: { ...said, asks: writingWords(who.locale).lesson.or, chips: others }, say: null, taught: true };
    }
    return { reply: said, say: null, taught: true };
  }
  // What they answered to a recipe was for the recipe.
  const exact = before.filter((_, i) => !mine.has(i));
  const say = talk([...exact, last.text], about);
  const { near: byMeaning, score, over } = meant(book, last.text);
  // Those that only share a word with it would be noise next to the ones that they mean.
  near = byMeaning.length ? byMeaning : book.find(last.text, TOLD_OF).filter((hit) => hit.score >= NEAR).map((hit) => hit.lesson);
  /** Her own answer first, and under it what a teacher taught her, when that is nearer to what they wrote. On WhatsApp it would be too much to read. */
  const withWhatIsNext = (done: Said): Said => {
    const { chips, asks } = done.reply;
    if (who.place !== 'web' || !(MAY_BE_NEXT.has(say.do) || (say.do === 'words' && ofAWord(say, last.text))) || chips.length || asks || over < 0 || score < IS_IT_THIS) return done;
    return { ...done, reply: { ...done.reply, asks: writingWords(who.locale).lesson.or, chips: titlesOf(near) } };
  };
  if (!needsMind(say, last.text, Boolean(turns[turns.length - 2]?.said))) return withWhatIsNext(await exactly(executor, say, who, say.country));
  let thought = await ask(say.country);
  let clear: ReturnType<typeof talk> | null = null;
  if (thought?.is === 'does') {
    clear = talk([...exact, thought.what], about);
    // It thought that the exact part would do it, and that one does not: asked again, it does it itself.
    if (needsMind(clear, thought.what, false)) [clear, thought] = [null, await ask(say.country, true)];
  }
  const country = say.country ? { country: say.country } : {};
  switch (thought?.is) {
    case 'said': return { reply: { ...NOTHING, lines: thought.lines, thought: true, links: thought.about ? [guideLink(thought.about, who.locale, say.country)] : [] }, say: null, ...country };
    case 'does': {
      if (!clear) break;
      const done = await exactly(executor, clear, who, clear.country);
      return { ...done, reply: { ...done.reply, as: thought.what } };
    }
    case 'alarm': return exactly(executor, { do: 'danger', what: thought.what, ...country }, who, say.country);
    case 'health': return exactly(executor, { do: 'words', key: 'health' }, who, say.country);
    case 'tired': if (say.do === 'lost' && !near.length) return { reply: { ...(await reply(executor, say, who)), lines: [...words.tired] }, say, ...country }; break;
    default: break;
  }
  if (say.do === 'lost' && near.length) return { reply: whichLesson(near, who.locale), say: { do: 'choose', options: [] }, ...country };
  const done = await exactly(executor, say, who, say.country);
  // In doubt between things of hers, what she was taught is one more: before them when it is nearer. On WhatsApp the choices are numbers, and those are hers.
  if (say.do !== 'choose' || who.place !== 'web') return withWhatIsNext(done);
  const [own, taught] = [done.reply.chips, titlesOf(near)];
  return { ...done, reply: { ...done.reply, chips: [...new Set(over >= 0 ? [...taught, ...own] : [...own.slice(0, -1), ...taught, ...own.slice(-1)])] } };
}

async function exactly(executor: Executor, say: Say & { country?: string }, who: Who, country?: string): Promise<Said> {
  const crowd = say.do === 'scam' && say.of && who.from ? await bring(executor, { message: say.of, checked: say.checked, person: who.from, ...(say.told ? { told: say.told } : {}) }, who.now) : null;
  const said = await reply(executor, say, crowd ? { ...who, crowd } : who);
  // Whoever asks what she is hears about the brain too, where there is one.
  if (say.do === 'words' && say.key === 'who' && (await mindLine(executor))) said.lines = [...said.lines, writingWords(who.locale).mind.who];
  return { reply: said, say, ...(country ? { country } : {}) };
}
