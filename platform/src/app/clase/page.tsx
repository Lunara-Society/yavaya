import type { Metadata } from 'next';
import { howToTeach } from '@/server/domains/roxi/school/how';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { HandIn } from './client';
import './clase.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

/** Where a teacher of Roxi's reads how to teach her, and hands lessons in with the founder's key (docs/roxi/SCHOOL.md). It says nothing that is not for everybody. */
export default async function ClassPage() {
  const { c, t, language, theme, member } = await siteContext();
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <div className="wrap cl">
        <h1>{t('class.title')}</h1>
        <p className="muted">{t('class.lead')}</p>
        <HandIn words={{ key: t('class.key'), lessons: t('class.lessons'), hint: t('class.lessons.hint'), send: t('class.send'), finish: t('class.finish'), result: t('class.result'), finished: t('class.finished') }} />
        <h2>{t('class.how')}</h2>
        <pre lang="en" tabIndex={0}>{howToTeach()}</pre>
      </div>
    </SiteShell>
  );
}
