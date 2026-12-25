import 'server-only';
import type { Locale } from '@/i18n/config';
import { writingWords } from '@/i18n/writing';
import type { Executor } from '@/server/db/client';
import { inMemberZone, memberDay } from '@/ui/roxi/member-time';
import { intlLocale } from '@/ui/mercadito/format';
import { createTranslator } from '@/i18n';
import { itemsAvailable, listItems, toAskAbout } from '../items';
import { memberClock } from '../world';

/**
 * How she receives a member who comes to write or talk to her: by name, and with what they left for today. It is only
 * what they asked her to keep; what is private is not said (docs/roxi/MEMORY.md), and neither is money that is owed.
 */
const SHOWN = 3;
export async function helloFor(executor: Executor, userId: string, displayName: string, locale: Locale, now = new Date()): Promise<string[]> {
  const { hello } = writingWords(locale);
  const name = displayName.trim().split(' ')[0] ?? '';
  const lines = [name ? hello.named(name) : hello.plain];
  let asks: string | null = null;
  try {
    if (itemsAvailable()) {
      const { today, timeZone } = await memberClock(executor, userId, now);
      const items = (await listItems(executor, userId)).filter((item) => !item.private && !item.done && item.title);
      const due = items.filter((item) => item.kind === 'reminder' && item.dueAt && memberDay(item.dueAt, timeZone) === today && item.dueAt > now).sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime());
      const left = [...due.map((item) => hello.at(item.title, inMemberZone(item.dueAt!, intlLocale(locale), timeZone, { hour: 'numeric', minute: '2-digit', hour12: true }))), ...items.filter((item) => item.kind === 'task' && item.day === today).map((item) => `«${item.title}»`)];
      if (left.length) {
        const said = `${hello.today} ${left.slice(0, SHOWN).join(', ')}`;
        // "5:00 p.m." already ends in one.
        lines.push(said.endsWith('.') ? said : `${said}.`);
      }
      const went = await toAskAbout(executor, userId, now);
      const t = createTranslator(locale);
      if (went) asks = went.title ? t('dates.after.ask', { title: went.title }) : t('dates.after.ask_private');
    }
  } catch (error) {
    // She can be written to all the same.
    console.error('roxi.writing.hello', error instanceof Error ? error.message : error);
  }
  // One question at a time: how it went, before what she can do.
  return [...lines, asks ?? hello.ask];
}
