import type { Metadata } from 'next';
import Link from 'next/link';
import type { MessageKey } from '@/i18n';
import { db } from '@/server/db/client';
import { loginHref } from '@/server/auth/return-path';
import { companyAvailable, myCompany, waitingCount, type CompanyView } from '@/server/domains/company/service';
import { viewerTimeZone, zonedFormat } from '@/server/time/viewer';
import { intlLocale } from '@/ui/mercadito/format';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { PlazaWall } from '@/ui/plaza/wall';
import './compania.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('company.title'), description: t('company.lead') };
}

const STEPS = ['1', '2', '3', '4', '5'] as const;

/**
 * "No vas solo" on the website: what it is, how it protects both people, and
 * where the member's own requests stand. Asking and offering happen in the
 * app, and the page says so instead of showing buttons that would lead nowhere.
 */
export default async function CompanyPage() {
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  const [waiting, mine, zone] = await Promise.all([waitingCount(db()), userId ? myCompany(db(), userId) : ([] as CompanyView[]), viewerTimeZone(userId ?? undefined)]);
  const when = (iso: string) => zonedFormat(intlLocale(locale), zone, { dateStyle: 'full', timeStyle: 'short' }).format(new Date(iso));
  const count = waiting === 0 ? t('company.waiting_none') : waiting === 1 ? t('company.waiting_one') : t('company.waiting', { count: waiting });

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} house="salud">
      <PlazaWall house="salud" />
      <section className="cp-hero">
        <div className="wrap">
          <p className="eyebrow">{t('district.salud.name')}</p>
          <h1>{t('company.title')}</h1>
          <p className="lead">{t('company.lead')}</p>
        </div>
      </section>
      <div className="wrap cp">
        <p className="cp-notice">{t('company.not_medical')}</p>
        <p className="cp-line">
          <strong>{companyAvailable() ? count : t('company.unavailable')}</strong> {t('company.in_app')}
        </p>

        <h2 className="h-md" style={{ marginTop: 34 }}>
          {t('company.how.title')}
        </h2>
        <ol className="cp-steps">
          {STEPS.map((step) => (
            <li key={step}>
              <span>{t(`company.how.${step}` as MessageKey)}</span>
            </li>
          ))}
        </ol>

        <h2 className="h-md" style={{ marginTop: 34 }}>
          {t('company.mine.title')}
        </h2>
        {!userId ? (
          <Link className="btn btn-gold" href={loginHref('/salud/compania')}>
            {t('company.mine.sign_in')}
          </Link>
        ) : mine.length === 0 ? (
          <p>{t('company.mine.empty')}</p>
        ) : (
          mine.map((item) => (
            <article key={item.id} className="cp-row">
              <p>
                <strong>{t(`company.kind.${item.kind}` as MessageKey)}</strong> · {t(`company.status.${item.status}` as MessageKey)}
              </p>
              <p className="muted">
                {when(item.startsAt)} · {item.town}
              </p>
              {item.companion ? (
                <p>
                  {t('company.mine.with', { name: item.companion.name })}
                  {item.companion.phone ? ` · ${item.companion.phone}` : ''}
                </p>
              ) : null}
              {item.person ? <p>{[t('company.mine.for', { name: item.person.name }), item.person.place, item.person.phone].filter(Boolean).join(' · ')}</p> : null}
              {item.code ? <p>{t('company.mine.code', { code: item.code })}</p> : null}
              {item.offers.length ? <p>{item.offers.length === 1 ? t('company.mine.offers_one') : t('company.mine.offers', { count: item.offers.length })}</p> : null}
              {item.follow ? (
                <p>
                  <Link href={`/salud/compania/${item.follow}`}>{t('company.mine.follow')}</Link>
                </p>
              ) : null}
            </article>
          ))
        )}
      </div>
    </SiteShell>
  );
}
