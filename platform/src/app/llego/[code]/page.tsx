import type { Metadata } from 'next';
import { requestContext } from '@/server/auth/context';
import { db } from '@/server/db/client';
import { nearAvailable, readLink } from '@/server/domains/near/service';
import { sayHour } from '@/server/domains/near/hour';
import { SITE_STATS_RULES } from '@/config/business-rules';
import { viewerTimeZone } from '@/server/time/viewer';
import { AppShell } from '@/ui/components/app-shell';
import { intlLocale } from '@/ui/mercadito/format';
import { shellContext } from '@/ui/shell-context';
import { joinAction } from '../actions';
import { Fresh, Road } from '../road';
import '../llego.css';

export const dynamic = 'force-dynamic';
/** A private link: never indexed, and never handed on to a site the reader opens next. */
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };
const EVERY = 60;

/** What somebody's people see, with or without an account: whether that person arrived, and what to do if they have not said so (docs/NEAR.md). */
export default async function LinkPage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, { t, locale, language, theme, member, userId }] = await Promise.all([params, shellContext()]);
  const now = new Date();
  const seen = nearAvailable() ? await readLink(db(), code, userId ?? null, (await requestContext()).addressHash ?? 'unknown', now) : null;
  // Whoever has no account reads the hour of here: it is the one that the traveller said.
  const timeZone = userId ? await viewerTimeZone(userId) : SITE_STATS_RULES.dayTimeZone;
  const hour = (at: Date) => sayHour(at, timeZone, intlLocale(locale));
  const journey = seen?.journey ?? null;
  const name = seen?.name ?? '';
  const [title, body] = !seen ? [t('near.link.gone'), t('near.link.gone_body')]
    : journey?.state === 'late' ? [t('near.link.late', { name }), t('near.link.late_body', { place: journey.place, hour: hour(journey.dueAt) })]
    : journey?.state === 'going' ? [t('near.link.going', { name, place: journey.place }), `${t('near.link.due', { hour: hour(journey.dueAt) })} ${t('near.link.wait')}`]
    : seen.asked ? [name, t('near.asked_at', { hour: hour(seen.asked) })]
    : seen.okAt && (!journey?.closedAt || seen.okAt > journey.closedAt) ? [t('near.notify.ok', { name }), t('near.notify.ok_body', { hour: hour(seen.okAt) })]
    : journey?.closedAt ? [t('near.link.arrived', { name }), t('near.link.arrived_body', { place: journey.place, hour: hour(journey.closedAt) })]
    : [t('near.link.none', { name }), t('near.link.none_body')];
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className={`lg is-theirs${journey?.state === 'late' ? ' is-late' : ''}`}>
        {journey ? <Road state={journey.state} startedAt={journey.startedAt.toISOString()} dueAt={journey.dueAt.toISOString()} hour={Number(now.toLocaleTimeString('en-GB', { timeZone, hour: '2-digit' }).slice(0, 2))} label={title} /> : null}
        <div role="status"><h1>{title}</h1><p className="lg-lead">{body}</p></div>
        {seen ? (
          <>
            {seen.own ? <p className="lg-do"><a href="/llego">{t('near.link.back')}</a></p> : seen.mine ? <p className="lg-say">{t('near.link.joined')}</p> : userId ? (
              <form action={joinAction}><input type="hidden" name="code" value={code} /><button type="submit" className="is-main">{t('near.link.join')}</button></form>
            ) : <><p>{t('near.link.join_lead')}</p><p className="lg-do"><a className="is-main" href={`/register?next=/llego/${encodeURIComponent(code)}`}>{t('near.link.join')}</a></p></>}
            <p className="lg-small">{t('near.link.refresh')} {t('near.not_emergency')}</p>
            <Fresh every={EVERY} />
          </>
        ) : null}
      </article>
    </AppShell>
  );
}
