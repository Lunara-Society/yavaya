import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import { and, eq, isNotNull } from 'drizzle-orm';
import { siteUrl } from '@/server/seo';
import { cutsWords } from '@/i18n/cuts';
import { getTranslator } from '@/i18n/server';
import { db } from '@/server/db/client';
import { locations } from '@/server/db/schema';
import { memberClock } from '@/server/domains/roxi/world';
import { AppShell } from '@/ui/components/app-shell';
import { Cutter } from '@/ui/cuts/cutter';
import { CUTS_PAGE } from '@/ui/cuts/link';
import { shellContext } from '@/ui/shell-context';
import './cortes.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator();
  const { title, description } = cutsWords(locale).page;
  return { title, description, alternates: await publicAlternates(CUTS_PAGE), openGraph: { title, description, url: CUTS_PAGE }, twitter: { title, description } };
}
export const dynamic = 'force-dynamic';

/** "¿Cómo lo corto?" (docs/CUTS.md): how many rods, pipes or boards to buy and where to cut them. */
export default async function CutsPage() {
  const { t, locale, language, theme, member, userId } = await shellContext();
  const [clock, countries] = await Promise.all([
    userId ? memberClock(db(), userId) : null,
    db().select({ zone: locations.timezone, coin: locations.currencyCode }).from(locations).where(and(eq(locations.level, 'country'), eq(locations.isSupportedMarket, true), isNotNull(locations.timezone), isNotNull(locations.currencyCode))),
  ]);
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <Cutter words={cutsWords(locale)} locale={locale} coin={clock?.currency ?? null} coins={Object.fromEntries(countries.map(({ zone, coin }) => [zone, coin]))} address={siteUrl()} />
    </AppShell>
  );
}
