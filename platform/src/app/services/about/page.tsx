import { AboutNext } from '@/ui/site/about-next';
import type { Metadata } from 'next';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { ServicesBody } from '@/ui/site/pages';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('search.about.services.title'), description: t('search.about.services.description') };
}

export default async function Page() {
  const { c, t, language, theme, member } = await siteContext();
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="services" tone="services">
      <ServicesBody c={c} />
      <section className="section"><div className="wrap"><h2>{t('search.about.services.title')}</h2><p>{t('search.about.services.description')}</p></div></section>
      <AboutNext film="servicios" t={t} />
    </SiteShell>
  );
}
