import 'server-only';
import { SITE_STATS_RULES, WHATSAPP_RULES } from '@/config/business-rules';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { siteUrl } from '@/server/seo';
import { countWritten } from '@/server/domains/roxi/help-stats';
import { hear } from '@/server/domains/roxi/writing/hear';
import { answer, type Turn } from '@/server/domains/roxi/writing/answer';
import { asText } from '@/server/domains/roxi/writing/reply';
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
  { earlier, latest, country, chat, now = new Date() }: { earlier: readonly Written[]; latest: readonly Written[]; country: NumberCountry | null; /** Names the conversation, for its share of the brain's free day. */ chat: string; now?: Date },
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
  const before: Turn[] = [];
  for (const { direction, text, at } of earlier) {
    if (!text?.trim() || at.getTime() < since) continue;
    if (direction === 'in') before.push({ text });
    else if (before.length) before[before.length - 1]!.told = text;
  }
  const timeZone = country?.timeZone ?? SITE_STATS_RULES.dayTimeZone;
  const today = new Date(`${now.toLocaleDateString('en-CA', { timeZone })}T00:00:00Z`);
  const { reply: said, say, taught } = await answer(executor, [...before, ...asked.map((text) => ({ text }))], { locale, today, place: 'whatsapp', ...(country ? { country: country.code } : {}) }, { locale, place: 'whatsapp', now, timeZone }, { network: `whatsapp:${chat}` });
  await countWritten(executor, say, taught);
  return { text: asText(said, siteUrl(), locale), handover: said.handover === true };
}
