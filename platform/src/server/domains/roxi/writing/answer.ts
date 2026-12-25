import 'server-only';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { mindLine } from '../mind/key';
import { needsMind, think, type Thinker } from '../mind/think';
import { bring } from '../shield';
import { guideLink, NOTHING, reply, type Reply, type Who } from './reply';
import { talk, type About, type Say } from './talk';

/**
 * One answer of Roxi's, on the page and on WhatsApp: the exact part first (talk.ts, reply.ts), and the brain when that one
 * does not know (docs/roxi/BRAIN.md). Without a brain, or when its free day is over, it is the exact part alone.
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
export type Asked = Omit<Thinker, 'turns' | 'locale' | 'now' | 'timeZone' | 'country' | 'member'>;
export type Said = { reply: Reply; say: Say | null; country?: string };

export async function answer(executor: Executor, turns: readonly Turn[], about: About, asker: Who, asked: Asked): Promise<Said> {
  const who: Who = { ...asker, from: asked.network };
  const words = writingWords(who.locale).mind;
  const last = turns[turns.length - 1]!;
  const exact = turns.slice(0, -1).filter(({ said }) => !said).map(({ text, as }) => as ?? text);
  const spoken = [...turns.slice(0, -1).map(({ text, said, told }) => ({ text, ...(said ?? told ? { said: said ?? told } : {}) })), { text: last.text }];
  const ask = (country?: string, alone = false) => think(executor, { ...asked, ...(alone ? { alone } : {}), turns: spoken, locale: who.locale, now: who.now, timeZone: who.timeZone, ...(country ? { country } : {}), ...(who.member ? { member: who.member } : {}) });

  if (asked.photo) {
    const thought = await ask(about.country);
    if (thought?.is === 'said') return { reply: { ...NOTHING, lines: thought.lines, thought: true }, say: null };
    if (thought?.is === 'health' || thought?.is === 'alarm') return exactly(executor, thought.is === 'health' ? { do: 'words', key: 'health' } : { do: 'danger', what: thought.what }, who);
    return { reply: { ...NOTHING, lines: thought?.is === 'tired' ? [...words.tired] : [...words.noPhoto] }, say: { do: 'lost' } };
  }

  const say = talk([...exact, last.text], about);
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
    case 'tired': if (say.do === 'lost') return { reply: { ...(await reply(executor, say, who)), lines: [...words.tired] }, say, ...country }; break;
    default: break;
  }
  return exactly(executor, say, who, say.country);
}

async function exactly(executor: Executor, say: Say & { country?: string }, who: Who, country?: string): Promise<Said> {
  const crowd = say.do === 'scam' && say.of && who.from ? await bring(executor, { message: say.of, checked: say.checked, person: who.from, ...(say.told ? { told: say.told } : {}) }, who.now) : null;
  const said = await reply(executor, say, crowd ? { ...who, crowd } : who);
  // Whoever asks what she is hears about the brain too, where there is one.
  if (say.do === 'words' && say.key === 'who' && (await mindLine(executor))) said.lines = [...said.lines, writingWords(who.locale).mind.who];
  return { reply: said, say, ...(country ? { country } : {}) };
}
