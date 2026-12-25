import type { Metadata } from 'next';
import { getTranslator } from '@/i18n/server';
import { guidesContent } from '@/i18n/guides';
import { writingWords } from '@/i18n/writing';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { Chat } from '@/ui/roxi/chat';
import { STARTERS } from '@/server/domains/roxi/writing/reply';
import './chat.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { ui } = writingWords(locale);
  return { title: ui.title, description: ui.lead, alternates: { canonical: '/roxi/chat' } };
}
export const dynamic = 'force-dynamic';

/** Writing to Roxi, for everybody (docs/roxi/WRITING.md). The conversation is on the phone; the answers come from /api/roxi/write. */
export default async function ChatPage() {
  const { t, locale, language, theme, member } = await shellContext();
  const { ui, say } = writingWords(locale);
  const guides = guidesContent(locale);
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <Chat
        words={{ ...ui, official: guides.ui.official, sources: guides.ui.sources, office: guides.ui.office }}
        hello={say.hello}
        starters={STARTERS.map((what) => guides.guides[what].title)}
      />
      <noscript><p><a href="/roxi/guias">{ui.guides}</a></p></noscript>
    </AppShell>
  );
}
