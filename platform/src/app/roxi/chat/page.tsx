import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { getTranslator } from '@/i18n/server';
import { guidesContent } from '@/i18n/guides';
import { shieldWords } from '@/i18n/shield';
import { posterWords } from '@/i18n/poster';
import { writingWords } from '@/i18n/writing';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { Chat } from '@/ui/roxi/chat';
import { alertsAvailable } from '@/server/domains/alerts/service';
import { alertWords } from '@/ui/alerts/words';
import { db } from '@/server/db/client';
import { businessAvailable } from '@/server/domains/roxi/business';
import { itemsAvailable } from '@/server/domains/roxi/items';
import { markOfMember } from '@/server/domains/roxi/list';
import { around } from '@/server/domains/roxi/shield';
import { memberPlace } from '@/server/domains/roxi/world';
import { helloFor } from '@/server/domains/roxi/writing/hello';
import { mindLine } from '@/server/domains/roxi/mind/key';
import { STARTERS } from '@/server/domains/roxi/writing/reply';
import './chat.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { ui } = writingWords(locale);
  return { title: ui.title, description: ui.lead, alternates: await publicAlternates('/roxi/chat') };
}
export const dynamic = 'force-dynamic';

/** Writing to Roxi, for everybody (docs/roxi/WRITING.md). The conversation is on the phone; the answers come from /api/roxi/write. */
export default async function ChatPage() {
  const { t, locale, language, theme, member, userId } = await shellContext();
  const { ui, say, book, list, mind, away, lesson } = writingWords(locale);
  const guides = guidesContent(locale);
  const [hello, place] = userId && member ? await Promise.all([helloFor(db(), userId, member.displayName, locale), memberPlace(db(), userId)]) : [say.hello, null];
  // What goes around this week, before what she asks (docs/roxi/SHIELD.md).
  const [trap] = await around(db());
  const { kinds, news } = shieldWords(locale);
  const opening = trap ? [...hello.slice(0, -1), news(kinds[trap].about), ...hello.slice(-1)] : hello;
  const country = place?.code.split('.')[1];
  const thinks = (await mindLine(db())) !== null;
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <Chat
        words={{ ...ui, madeLabel: lesson.label, copy: lesson.copy, copied: lesson.copied, shareText: lesson.share, makePicture: posterWords(locale).door, official: guides.ui.official, sources: guides.ui.sources, office: guides.ui.office }}
        away={away}
        locale={locale}
        {...(country ? { home: country } : {})}
        hello={opening}
        {...(userId && itemsAvailable() ? { who: markOfMember(userId) } : {})}
        {...(userId && alertsAvailable() ? { alerts: alertWords(t) } : {})}
        examples={say.aloud}
        {...(thinks ? { mind: { note: mind.note, photo: mind.photo, photoSent: mind.photoSent, photoFailed: mind.photoFailed, private: mind.private, understood: mind.understood('%') } } : {})}
        starters={[...(userId && businessAvailable() ? [book.goes] : []), list.title, ...STARTERS.map((what) => guides.guides[what].title)]}
      />
      <noscript><p><a href="/roxi/guias">{ui.guides}</a></p></noscript>
    </AppShell>
  );
}
