import { AboutNext } from '@/ui/site/about-next';
import type { Metadata } from 'next';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { WorkBody } from '@/ui/site/pages';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('search.about.work.title'), description: t('search.about.work.description') };
}

export default async function Page() {
  const { c, t, language, theme, member } = await siteContext();
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="work" tone="work">
      <WorkBody c={c} />
      <section className="section"><div className="wrap"><h2>{t('search.about.work.title')}</h2><p>{t('search.about.work.description')}</p></div></section>
      <AboutNext film="trabajo" t={t} />
    </SiteShell>
  );
}
