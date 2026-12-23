import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CONNECT_PAGE } from '@/config/connect';
import { currentSession } from '@/server/auth/context';
import { loginHref } from '@/server/auth/return-path';
import { db } from '@/server/db/client';
import { readAsked } from '@/server/domains/connect/pending';
import { isFounder } from '@/server/domains/film-studio/access';
import { Checks } from '@/ui/site/blocks';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { decideAction } from './actions';
import '../../conecta/conecta.css';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('connect.title'), robots: { index: false } };
}

/** An assistant asks to come in, and its member answers (docs/CONNECT.md). */
export default async function PermissionPage({ searchParams }: { searchParams: Promise<{ no?: string }> }) {
  const { c, t, language, theme, member } = await siteContext();
  const asked = (await searchParams).no ? null : await readAsked();
  const session = asked ? await currentSession() : null;
  if (asked && !session) redirect(loginHref('/oauth/permiso'));
  const ready = session?.user.status === 'active';
  const founder = ready && (await isFounder(db(), { userId: session!.user.userId, status: 'active' }));
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <section className="section">
        <div className="wrap">
          <div className="prose cn-ask">
            {asked ? (
              <>
                <h1>{t('connect.ask.title', { host: t(`connect.host.${asked.host}`) })}</h1>
                <p>{t('connect.ask.as', { name: member?.displayName ?? '' })}</p>
                {asked.host === 'computer' ? <p>{t('connect.ask.computer')}</p> : null}
                <h2>{t('connect.can.title')}</h2>
                <Checks items={[t('connect.can.search'), ...(asked.scopes.includes('mine') ? [t('connect.can.mine')] : []), t('connect.can.prepare')]} />
                <h2>{t('connect.cannot.title')}</h2>
                <p>{t('connect.cannot')}</p>
                {ready ? null : (
                  <p role="alert">
                    <Link href="/verify">{t('connect.error.confirm_first')}</Link>
                  </p>
                )}
                <form action={decideAction} className="cn-answer">
                  <input type="hidden" name="asked" value={asked.challenge} />
                  {founder ? (
                    <label className="cn-check">
                      <input type="checkbox" name="studio" value="yes" defaultChecked /> {t('connect.studio.allow')}
                    </label>
                  ) : null}
                  {ready ? (
                    <button type="submit" name="answer" value="yes" className="btn btn-gold">
                      {t('connect.ask.allow')}
                    </button>
                  ) : null}
                  <button type="submit" name="answer" value="no" className="btn">
                    {t('connect.ask.deny')}
                  </button>
                </form>
                <p className="muted">{t('connect.ask.after')}</p>
              </>
            ) : (
              <>
                <h1>{t('connect.ask.gone')}</h1>
                <p>{t('connect.ask.gone_text')}</p>
                <p>
                  <Link className="btn" href={CONNECT_PAGE}>
                    {t('connect.title')}
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
