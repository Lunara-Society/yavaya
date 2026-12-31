import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { MessageKey } from '@/i18n';
import { db } from '@/server/db/client';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { hasPermission } from '@/server/domains/access/authorize';
import { appHealth } from '@/server/domains/ops/app-health';
import { APP_DECISIONS, appQueue } from '@/server/domains/safety/reports';
import { formatDate } from '@/ui/mercadito/format';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { changeAlphaAccessAction, resolveAppTicketAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

/** The app's own desk: what people report from it that has no other queue, and how it is doing on their phones (docs/APP-HEALTH.md). */
export default async function AppDeskPage({ searchParams }: { searchParams: Promise<{ alpha?: string }> }) {
  const { c, t, locale, language, theme, member, userId } = await siteContext();
  if (!userId) redirect(await signInPath());
  if (!(await hasPermission(db(), userId, 'moderation.queue.read'))) notFound();
  const session = await currentSession();
  const actor = session ? { userId, status: session.user.status } : null;
  const [queue, health, manageAlpha] = await Promise.all([appQueue(db(), actor), appHealth(db(), actor), hasPermission(db(), userId, 'settings.manage')]);
  const { alpha } = await searchParams;
  const notice = ['saved', 'not_found', 'unverified', 'administrator', 'invalid'].find((value) => value === alpha);

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <section className="mk-head">
        <div className="wrap">
          <h1>{t('app.mod.title')}</h1>
          <p className="lead mb0">{t('app.mod.lead')}</p>
        </div>
      </section>
      <div className="wrap" style={{ paddingBottom: 56 }}>
        {manageAlpha && (
          <section className="card" style={{ marginBottom: 24 }}>
            <h2>{t('app.alpha.title')}</h2>
            <p>{t('app.alpha.lead')}</p>
            {notice && <p role="status">{t(`app.alpha.result.${notice}` as MessageKey)}</p>}
            <form action={changeAlphaAccessAction} className="mk-form">
              <label>{t('app.alpha.email')}<input required type="email" name="email" maxLength={254} /></label>
              <div className="btn-row">
                <button className="btn btn-gold" type="submit" name="decision" value="grant">{t('app.alpha.grant')}</button>
                <button className="btn btn-line" type="submit" name="decision" value="revoke">{t('app.alpha.revoke')}</button>
              </div>
            </form>
          </section>
        )}
        {queue.length === 0 ? <p className="mk-empty">{t('app.mod.empty')}</p> : <p className="muted">{t('app.mod.act_note')}</p>}
        <div className="mk-queue">
          {queue.map((item) => (
            <article key={item.ticketId} className="card">
              <p className="muted mb0">
                {item.code} · {t(`mercadito.mod.priority.${item.priority}` as MessageKey)} · {formatDate(item.createdAt, locale)}
              </p>
              <h2 style={{ fontSize: '1.15rem', margin: '4px 0' }}>{t(`app.mod.subject.${item.subject}` as MessageKey)}</h2>
              {item.member ? (
                <p className="mb0">
                  <Link href={`/members/${item.member.yayId}`}>
                    {item.member.name} · {item.member.yayId}
                  </Link>
                </p>
              ) : null}
              <ul style={{ margin: '8px 0 0 18px' }}>
                {item.reports.map((report, index) => (
                  <li key={index}>
                    <strong>{t(`mercadito.report.category.${report.category}` as MessageKey)}</strong>
                    {report.description ? ` — ${report.description}` : ''}
                  </li>
                ))}
              </ul>
              <form action={resolveAppTicketAction} className="mk-form" style={{ marginTop: 12, maxWidth: 'none' }}>
                <input type="hidden" name="ticketId" value={item.ticketId} />
                <label>
                  {t('profiles.mod.note')}
                  <textarea name="note" maxLength={2000} style={{ minHeight: 60 }} />
                </label>
                <div className="btn-row">
                  {APP_DECISIONS.map((decision) => (
                    <button key={decision} className={decision === 'dismiss' ? 'btn btn-line' : 'btn btn-gold'} type="submit" name="decision" value={decision}>
                      {t(`app.mod.decision.${decision}` as MessageKey)}
                    </button>
                  ))}
                </div>
              </form>
            </article>
          ))}
        </div>

        <h2 className="h-md" style={{ marginTop: 34 }}>
          {t('app.mod.counts', { days: health.days })}
        </h2>
        <div className="ops-stats">
          {health.counts.map((row) => (
            <div key={row.name} className="ops-stat">
              <span className="ops-count">{row.n}</span>
              <span className="ops-label">{t(`app.count.${row.name}` as MessageKey)}</span>
            </div>
          ))}
        </div>

        <h2 className="h-md" style={{ marginTop: 34 }}>
          {t('app.mod.failures')}
        </h2>
        {health.failures.length === 0 ? (
          <p>{t('app.mod.no_failures')}</p>
        ) : (
          <ul style={{ paddingLeft: 18 }}>
            {health.failures.map((row) => (
              <li key={`${row.message}${row.place}${row.version}`} style={{ marginBottom: 10 }}>
                <strong style={{ overflowWrap: 'anywhere' }}>{row.message}</strong>
                <br />
                <span className="muted" style={{ overflowWrap: 'anywhere' }}>
                  {t('app.mod.times', { n: row.n, version: row.version })} · {formatDate(row.lastAt, locale)} · {row.place}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SiteShell>
  );
}
