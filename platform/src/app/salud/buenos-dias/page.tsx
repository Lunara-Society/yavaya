import type { Metadata } from 'next';
import Link from 'next/link';
import type { MessageKey } from '@/i18n';
import { SUNRISE_RULES } from '@/config/business-rules';
import { db } from '@/server/db/client';
import { loginHref } from '@/server/auth/return-path';
import { hourOf } from '@/server/domains/sunrise/day';
import { canMailSunrises, mySunrise, theirSunrises, type MySunrise, type TheirSunrise } from '@/server/domains/sunrise/service';
import { siteUrl } from '@/server/seo';
import { viewerTimeZone, zonedFormat } from '@/server/time/viewer';
import { intlLocale } from '@/ui/mercadito/format';
import { siteContext } from '@/ui/site/context';
import { ShareOnWhatsApp } from '@/ui/site/share-whatsapp';
import { SiteShell } from '@/ui/site/site-shell';
import { hourAction, inviteAction, pairAction, raiseAction, restAction } from './actions';
import { SunWindow } from './window';
import './buenos-dias.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('sunrise.title'), description: t('sunrise.lead') };
}

const PAGE = '/salud/buenos-dias';
const STEPS = ['1', '2', '3', '4', '5'] as const;
/** A message key: lower case, dots and underscores. Matches "sunrise.error.code"; rejects "<b>". Try it: https://regex101.com/?regex=%5E%5Ba-z_.%5D%2B%24 */
const KEY = /^[a-z_.]+$/;
/** An invitation code. Matches "K7MTR4QX"; rejects "<b>". Try it: https://regex101.com/?regex=%5E%5BA-Z0-9%5D%7B8%7D%24 */
const CODE = /^[A-Z0-9]{8}$/;
const HOURS = Array.from({ length: (SUNRISE_RULES.latestMinute - SUNRISE_RULES.earliestMinute) / SUNRISE_RULES.stepMinutes + 1 }, (_, index) => SUNRISE_RULES.earliestMinute + index * SUNRISE_RULES.stepMinutes);

type Query = { error?: string; invite?: string };

/**
 * "Buenos días" on the website: for the family on any phone, an iPhone
 * included, and for whoever would rather not install anything. The same
 * windows as in the app, with plain buttons in place of the finger.
 */
