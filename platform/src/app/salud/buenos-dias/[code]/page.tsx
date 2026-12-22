import type { Metadata } from 'next';
import Link from 'next/link';
import type { MessageKey } from '@/i18n';
import { db } from '@/server/db/client';
import { requestContext } from '@/server/auth/context';
import { loginHref } from '@/server/auth/return-path';
import { isDomainError } from '@/server/errors';
import { canMailSunrises, countCodeTry, readInvite } from '@/server/domains/sunrise/service';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { acceptAction } from '../actions';
import { SunWindow } from '../window';
import '../buenos-dias.css';

export const dynamic = 'force-dynamic';
/** A private link: never indexed, and never handed on to a site the reader opens next. */
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** A message key: lower case, dots and underscores. Matches "sunrise.error.code"; rejects "<b>". Try it: https://regex101.com/?regex=%5E%5Ba-z_.%5D%2B%24 */
const KEY = /^[a-z_.]+$/;

/** What the invitation says, or nothing when somebody has tried too many codes. */
async function look(code: string, userId: string | null) {
  try {
    await countCodeTry(db(), userId ?? (await requestContext()).addressHash ?? 'unknown');
    return await readInvite(db(), code, userId);
  } catch (error) {
    if (isDomainError(error)) return null;
    throw error;
  }
}

/** Where an invitation leads on a phone without the app: who asks, what it means, and one button. Opening it accepts nothing. */
export default async function InvitationPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ error?: string }> }) {
  const [{ code }, query, site] = await Promise.all([params, searchParams, siteContext()]);
  const { c, t, language, theme, member, userId } = site;
  const invite = await look(code, userId ?? null);
  const error = query.error && KEY.test(query.error) ? (query.error as MessageKey) : null;
  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <section className="bd-hero">
        <div className="wrap">
          <p className="eyebrow">{t('sunrise.title')}</p>
          <h1>{invite && !invite.own ? t(`sunrise.join.title_${invite.whose}`, { name: invite.name }) : t('sunrise.title')}</h1>
          <p className="lead">{invite && !invite.own ? t(`sunrise.join.lead_${invite.whose}`, { name: invite.name }) : t(invite ? 'sunrise.join.own' : 'sunrise.join.gone')}</p>
        </div>
      </section>
      <div className="wrap bd">
        {error ? (
          <p className="bd-error" role="alert">
            {t(error)}
          </p>
        ) : null}
        {invite && !invite.own ? (
          <div className="bd-sun" data-state="waiting">
            <SunWindow state="waiting" id="invite" />
            {userId ? (
              <form action={acceptAction}>
                <input type="hidden" name="code" value={code} />
                {invite.whose === 'mine' && canMailSunrises() ? (
                  <label className="bd-check">
                    <input type="checkbox" name="email" defaultChecked />
                    {t('sunrise.join.by_email')}
                  </label>
                ) : null}
                <button className="btn btn-gold" type="submit">
                  {t(`sunrise.join.yes_${invite.whose}`)}
                </button>
              </form>
            ) : (
              <Link className="btn btn-gold" href={loginHref(`/salud/buenos-dias/${encodeURIComponent(code)}`)}>
                {t('sunrise.join.sign_in')}
              </Link>
            )}
          </div>
        ) : null}
        <p className="bd-notice">{t('sunrise.not_emergency')}</p>
      </div>
    </SiteShell>
  );
}
