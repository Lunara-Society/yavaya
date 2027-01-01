import { AboutNext } from '@/ui/site/about-next';
import type { Metadata } from 'next';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { CommunityBody } from '@/ui/site/pages';
import { fromStoreApp } from '@/server/store-visit';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('search.about.community.title'), description: t('search.about.community.description') };
}

export default async function Page() {
  const { c, t, language, theme, member } = await siteContext();
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="community" tone="community">
      {/* Google Play's app declares no crowdfunding, so there a page about raising money some day would mislead (docs/STORE-VISIT.md). */}
      <CommunityBody c={c} causes={!(await fromStoreApp())} />
      <section className="section"><div className="wrap"><h2>{t('search.about.community.title')}</h2><p>{t('search.about.community.description')}</p></div></section>
      <AboutNext film="comunidad" t={t} />
    </SiteShell>
  );
}
