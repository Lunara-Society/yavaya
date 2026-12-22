import type { Metadata } from 'next';
import type { MessageKey } from '@/i18n';
import { db } from '@/server/db/client';
import { followRequest } from '@/server/domains/company/service';
import { viewerTimeZone, zonedFormat } from '@/server/time/viewer';
import { intlLocale } from '@/ui/mercadito/format';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { SITE_STATS_RULES } from '@/config/business-rules';
import '../compania.css';

export const dynamic = 'force-dynamic';
/** A private link: never indexed, and never handed on to a site the reader opens next. */
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** What `generateToken` writes. Matches "aZ9_-x…" of 20 to 80; rejects "../x". Try it: https://regex101.com/?regex=%5E%5BA-Za-z0-9_-%5D%7B20%2C80%7D%24 */
const TOKEN = /^[A-Za-z0-9_-]{20,80}$/;
const REFRESH_SECONDS = '60';
const TRACK = ['open', 'matched', 'here', 'done'] as const;

/** The family's page: how it is going and who is there, and nothing about anybody's health. It needs no account. */
export default async function FollowPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  const view = TOKEN.test(token) ? await followRequest(db(), token) : null;
  const zone = userId ? await viewerTimeZone(userId) : SITE_STATS_RULES.dayTimeZone;
  const time = (at: Date) => zonedFormat(intlLocale(locale), zone, { timeStyle: 'short' }).format(at);
  const reached = view ? TRACK.indexOf(view.status as (typeof TRACK)[number]) : -1;

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <section className="cp-hero">
        <div className="wrap">
          <h1>{t('company.follow.title')}</h1>
          <p className="lead">{view ? t('company.follow.lead') : t('company.follow.gone')}</p>
        </div>
      </section>
      {view ? (
        <div className="wrap cp">
          {view.status === 'done' || view.status === 'cancelled' ? null : <meta httpEquiv="refresh" content={REFRESH_SECONDS} />}
          <p className="cp-state" role="status">
            {view.status === 'here' && view.update ? t(`company.update.${view.update.key}` as MessageKey) : t(`company.status.${view.status}` as MessageKey)}
          </p>
          {view.status === 'here' && view.update ? <p className="muted">{time(view.update.at)}</p> : null}
          {reached >= 0 ? (
            <ol className="cp-track">
              {TRACK.map((step, index) => (
                <li key={step} data-on={index <= reached ? 'true' : 'false'}>
                  {t(`company.status.${step}` as MessageKey)}
                </li>
              ))}
            </ol>
          ) : null}
          <p className="cp-line">
            {t('company.follow.when', { date: zonedFormat(intlLocale(locale), zone, { dateStyle: 'full', timeStyle: 'short' }).format(view.startsAt), hours: view.hours, town: view.town })}
          </p>
          {view.companion ? (
            <p className="cp-line">
              <strong>{t('company.follow.companion', { name: view.companion.name })}</strong>
              <br />
              <span className="muted">{view.companion.times === 0 ? t('company.follow.first_time') : t('company.follow.companion_facts', { times: view.companion.times, thanks: view.companion.thanks })}</span>
            </p>
          ) : (
            <p className="cp-line">{t('company.follow.nobody')}</p>
          )}
          {view.hereAt ? <p className="cp-line">{t('company.follow.since', { time: time(view.hereAt) })}</p> : null}
          {view.endedAt && view.status === 'done' ? <p className="cp-line">{t('company.follow.ended', { time: time(view.endedAt) })}</p> : null}
          <p className="cp-notice">{t('company.not_medical')}</p>
          <p className="muted">{t('company.follow.refresh')}</p>
        </div>
      ) : null}
    </SiteShell>
  );
}
