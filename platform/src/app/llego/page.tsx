import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import type { MessageKey } from '@/i18n';
import { guidesContent } from '@/i18n/guides';
import { getTranslator } from '@/i18n/server';
import { NEAR_RULES } from '@/config/business-rules';
import { db } from '@/server/db/client';
import { myLink, myNear, nearAvailable, type StateView } from '@/server/domains/near/service';
import { sayHour } from '@/server/domains/near/hour';
import { EMERGENCY } from '@/server/domains/roxi/guides/facts';
import { memberPlace } from '@/server/domains/roxi/world';
import { viewerTimeZone } from '@/server/time/viewer';
import { alertWords } from '@/ui/alerts/words';
import { PhoneAlerts } from '@/ui/alerts/phone-alerts';
import { AppShell } from '@/ui/components/app-shell';
import { intlLocale } from '@/ui/mercadito/format';
import { shellContext } from '@/ui/shell-context';
import { answerAction, beginAction } from './actions';
import { Road } from './road';
import './llego.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t('near.title'), description: t('near.lead'), alternates: await publicAlternates('/llego') };
}
export const dynamic = 'force-dynamic';

/** The waits that people say most. */
const IN = [30, 60, 120, 180, 300] as const;
/** A message key. Matches "near.error.hour"; rejects "<b>". Tester: https://regex101.com/?regex=%5Enear%5C.%5Ba-z_.%5D%2B%24 */
const KEY = /^near\.[a-z_.]+$/;
const DONE: Readonly<Record<string, MessageKey>> = { left: 'near.done.left', link: 'near.done.link', well: 'near.well_said', alone: 'near.well_alone', joined: 'near.link.joined' };

