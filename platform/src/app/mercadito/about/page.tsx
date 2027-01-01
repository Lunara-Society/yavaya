import { AboutNext } from '@/ui/site/about-next';
import type { Metadata } from 'next';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { MercaditoBody } from '@/ui/site/pages';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('search.about.mercadito.title'), description: t('search.about.mercadito.description') };
}

export default async function Page() {
  const { c, t, language, theme, member } = await siteContext();
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="mercadito" tone="mercadito">
      <MercaditoBody c={c} />
      <section className="section"><div className="wrap"><h2>{t('search.about.mercadito.title')}</h2><p>{t('search.about.mercadito.description')}</p></div></section>
      <AboutNext film="mercadito" t={t} />
    </SiteShell>
  );
}