export default async function SunrisePage({ searchParams }: { searchParams: Promise<Query> }) {
  const [query, site] = await Promise.all([searchParams, siteContext()]);
  const { c, t, locale, language, theme, member, userId } = site;
  const [mine, theirs, zone] = await Promise.all([userId ? mySunrise(db(), userId) : null, userId ? theirSunrises(db(), userId) : ([] as TheirSunrise[]), viewerTimeZone(userId ?? undefined)]);
  const time = (iso: string, where = zone) => zonedFormat(intlLocale(locale), where, { timeStyle: 'short' }).format(new Date(iso));
  // In Spanish one o'clock is one and the others are many: "a la 1:15", "a las 2:15".
  const said = (iso: string) => (locale === 'es' ? `${time(iso).startsWith('1:') ? 'la' : 'las'} ${time(iso)}` : time(iso));
  const date = (iso: string) => zonedFormat(intlLocale(locale), zone, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso));
  const error = query.error && KEY.test(query.error) ? (query.error as MessageKey) : null;
  const invite = query.invite && CODE.test(query.invite) ? query.invite : null;
  const link = `${siteUrl()}${PAGE}/${invite}`;

  const stateLine = (sun: MySunrise | TheirSunrise, name: string) => {
    if (sun.state === 'up') return t('sunrise.state.up', { time: said(sun.lastAt) });
    if (sun.state === 'waiting') return t('sunrise.state.waiting', { time: hourOf(sun.byMinute) });
    if (sun.state === 'resting') return t('sunrise.state.resting', { date: date(`${sun.restUntil}T12:00:00Z`) });
    if (sun.state === 'spoke') return t('sunrise.state.spoke', { who: sun.spoke?.name ?? '', name });
    return t('sunrise.state.late', { date: date(sun.lastAt) });
  };
  const step = (id: string, name: string, label: MessageKey, gold = false) => (
    <form action={pairAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="step" value={name} />
      <button className={`btn ${gold ? 'btn-gold' : 'btn-line'}`} type="submit">
        {t(label)}
      </button>
    </form>
  );

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member} house="salud">
      <section className="bd-hero">
        <div className="wrap">
          <p className="eyebrow">{t('district.salud.name')}</p>
          <h1>{t('sunrise.title')}</h1>
          <p className="lead">{t('sunrise.lead')}</p>
        </div>
      </section>
      <div className="wrap bd">
        {error ? (
          <p className="bd-error" role="alert">
            {t(error)}
          </p>
        ) : null}
        {!userId ? (
          <Link className="btn btn-gold" href={loginHref(PAGE)}>
            {t('sunrise.sign_in')}
          </Link>
        ) : (
          <>
            {theirs.length ? (
              <section aria-labelledby="theirs">
                <h2 className="h-md" id="theirs" style={{ marginTop: 8 }}>
                  {t('sunrise.theirs.title')}
                </h2>
                {theirs.map((sun) => (
                  <article key={sun.id} className="bd-sun" data-state={sun.state}>
                    <SunWindow state={sun.state} id={sun.id} />
                    <div>
                      <h3>{sun.name}</h3>
                      <p className="bd-state">{stateLine(sun, sun.name)}</p>
                      {sun.timeZone === zone ? null : <p className="muted">{t('sunrise.theirs.zone', { time: time(new Date().toISOString(), sun.timeZone) })}</p>}
                      {sun.callAt ? <p>{t('sunrise.theirs.call')}</p> : null}
                      {sun.state === 'late' ? <p>{t('sunrise.theirs.late_help')}</p> : null}
                      <div className="bd-buttons">
                        {sun.state === 'late' || sun.callAt ? step(sun.id, 'spoke', 'sunrise.theirs.spoke', true) : null}
                        {sun.state === 'up' ? step(sun.id, 'hug', 'sunrise.theirs.hug', !sun.callAt) : null}
                        {canMailSunrises() ? step(sun.id, sun.byEmail ? 'quiet' : 'mail', sun.byEmail ? 'sunrise.theirs.email_off' : 'sunrise.theirs.email_on') : null}
                        {step(sun.id, 'stop', 'sunrise.theirs.leave')}
                      </div>
                    </div>
                  </article>
                ))}
              </section>
            ) : null}

            <section aria-labelledby="mine">
              <h2 className="h-md" id="mine">
                {t('sunrise.mine.title')}
              </h2>
              <div className="bd-sun" data-state={mine?.state ?? 'waiting'}>
                <SunWindow state={mine?.state ?? 'waiting'} id="mine" />
                <div>
                  {!mine ? <p>{t('sunrise.mine.none')}</p> : null}
                  {mine?.state === 'up' ? <p className="bd-state">{t('sunrise.mine.up', { time: said(mine.lastAt) })}</p> : null}
                  {mine?.restUntil && mine.state === 'resting' ? <p>{t('sunrise.mine.resting', { date: date(`${mine.restUntil}T12:00:00Z`) })}</p> : null}
                  <div className="bd-buttons">
                    {mine?.state === 'up' ? null : (
                      <form action={raiseAction}>
                        <button className="btn btn-gold" type="submit">
                          {t('sunrise.mine.raise')}
                        </button>
                      </form>
                    )}
                    {mine?.people.length ? (
                      <form action={raiseAction}>
                        <input type="hidden" name="call" value="1" />
                        <button className="btn btn-line" type="submit">
                          {t('sunrise.mine.call')}
                        </button>
                      </form>
                    ) : null}
                  </div>
                </div>
              </div>
              {mine ? (
                <>
                  <h3 className="h-sm">{t('sunrise.mine.people')}</h3>
                  {mine.people.length === 0 ? <p>{t('sunrise.mine.nobody')}</p> : null}
                  {mine.people.map((person) => (
                    <div key={person.id} className="bd-person">
                      <p>
                        <strong>{person.name}</strong>
                        {person.hugAt ? ` · ${t('sunrise.mine.hug')}, ${date(person.hugAt)}` : ''}
                      </p>
                      {step(person.id, 'stop', 'sunrise.mine.remove')}
                    </div>
                  ))}
                  <form action={hourAction} className="bd-hour">
                    <label>
                      {t('sunrise.mine.by')}
                      <select name="by" defaultValue={mine.byMinute}>
                        {HOURS.map((minute) => (
                          <option key={minute} value={minute}>
                            {hourOf(minute)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button className="btn btn-line" type="submit">
                      {t('sunrise.mine.save')}
                    </button>
                  </form>
                  <form action={restAction}>
                    <input type="hidden" name="rest" value={mine.state === 'resting' ? '0' : '1'} />
                    <button className="btn btn-line" type="submit">
                      {t(mine.state === 'resting' ? 'sunrise.mine.wake' : 'sunrise.mine.rest')}
                    </button>
                  </form>
                </>
              ) : null}
            </section>

            <section aria-labelledby="invite">
              <h2 className="h-md" id="invite">
                {t('sunrise.invite.title')}
              </h2>
              {invite ? (
                <>
                  <p>{t('sunrise.invite.ready', { days: SUNRISE_RULES.inviteDays })}</p>
                  <p className="bd-code">{`${invite.slice(0, 4)} ${invite.slice(4)}`}</p>
                  <p className="bd-link">{link}</p>
                  <ShareOnWhatsApp text={`${t('sunrise.title')}: ${link}`} label={t('share.whatsapp')} />
                </>
              ) : (
                <div className="bd-buttons">
                  {(['mine', 'yours'] as const).map((whose) => (
                    <form key={whose} action={inviteAction}>
                      <input type="hidden" name="whose" value={whose} />
                      <button className="btn btn-line" type="submit">
                        {t(`sunrise.invite.${whose}`)}
                      </button>
                    </form>
                  ))}
                </div>
              )}
              {theirs.length ? null : <p className="muted">{t('sunrise.theirs.none')}</p>}
            </section>
          </>
        )}

        <p className="bd-notice">{t('sunrise.not_emergency')}</p>
        <h2 className="h-md">{t('sunrise.how.title')}</h2>
        <ol className="bd-steps">
          {STEPS.map((item) => (
            <li key={item}>
              <span>{t(`sunrise.how.${item}`)}</span>
            </li>
          ))}
        </ol>
      </div>
    </SiteShell>
  );
}
