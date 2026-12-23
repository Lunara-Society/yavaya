import type { Metadata } from 'next';
import Link from 'next/link';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';

export const metadata: Metadata = { robots: { index: false } };

/** Instead of a shop, for whoever comes from Google Play's app (config/app-store.ts). It does not say where else to buy: Google forbids that too. */
export default async function OutsideTheAppPage() {
  const { c, t, language, theme, member } = await siteContext();
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} authBar={false} googlePrompt="off">
      <div className="wrap" style={{ paddingBlock: '72px' }}>
        <h1 style={{ fontSize: 'clamp(1.8rem, 6vw, 2.6rem)', lineHeight: 1.15 }}>{t('store_visit.title')}</h1>
        <p className="muted">{t('store_visit.body')}</p>
        <p>
          <Link className="btn btn-gold" href="/mercadito">
            {t('store_visit.back')}
          </Link>
        </p>
      </div>
    </SiteShell>
  );
}
