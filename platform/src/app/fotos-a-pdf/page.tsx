import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { papersWords } from '@/i18n/papers';
import { getTranslator } from '@/i18n/server';
import { AppShell } from '@/ui/components/app-shell';
import { PAPERS_PAGE } from '@/ui/papers/link';
import { PapersMaker } from '@/ui/papers/papers';
import { shellContext } from '@/ui/shell-context';
import './papers.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { title, description } = papersWords(locale).page;
  return { title, description, alternates: await publicAlternates(PAPERS_PAGE), openGraph: { title, description, url: PAPERS_PAGE }, twitter: { title, description } };
}
export const dynamic = 'force-dynamic';

/** "Tus papeles en un PDF" (docs/roxi/PAPERS.md): photos of papers, straight and clean, in one file. It is made on their own telephone. */
export default async function PapersPage() {
  const { t, locale, language, theme, member } = await shellContext();
  // What Roxi says of it in the conversation is not for this page.
  const { chat: _, ...words } = papersWords(locale);
  return <AppShell t={t} language={language} theme={theme} member={member}><PapersMaker words={words} /></AppShell>;
}
