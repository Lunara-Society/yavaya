import type { Metadata } from 'next';
import Link from 'next/link';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { PageHero } from '@/ui/site/blocks';
import { loginHref } from '@/server/auth/return-path';
import { deleteAccountAction } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('account.delete.title'), description: t('account.delete.lead') };
}
export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ hecho?: string; confirmar?: string }> };

/**
 * Public page for deleting an account: the link Google Play's Data safety form asks for.
 * Anyone can read what is deleted and what is kept. A signed-in member deletes from here;
 * anyone else is sent to sign in, or to WhatsApp if they cannot.
 */
export default async function DeleteAccountPage({ searchParams }: Props) {
  const { c, t, language, theme, member, userId } = await siteContext();
  const query = await searchParams;
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} current="privacy">
      <PageHero eyebrow={t('settings.title')} title={t('account.delete.title')} lead={t('account.delete.lead')} />
      <section className="section">
        <div className="wrap">
          <div className="prose">
            {query.hecho ? <p role="status">{t('account.delete.done')}</p> : null}
            <h2>{t('account.delete.gone')}</h2>
            <p>{t('account.delete.gone.list')}</p>
            <h2>{t('account.delete.kept')}</h2>
            <p>{t('account.delete.kept.list')}</p>
            <p>
              <Link href="/privacy#borrar-cuenta">{t('account.delete.more')}</Link>
            </p>
            {userId && !query.hecho ? (
              <form action={deleteAccountAction}>
                {query.confirmar ? <p role="alert">{t('account.delete.must_confirm')}</p> : null}
                <p>
                  <label>
                    <input type="checkbox" name="confirm" value="yes" required /> {t('account.delete.confirm')}
                  </label>
                </p>
                <button type="submit" className="btn">
                  {t('account.delete.submit')}
                </button>
              </form>
            ) : null}
            {!userId && !query.hecho ? (
              <p>
                <Link className="btn btn-gold" href={loginHref('/account/delete')}>
                  {t('account.delete.signin')}
                </Link>
              </p>
            ) : null}
            <p>{t('account.delete.help')}</p>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
