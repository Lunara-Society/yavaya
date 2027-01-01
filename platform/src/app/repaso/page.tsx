import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { getTranslator } from '@/i18n/server';
import { studyWords } from '@/i18n/study';
import { siteUrl } from '@/server/seo';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import { STUDY_PAGE } from '@/ui/study/link';
import { Study } from '@/ui/study/study';
import './repaso.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { title, description } = studyWords(locale);
  return { title, description, alternates: await publicAlternates(STUDY_PAGE), openGraph: { title, description, url: STUDY_PAGE }, twitter: { title, description } };
}
export const dynamic = 'force-dynamic';

/** "Repasa para tu examen" (docs/STUDY.md): their own notes, asked back to them until they know them. */
export default async function StudyPage() {
  const { t, locale, language, theme, member } = await shellContext();
  return <AppShell t={t} language={language} theme={theme} member={member}><Study words={studyWords(locale)} locale={locale} address={siteUrl()} /></AppShell>;
}
