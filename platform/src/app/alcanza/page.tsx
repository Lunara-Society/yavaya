import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { batchWords } from '@/i18n/batch';
import { getTranslator } from '@/i18n/server';
import { siteUrl } from '@/server/seo';
import { BatchPage } from '@/ui/batch/batch';
import { BATCH_PAGE } from '@/ui/batch/link';
import { AppShell } from '@/ui/components/app-shell';
import { shellContext } from '@/ui/shell-context';
import './alcanza.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { title, description } = batchWords(locale).page;
  return { title, description, alternates: await publicAlternates(BATCH_PAGE), openGraph: { title, description, url: BATCH_PAGE }, twitter: { title, description } };
}
export const dynamic = 'force-dynamic';

/** "¿Para cuántos me alcanza?" (docs/BATCH.md): how many come out of what there is, what runs out first and what to buy to make more. */
export default async function ReachPage() {
  const { t, locale, language, theme, member } = await shellContext();
  return <AppShell t={t} language={language} theme={theme} member={member}><BatchPage words={batchWords(locale)} locale={locale} address={siteUrl()} /></AppShell>;
}
