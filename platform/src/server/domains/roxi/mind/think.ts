import 'server-only';
import { MIND_RULES } from '@/config/business-rules';
import type { Locale } from '@/i18n/config';
import type { Executor } from '@/server/db/client';
import { intlLocale } from '@/ui/mercadito/format';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';
import { itemsAvailable, listItems } from '../items';
import { memoryState } from '../memory';
import { SENSITIVE_TOPICS, topicOf } from '../never-keep';
import { hear } from '../writing/hear';
import { guideOf } from '../writing/intents';
import type { Say } from '../writing/talk';
import type { GuideId } from '../guides/library';
import { closeDay, mindDay, reserve, settle } from './budget';
import { askMind, MindError, mostFor, type Message } from './engine';
import { check } from './guard';
import { mindLine } from './key';
import { ALARMS, instructions, thinksAbout } from './prompt';

/**
 * When the exact Roxi does not know, she thinks (docs/roxi/BRAIN.md). The rules answer first whenever they are sure: they
 * are free, they make no mistakes with a number, and they are always there. The brain gets what they do not understand,
 * and the guides where the help is to write, explain or listen, and not to tell the steps.
 */

/** In the middle of something that she asked, or of a danger, she does not improvise. */
const HERS: ReadonlySet<Say['do']> = new Set<Say['do']>(['guide', 'search', 'price', 'ask_country', 'lost', 'choose']);
/** While they talk with the brain, the rules need to be this sure to take the word. */
const SURE_ENOUGH = 0.9;
/** Of the guides that go with the question. */
const [NEAR, GUIDES_TOLD] = [0.1, 2];
/** It is surely about this one. */
const ABOUT = 0.5;
const REMEMBERED = 8;

/** One turn of the conversation: what they wrote and, when it was the brain, what it answered. */
export type Turn = { text: string; said?: string };

/** Goes on with what was said. Matches "y si no quiere", "pero no tengo", "más corto"; rejects "ya no". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=%5E%5CP%7BL%7D*(%3F%3Ay%7Cpero%7Centonces%7Ceso%7Cm%5Ba%C3%A1%5Ds%7Cotr%5Bao%5D%7Cahora%7Chazlo%7Chacelo)(%3F!%5Cp%7BL%7D) */
const GOES_ON = /^\P{L}*(?:y|e|pero|entonces|eso|esa|ese|m[aá]s|otr[ao]|ahora|hazl[oa]|hacel[oa]|and|but|then|more)(?!\p{L})/iu;
/** Wants to understand something, and not a sum. Matches "qué es mejor, plazo fijo o cooperativa", "por qué sube el dólar", "cómo funciona un préstamo"; rejects "qué me toca". Tester: https://regex101.com/?flavor=javascript&flags=iu&regex=(%3F%3C!%5Cp%7BL%7D)(%3F%3Aqu%5Be%C3%A9%5D%20(%3F%3Aes%7Cson%7Csignifica%7Cdiferencia)%7Cpor%20qu%5Be%C3%A9%5D%7Cc%5Bo%C3%B3%5Dmo%20funciona%7Cexpl%5Bi%C3%AD%5Dca) */
const TO_UNDERSTAND = /(?<!\p{L})(?:qu[eé] (?:es|son|significa|diferencia)|cu[aá]l es (?:la diferencia|mejor)|por ?qu[eé]|c[oó]mo funciona|expl[ií]ca|what is|why|how does|explain)(?!\p{L}*\d)/iu;
const ANY_NUMBER = /\d/;

const A_WORD_OR_TWO = 5;
/** `after`: the brain answered what they wrote before this. */
export function needsMind(say: Say, text: string, after: boolean): boolean {
  if (say.do === 'lost' || say.do === 'choose') return true;
  if (say.do === 'guide' && thinksAbout(say.id)) return true;
  // "Bien" has its answer; a story deserves one of its own.
  if (say.do === 'went') return text.trim().split(' ').length > A_WORD_OR_TWO;
  const sure = hear(text, 1)[0]?.sure ?? 0;
  // The exact part says "ask a doctor" when it only suspects that it is about health. The brain is told the same, and guard.ts looks at it.
  if (say.do === 'words' && say.key === 'health') return sure < ABOUT;
  // "¿Qué es mejor, plazo fijo o cooperativa?" is no sum, although it speaks of saving.
  if (say.do === 'ask' && say.first && TO_UNDERSTAND.test(text) && !ANY_NUMBER.test(text)) return true;
  // "¿Y si no quiere?", after what the brain said, is about that.
  return after && HERS.has(say.do) && (GOES_ON.test(text) || sure < SURE_ENOUGH);
}

export type Thought =
  | { is: 'said'; lines: string[]; about?: GuideId }
  /** What they want is something that she does exactly: this is how to ask her for it. */
  | { is: 'does'; what: string }
  | { is: 'alarm'; what: 'emergency' | 'self_harm' }
  | { is: 'health' }
  /** The free day is over. */
  | { is: 'tired' };

