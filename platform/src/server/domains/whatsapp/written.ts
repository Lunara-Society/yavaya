import 'server-only';
import { SITE_STATS_RULES, WHATSAPP_RULES } from '@/config/business-rules';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { siteUrl } from '@/server/seo';
import { countWritten } from '@/server/domains/roxi/help-stats';
import { hear } from '@/server/domains/roxi/writing/hear';
import { asText, reply } from '@/server/domains/roxi/writing/reply';
import { talk } from '@/server/domains/roxi/writing/talk';
import type { NumberCountry } from './region';

/**
 * Roxi's answer when ElevenLabs gives none: she reads, looks up and works out here (docs/roxi/WRITING.md). Before this,
 * whoever wrote to the number was left without a word. It keeps nothing of them, promises nothing and sends nothing by
 * herself: what she would do on the website with an account, she says where to do it.
 */
export type Written = { direction: string; kind: string; text: string | null; at: Date };

const COURTESY = ['thanks', 'bye', 'hello'];
const isCourtesy = (text: string): boolean => COURTESY.includes(hear(text, 1)[0]?.what ?? '');

/** `earlier`: what was said before, both sides; `latest`: what she is answering now. */
export async function writtenAnswer(
  executor: Executor,
  { earlier, latest, country, now = new Date() }: { earlier: readonly Written[]; latest: readonly Written[]; country: NumberCountry | null; now?: Date },
): Promise<{ text: string; handover: boolean } | null> {
  const locale = 'es' as const;
  const words = writingWords(locale);
  const asked = latest.flatMap(({ text }) => (text?.trim() ? [text] : []));
  if (!asked.length) {
    const kinds = latest.map(({ kind }) => kind);
    // A sticker or a heart needs no answer.
    return kinds.includes('audio') ? { text: words.say.noVoice.join('\n'), handover: false } : kinds.includes('image') ? { text: words.say.noPhoto.join('\n'), handover: false } : null;
  }
  // "Busco una cama" and then "gracias": the bed is what they want to know about.
  while (asked.length > 1 && isCourtesy(asked[asked.length - 1]!)) asked.pop();
  const since = now.getTime() - WHATSAPP_RULES.writtenRemembersHours * 3_600_000;
  const before = earlier.flatMap(({ direction, text, at }) => (direction === 'in' && text?.trim() && at.getTime() >= since ? [text] : []));
  const timeZone = country?.timeZone ?? SITE_STATS_RULES.dayTimeZone;
  const today = new Date(`${now.toLocaleDateString('en-CA', { timeZone })}T00:00:00Z`);
  const say = talk([...before, ...asked], { locale, today, place: 'whatsapp', country: country?.code });
  const said = await reply(executor, say, { locale, place: 'whatsapp', now, timeZone });
  await countWritten(executor, say);
  return { text: asText(said, siteUrl()), handover: said.handover === true };
}
