import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { and, eq, isNotNull } from 'drizzle-orm';
import { posterWords } from '@/i18n/poster';
import { getTranslator } from '@/i18n/server';
import { db } from '@/server/db/client';
import { locations } from '@/server/db/schema';
import { memberClock } from '@/server/domains/roxi/world';
import { AppShell } from '@/ui/components/app-shell';
import { POSTER_PAGE } from '@/ui/poster/link';
import { PosterMaker } from '@/ui/poster/poster';
import { shellContext } from '@/ui/shell-context';
import './imagen.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { title, description } = posterWords(locale).page;
  return { title, description, alternates: await publicAlternates(POSTER_PAGE), openGraph: { title, description, url: POSTER_PAGE }, twitter: { title, description } };
}
export const dynamic = 'force-dynamic';

/** "Roxi te hace la imagen" (docs/roxi/POSTER.md): what somebody sells or has to say, made into a picture on their own telephone. */
export default async function PosterPage() {
  const { t, locale, language, theme, member, userId } = await shellContext();
  // What Roxi says of it in the conversation is not for this page.
  const { chat: _, door: __, ...words } = posterWords(locale);
  const [clock, countries] = await Promise.all([
    userId ? memberClock(db(), userId) : null,
    db().select({ zone: locations.timezone, coin: locations.currencyCode }).from(locations).where(and(eq(locations.level, 'country'), eq(locations.isSupportedMarket, true), isNotNull(locations.timezone), isNotNull(locations.currencyCode))),
  ]);
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <PosterMaker words={words} locale={locale} coin={clock?.currency ?? null} coins={Object.fromEntries(countries.map(({ zone, coin }) => [zone, coin]))} />
    </AppShell>
  );
}
