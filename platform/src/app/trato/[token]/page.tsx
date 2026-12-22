import type { Metadata } from 'next';
import Link from 'next/link';
import type { MessageKey } from '@/i18n';
import { loginHref } from '@/server/auth/return-path';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { closeDealAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** A message key: lower case, dots and underscores. Matches "deal.error.code"; rejects "<b>". Try it: https://regex101.com/?regex=%5E%5Ba-z_.%5D%2B%24 */
const KEY = /^[a-z_.]+$/;

/**
 * Where the seller's code leads when the buyer scans it with their phone's own
 * camera and does not have the app. Nothing is counted by opening the page:
 * the buyer confirms with a button, as in the app.
 */
export default async function DealPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string; done?: string }> }) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const { c, t, language, theme, member, userId } = await siteContext();
  const error = query.error && KEY.test(query.error) ? (query.error as MessageKey) : null;
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <section className="mk-head">
        <div className="wrap">
          <h1>{t('deal.page.title')}</h1>
          <p className="lead mb0">{query.done ? t('deal.page.done', { name: query.done.slice(0, 60) }) : t('deal.page.lead')}</p>
        </div>
      </section>
      <div className="wrap" style={{ paddingBlock: 28 }}>
        {error ? <p className="mk-error">{t(error)}</p> : null}
        {query.done ? null : userId ? (
          <form action={closeDealAction}>
            <input type="hidden" name="token" value={token} />
            <button className="btn btn-gold" type="submit">
              {t('deal.page.confirm')}
            </button>
          </form>
        ) : (
          <Link className="btn btn-gold" href={loginHref(`/trato/${encodeURIComponent(token)}`)}>
            {t('deal.page.sign_in')}
          </Link>
        )}
      </div>
    </SiteShell>
  );
}