/** "Avísame cuando llegues" (docs/NEAR.md): where they go, their answer, who is told, and who they look after. */
export default async function ArrivingPage({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const { t, locale, language, theme, member, userId } = await shellContext();
  const { error, done } = await searchParams;
  const now = new Date();
  const mine = userId && nearAvailable() ? await myNear(db(), userId, now) : null;
  const [timeZone, link, place] = userId && mine ? await Promise.all([viewerTimeZone(userId), myLink(db(), userId), memberPlace(db(), userId)]) : ['UTC', '', null];
  const hour = (at: Date) => sayHour(at, timeZone, intlLocale(locale));
  const wait = (minutes: number) => new Intl.NumberFormat(intlLocale(locale), { style: 'unit', unit: minutes < 60 ? 'minute' : 'hour', unitDisplay: 'long' }).format(minutes < 60 ? minutes : minutes / 60);
  const journey = mine?.journey ?? null;
  const waited = journey && journey.state !== 'arrived' && journey.dueAt <= now;
  const text = journey && journey.state !== 'arrived' ? t('near.share_text', { place: journey.place, hour: hour(journey.dueAt), link }) : t('near.share_plain', { link });
  const lines = EMERGENCY[place?.code.split('.')[1] ?? ''];
  const calls = guidesContent(locale).emergency;
  const stateOf = (one: StateView) => {
    const going = one.journey;
    if (going?.state === 'late') return t('near.notify.late_body', { place: going.place, hour: hour(going.dueAt) });
    if (going?.state === 'going') return `${t('near.link.going', { name: one.name, place: going.place })}. ${t('near.link.due', { hour: hour(going.dueAt) })}`;
    if (one.asked) return t('near.asked_at', { hour: hour(one.asked) });
    if (going?.closedAt) return t('near.link.arrived_body', { place: going.place, hour: hour(going.closedAt) });
    return one.okAt ? t('near.ok_at', { hour: hour(one.okAt) }) : t('near.quiet');
  };
  const press = (step: string, words: string, look = '', id?: string, about?: string) => (
    <form action={answerAction}><input type="hidden" name="step" value={step} />{id ? <input type="hidden" name="id" value={id} /> : null}<button type="submit" className={look} aria-label={about}>{words}</button></form>
  );

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="lg">
        <header><h1>{t('near.title')}</h1>{journey ? null : <p>{t('near.lead')}</p>}</header>
        {error && KEY.test(error) ? <p className="lg-say is-wrong" role="alert">{t(error as MessageKey)}</p> : done && DONE[done] ? <p className="lg-say" role="status">{t(DONE[done])}</p> : null}

        {mine?.asked ? (
          <section className="lg-shaken">
            <h2>{t('near.shaken.title')}</h2><p>{t('near.shaken.body')}</p>
            {press('well', t('near.act.well'), 'is-main')}
            {lines ? <p className="lg-calls">{t('near.shaken.help')} <a href={`tel:${lines.ambulance}`}>{calls.ambulance} {lines.ambulance}</a> <a href={`tel:${lines.fire}`}>{calls.fire} {lines.fire}</a></p> : null}
          </section>
        ) : null}

        {!mine ? (
          <>
            <Road state="going" startedAt={new Date(now.getTime() - 3_600_000).toISOString()} dueAt={new Date(now.getTime() + 3_600_000).toISOString()} hour={17} label="" />
            {userId ? <p className="lg-say is-wrong">{t('near.error.unavailable')}</p> : <p className="lg-do"><a className="is-main" href="/register?next=/llego">{t('auth.bar.register')}</a><a href="/login?next=/llego">{t('nav.sign_in')}</a></p>}
          </>
        ) : journey ? (
          <section className="lg-now">
            <Road state={journey.state} startedAt={journey.startedAt.toISOString()} dueAt={journey.dueAt.toISOString()} hour={Number(now.toLocaleTimeString('en-GB', { timeZone, hour: '2-digit' }).slice(0, 2))} label={t('near.going', { place: journey.place })} />
            <h2>{journey.state === 'arrived' ? t(mine.people.length ? 'near.arrived_me' : 'near.arrived_alone', { place: journey.place }) : t(waited ? 'near.asking' : 'near.going', { place: journey.place })}</h2>
            {journey.state === 'arrived' ? <p className="lg-do"><a href="#otro">{t('near.again')}</a></p> : (
              <>
                <p>{journey.state === 'late' ? t('near.late_me') : t('near.due', { hour: hour(journey.dueAt) })}</p>
                <div className="lg-answers">{press('arrived', t('near.act.arrived'), 'is-main')}{press('more', t('near.act.more', { minutes: NEAR_RULES.moreMinutes }))}{press('stop', t('near.act.stop'), 'is-quiet')}</div>
              </>
            )}
          </section>
        ) : null}

        {mine && (!journey || journey.state === 'arrived') ? (
          <form className="lg-new" action={beginAction} id="otro">
            <label><span>{t('near.where')}</span><input name="place" required maxLength={NEAR_RULES.placeMaxLength} placeholder={t('near.where_hint')} autoComplete="off" /></label>
            <fieldset>
              <legend>{t('near.when')}</legend>
              {IN.map((minutes, i) => <label key={minutes}><input type="radio" name="in" value={minutes} defaultChecked={i === 1} /><span>{t('near.in', { time: wait(minutes) })}</span></label>)}
              <label className="lg-at"><input type="radio" name="in" value="" /><span>{t('near.at')}</span><input type="time" name="at" aria-label={t('near.when')} /></label>
            </fieldset>
            <button type="submit" className="is-main">{t('near.go')}</button>
            <p className="lg-small">{t('near.no_track')}</p>
          </form>
        ) : null}

        {mine ? (
          <>
            <section className="lg-people">
              <h2>{t('near.people')}</h2>
              {mine.people.length ? <ul>{mine.people.map((one) => <li key={one.userId}><span>{one.name}{one.id ? null : <small>{t('near.people_mornings')}</small>}</span>{one.id ? press('leave', t('near.out'), 'is-quiet', one.id, t('near.people_out', { name: one.name })) : null}</li>)}</ul> : <p>{t('near.people_none')}</p>}
              <p className="lg-do"><a className={mine.people.length ? '' : 'is-main'} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener">{t('near.share')}</a></p>
              <details><summary>{t('near.change_link')}</summary><p>{t('near.change_note')}</p>{press('link', t('near.change_link'))}</details>
            </section>
            {mine.following.length ? (
              <section className="lg-people">
                <h2>{t('near.following')}</h2>
                <ul>{mine.following.map((one) => <li key={one.id} className={one.journey?.state === 'late' ? 'is-late' : ''}><span>{one.name}<small>{stateOf(one)}</small></span>{press('leave', t('near.out'), 'is-quiet', one.id, t('near.following_out', { name: one.name }))}</li>)}</ul>
              </section>
            ) : null}
            <PhoneAlerts words={alertWords(t)} brief />
          </>
        ) : null}
        <p className="lg-small">{t('near.not_emergency')}</p>
      </article>
    </AppShell>
  );
}
