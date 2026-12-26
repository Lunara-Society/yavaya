import type { Locale } from '@/i18n/config';
import { writingWords } from '@/i18n/writing';
import { known, NOTHING, titleOf, type Reply } from '@/server/domains/roxi/writing/reply-known';
import { talk } from '@/server/domains/roxi/writing/talk';
import type { GuideId } from '@/server/domains/roxi/guides/library';

/**
 * Roxi without signal (docs/roxi/AWAY.md): her exact part, on the telephone itself. It weighs, so it comes only when they
 * asked to keep it (away-kit.tsx) or when the network failed. It never says what it cannot know here: that waits for signal.
 */
export type Sent = string | { text: string; as?: string; said?: string };
export type Away = { reply: Reply; country?: string; /** It has to be looked up: offered again for later. */ waits?: true };
/** What is most needed where there is no signal. */
const DOORS: readonly GuideId[] = ['emergency', 'scam_check', 'papers_id', 'leaving_job', 'pricing'];
const LIST = '/roxi/lista';

export function answerAway(messages: readonly Sent[], { locale, country, timeZone, now, photo }: { locale: Locale; country?: string; timeZone: string; now: Date; photo?: boolean }): Away {
  const { away, list } = writingWords(locale);
  const later: Away = { reply: { ...NOTHING, lines: [away.needs] }, waits: true };
  if (photo) return later;
  // What her brain answered, the exact part did not take part in (answer.ts).
  const turns = messages.flatMap((one) => (typeof one === 'string' ? [one] : one.said ? [] : [one.as ?? one.text]));
  const today = new Date(`${now.toLocaleDateString('en-CA', { timeZone })}T00:00:00Z`);
  const say = talk(turns, { locale, today, place: 'web', ...(country ? { country } : {}) });
  const where = say.country ? { country: say.country } : {};
  if (say.do === 'list') return { reply: { ...NOTHING, lines: [away.list], links: [{ label: list.open, href: LIST, strong: true }] }, ...where };
  if (say.do === 'lost') return { reply: { ...NOTHING, lines: [away.lost], chips: DOORS.map((id) => titleOf(id, locale)) }, ...where };
  // The video needs its page.
  if (say.do === 'greet') return { ...later, ...where };
  const reply = known(say, { locale, place: 'web', now, timeZone });
  // The pages behind the buttons are not on the telephone.
  return reply ? { reply: { ...reply, links: reply.links.filter(({ href }) => href === LIST) }, ...where } : { ...later, ...where };
}
