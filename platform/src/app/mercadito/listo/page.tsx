import type { Metadata } from 'next';
import type { MessageKey } from '@/i18n';
import { db } from '@/server/db/client';
import { pricingRules } from '@/server/domains/mercadito/service';
import { LISTING_CATEGORIES, LISTING_CONDITIONS } from '@/server/domains/mercadito/rules';
import { ReadyCard } from '@/ui/mercadito/ready-listing';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';

/** The listing is in the part of the address that is never sent, so there is nothing here to index or to pass on. */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('mercadito.ready.title'), description: t('mercadito.ready.lead'), robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

/** Where a seller lands when somebody prepared their listing for them, or when they wrote it with Roxi. They check it, and only they publish it. */
export default async function ReadyPage({ searchParams }: { searchParams: Promise<{ de?: string }> }) {
  const { c, t, language, theme, member } = await siteContext();
  const withRoxi = (await searchParams).de === 'roxi';
  const { freeOpenListings } = await pricingRules(db());
  const named = (kind: 'category' | 'condition', keys: readonly string[]) => Object.fromEntries(keys.map((key) => [key, t(`mercadito.${kind}.${key}` as MessageKey)]));
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="mercadito" tone="mercadito">
      <section className="mk-head">
        <div className="wrap">
          <h1>{t('mercadito.ready.title')}</h1>
          <p className="lead mb0">{t(withRoxi ? 'mercadito.ready.roxi_lead' : 'mercadito.ready.lead')}</p>
        </div>
      </section>
      <div className="wrap mk-ready-wrap">
        <ReadyCard
          labels={{ opening: t('mercadito.ready.opening'), empty: t('mercadito.ready.empty'), scratch: t('mercadito.ready.scratch'), noPrice: t('mercadito.ready.no_price'), publish: t('mercadito.ready.publish'), own: t('mercadito.ready.own'), free: t('mercadito.ready.free', { max: freeOpenListings }), photos: t('mercadito.ready.photos'), no: t('mercadito.ready.no') }}
          categories={named('category', LISTING_CATEGORIES)}
          conditions={named('condition', LISTING_CONDITIONS)}
        />
      </div>
    </SiteShell>
  );
}
