import 'server-only';
import { workflowCommand, workflowWords } from '@/i18n/workflows';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { mindLine } from '../mind/key';
import { needsMind, think, type Thinker } from '../mind/think';
import { NEAR } from '../school/match';
import { play } from '../school/play';
import { countUse, whatSheWasTaught } from '../school/store';
import { bring } from '../shield';
import { guideLink, NOTHING, reply, type Reply, type Who } from './reply';
import { answerLesson, digest, whichLesson } from './reply-lesson';
import { talk, type About, type Say } from './talk';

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

export async function answer(executor: Executor, turns: readonly Turn[], about: About, asker: Who, asked: Asked): Promise<Said> {
  const who: Who = { ...asker, from: asked.network };
  const words = writingWords(who.locale).mind;
  const last = turns[turns.length - 1]!;
  // Explicit workbench requests are fulfilled by a real tool, not school text or model guesses.
  const workflow = !asked.photo && workflowCommand(last.text);
  if (workflow) {
    const copy = workflowWords(who.locale);
    return { reply: { ...NOTHING, lines: [workflow === 'business' && !who.member ? copy.account : copy.replies[workflow]], links: [{ label: copy.commands[workflow], href: '/roxi/taller#' + workflow, strong: true }] }, say: null };
  }
  const before = turns.slice(0, -1).filter(({ said }) => !said).map(({ text, as }) => as ?? text);
  const spoken = [...turns.slice(0, -1).map(({ text, said, told }) => ({ text, ...(said ?? told ? { said: said ?? told } : {}) })), { text: last.text }];
  let near: ReturnType<Awaited<ReturnType<typeof whatSheWasTaught>>['find']> = [];
  const ask = (country?: string, alone = false) => think(executor, { ...asked, ...(near.length ? { taught: near.map(({ lesson }) => digest(lesson)) } : {}), ...(alone ? { alone } : {}), turns: spoken, locale: who.locale, now: who.now, timeZone: who.timeZone, ...(country ? { country } : {}), ...(who.member ? { member: who.member } : {}) });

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
    return { reply: answerLesson(lesson, who.locale), say: null, taught: true };
  }
  // What they answered to a recipe was for the recipe.
  const exact = before.filter((_, i) => !mine.has(i));
  const say = talk([...exact, last.text], about);
  near = book.find(last.text, 2).filter(({ score }) => score >= NEAR);
  if (!needsMind(say, last.text, Boolean(turns[turns.length - 2]?.said))) return exactly(executor, say, who, say.country);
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
  const maybe = near.map(({ lesson: one }) => one);
  if (say.do === 'lost' && maybe.length) return { reply: whichLesson(maybe, who.locale), say: { do: 'choose', options: [] }, ...country };
  const done = await exactly(executor, say, who, say.country);
  // In doubt between things of hers, what she was taught is one more. On WhatsApp the choices are numbers, and those are hers.
  return say.do === 'choose' && who.place === 'web' ? { ...done, reply: { ...done.reply, chips: [...new Set([...maybe.map(({ title }) => title), ...done.reply.chips])] } } : done;
}

async function exactly(executor: Executor, say: Say & { country?: string }, who: Who, country?: string): Promise<Said> {
  const crowd = say.do === 'scam' && say.of && who.from ? await bring(executor, { message: say.of, checked: say.checked, person: who.from, ...(say.told ? { told: say.told } : {}) }, who.now) : null;
  const said = await reply(executor, say, crowd ? { ...who, crowd } : who);
  // Whoever asks what she is hears about the brain too, where there is one.
  if (say.do === 'words' && say.key === 'who' && (await mindLine(executor))) said.lines = [...said.lines, writingWords(who.locale).mind.who];
  return { reply: said, say, ...(country ? { country } : {}) };
}
