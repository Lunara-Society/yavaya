import 'server-only';
import type { Executor } from '@/server/db/client';
import { play } from '../school/play';
import { whatSheWasTaught } from '../school/store';
import { answerLesson } from './reply-lesson';
import { talkWithCare } from './care';
import { reply, type Reply, type Who } from './reply';
import type { About, Say } from './talk';

/**
 * What she would say to something that is still being written, for the one box of the home page (docs/roxi/WRITING.md, "At a
 * glance"). It is asked again at every pause, so nothing may happen by asking: nobody's list grows, no reminder is kept, no
 * suspicious message is counted, her brain is not asked and nothing is added to what she was asked today.
 *
 * So she only answers here with what she knows or looks up. Whatever she does *for* somebody is begun on her own page, with
 * what they wrote already there: then she says that she can, and no more (`hers`).
 */
const LOOKS: ReadonlySet<Say['do']> = new Set<Say['do']>(['guide', 'sum', 'no_sum', 'food', 'aid', 'return', 'bus', 'plans', 'greet', 'papers', 'poster', 'cuts', 'batch', 'danger', 'scam', 'ask_scam', 'words', 'math', 'date', 'price']);
/** She has nothing to say of her own: a thing to look for, or something she did not understand. */
const NOTHING_OF_HERS: ReadonlySet<Say['do']> = new Set<Say['do']>(['search', 'lost', 'choose']);

export type Glance =
  | { is: 'said'; say: Say | null; reply: Reply }
  /** It is something that she does with them. */
  | { is: 'hers'; say: Say | null }
  | { is: 'nothing'; say: Say };

export async function glance(executor: Executor, text: string, about: About, asker: Omit<Who, 'member' | 'from' | 'list'>): Promise<Glance> {
  // Without who they are: the members' own things are not looked at from here either.
  const who: Who = asker;
  const { now: lesson } = play(await whatSheWasTaught(executor), [text], (upTo) => talkWithCare(upTo, about));
  if (lesson) return lesson.is === 'answer' ? { is: 'said', say: null, reply: answerLesson(lesson, who.locale) } : { is: 'hers', say: null };
  const say = talkWithCare([text], about);
  if (NOTHING_OF_HERS.has(say.do)) return { is: 'nothing', say };
  return LOOKS.has(say.do) ? { is: 'said', say, reply: await reply(executor, say, who) } : { is: 'hers', say };
}