export type Thinker = {
  turns: readonly Turn[];
  locale: Locale;
  now: Date;
  timeZone: string;
  country?: string;
  member?: { userId: string; sessionId: string };
  /** For whoever has no account: `network:…`, the same as for the other limits. */
  network: string;
  /** A photo as the page sent it: "data:image/jpeg;base64,…". It is not kept. */
  photo?: string;
  /** She had just asked how this went (docs/roxi/DATES.md). It goes only with what she may remember. */
  went?: string;
  /** It handed over something that the exact part does not do: this time it has to answer itself. */
  alone?: boolean;
  /** What a teacher taught her that comes near (docs/roxi/SCHOOL.md). */
  taught?: readonly string[];
  fetcher?: typeof fetch;
};

/** What a member asked her to remember goes with the question only when they allowed her to remember, and never what is private or delicate. */
async function remembers(executor: Executor, member: Thinker['member'], now: Date, went?: string): Promise<string[]> {
  if (!member || !itemsAvailable()) return [];
  const { permission } = await memoryState(executor, member.userId, member.sessionId, now);
  if (!permission.general) return [];
  const facts = await listItems(executor, member.userId, 'fact');
  return facts.map(({ title }) => title).filter((title) => { const topic = topicOf(title, undefined); return title && !(topic && SENSITIVE_TOPICS.includes(topic)); }).slice(-REMEMBERED).concat(went && !topicOf(went, undefined) ? [`Ayer tenía «${went}». Le acabas de preguntar cómo le fue, y esto es lo que contesta.`] : []);
}

/** Null: there is no brain, or it could not. She answers as she always did. */
export async function think(executor: Executor, who: Thinker): Promise<Thought | null> {
  const { turns, locale, now, timeZone, country, member, network, photo, alone } = who;
  const last = turns[turns.length - 1];
  if (!last) return null;
  const line = await mindLine(executor, who.fetcher);
  if (!line) return null;
  if (!(await consumeRateLimit(executor, member ? RATE_LIMITS.roxiMindMember : RATE_LIMITS.roxiMindNetwork, member ? `user:${member.userId}` : network)).allowed) return { is: 'tired' };

  const meant = photo && !last.text ? [] : hear(last.text, GUIDES_TOLD + 1);
  const before = turns.slice(0, -1).slice(-MIND_RULES.turns);
  const near = meant.flatMap(({ what, sure }) => { const id = guideOf(what); return id && sure >= NEAR ? [{ id, sure }] : []; });
  const about = near[0] && near[0].sure >= ABOUT ? near[0].id : undefined;
  // The steps of the guides that were checked; how to help with the others is told by its own line.
  const guides = near.map(({ id }) => id).filter((id) => !thinksAbout(id)).slice(0, GUIDES_TOLD);
  const clock = new Intl.DateTimeFormat(intlLocale(locale), { timeZone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(now);
  const system = instructions({ locale, now: clock, guides, remembers: await remembers(executor, member, now, who.went), ...(country ? { country } : {}), ...(about ? { about } : {}), ...(photo ? { photo: true } : {}), ...(alone ? { alone: true } : {}), ...(who.taught?.length ? { taught: who.taught } : {}) });
  const messages: Message[] = [
    { role: 'system', content: system },
    ...before.flatMap(({ text, said }): Message[] => [{ role: 'user', content: text.slice(0, MIND_RULES.turnChars) }, ...(said ? [{ role: 'assistant' as const, content: said.slice(0, MIND_RULES.turnChars) }] : [])]),
    { role: 'user', content: photo ? [{ type: 'image_url', image_url: { url: photo } }, { type: 'text', text: last.text || '¿Qué es esto? Explícamelo.' }] : last.text },
  ];

  const day = mindDay(now);
  const reserved = mostFor(messages);
  if (!(await reserve(executor, reserved, now))) return { is: 'tired' };
  let used = reserved;
  let answered = false;
  try {
    const answer = await askMind(line, messages);
    used = answer.neurons;
    const checked = check(answer.text, [system, ...turns.flatMap(({ text, said }) => [text, said ?? ''])].join('\n'), answer.cut);
    answered = checked !== null;
    if (!checked) return null;
    if ('health' in checked) return { is: 'health' };
    if ('lines' in checked) return { is: 'said', lines: checked.lines, ...(about ? { about } : {}) };
    if (alone) return null;
    const what = checked.does.toLowerCase();
    return what.startsWith(ALARMS.self_harm) ? { is: 'alarm', what: 'self_harm' } : what.startsWith(ALARMS.danger) ? { is: 'alarm', what: 'emergency' } : { is: 'does', what: checked.does };
  } catch (error) {
    if (!(error instanceof MindError)) throw error;
    if (error.free) used = 0;
    // The reason and never the question.
    console.error('roxi.mind', error.why);
    if (error.why === 'full') { await closeDay(executor, day); used = reserved; return { is: 'tired' }; }
    return null;
  } finally {
    await settle(executor, { day, reserved, used, answered });
  }
}
