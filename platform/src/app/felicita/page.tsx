import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { serverEnv } from '@/config/env';
import { greetingWords } from '@/i18n/greeting';
import { getTranslator } from '@/i18n/server';
import { AppShell } from '@/ui/components/app-shell';
import { Greeting } from '@/ui/greeting/greeting';
import { GREETING_PAGE } from '@/ui/greeting/link';
import { shellContext } from '@/ui/shell-context';
import './felicita.css';

const PICTURE = { url: '/share/felicita.jpg', width: 1200, height: 630 };

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { title, description } = greetingWords(locale).page;
  return { title, description, alternates: await publicAlternates(GREETING_PAGE), openGraph: { title, description, url: GREETING_PAGE, images: [PICTURE] }, twitter: { card: 'summary_large_image', title, description, images: [PICTURE.url] } };
}

/** "Roxi te felicita" (docs/roxi/GREETING.md): a video with somebody's name, made on the telephone of whoever sends it. */
export default async function GreetingPage() {
  const { t, locale, language, theme, member } = await shellContext();
  // What Roxi says of it in the conversation is not for this page.
  const { chat: _, ...words } = greetingWords(locale);
  return <AppShell t={t} language={language} theme={theme} member={member}><Greeting words={words} site={serverEnv().APP_URL} /></AppShell>;
}
