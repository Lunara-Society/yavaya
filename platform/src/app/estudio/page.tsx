import type { Metadata } from 'next';
import Link from 'next/link';
import { randomUUID } from 'node:crypto';
import { AD_MAKE_KEYS, AD_MAKES, AD_SECONDS, AD_STYLE_KEYS, creditsFor, creditsPerSecond, FILM_PACKS, FILM_PLANS, FILM_SALES, PACK_MONTHS, USUAL_MAKE } from '@/config/film-plans';
import type { MessageKey } from '@/i18n';
import { db } from '@/server/db/client';
import { ads, offered } from '@/server/domains/film-studio/ads';
import { salesReady } from '@/server/domains/film-studio/billing';
import { purse } from '@/server/domains/film-studio/credits';
import { MOVING } from '@/server/domains/film-studio/service';
import { OPEN_STATUSES } from '@/server/domains/mercadito/rules';
import { sellerListings } from '@/server/domains/mercadito/service';
import { siteContext } from '@/ui/site/context';
import { SiteShell } from '@/ui/site/site-shell';
import { agreeAction, buyAction, orderAction, priceAction, renewAction } from './actions';
import { Looking, Press } from './client';
import { atTheStudio } from './who';
import '../admin/estudio/estudio.css';
import './ads.css';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await siteContext();
  return { title: t('ads.title'), ...(FILM_SALES.open ? { description: t('ads.lead') } : { robots: { index: false } }) };
}

const LONGEST = Math.max(...AD_SECONDS);
const RULES = [1, 2, 3, 4, 5, 6, 7];
/** An i18n key as our own redirect writes it. Matches "ads.error.old"; rejects "<b>". Tester: https://regex101.com/?flavor=javascript&regex=%5E%5Ba-z_.%5D%7B3%2C60%7D%24 */
const KEY = /^[a-z_.]{3,60}$/;
type Query = Partial<Record<'ask' | 'error' | 'purchase' | 'cost' | 'have' | 'most', string>>;

/** Yavaya Studio for members (docs/STUDIO-PLANS.md): their own listing, made into a short video. */
export default async function StudioPage({ searchParams }: { searchParams: Promise<Query> }) {
  const who = await atTheStudio();
  const { c, t, locale, language, theme, member } = await siteContext();
  const query = await searchParams;
  const [held, listings, films, asked] = await Promise.all([purse(db(), who.userId), sellerListings(db(), who.userId, locale), ads(db(), who.userId), query.ask ? offered(db(), who, query.ask).catch(() => null) : null]);
  const mine = listings.filter((one) => (OPEN_STATUSES as readonly string[]).includes(one.status) && one.coverMediaId);
  const day = (date: Date) => new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(date);
  const n = (value: number) => value.toLocaleString(locale);
  // A bare "$" is another money in half of the region.
  const price = (minor: number) => `US$${(minor / 100).toFixed(minor % 100 ? 2 : 0)}`;
  const filmsIn = (credits: number) => Math.floor(credits / creditsFor(LONGEST, USUAL_MAKE));
  const moving = films.some((film) => MOVING.includes(film.state));
  const sold = salesReady();
  const said = query.error && KEY.test(query.error) ? t(query.error as MessageKey, { cost: query.cost ?? '', have: query.have ?? '', most: query.most ?? '' }) : null;
  const short = asked?.credits ? asked.credits > held.available : false;
  const attempt = randomUUID();
  const buy = (name: 'plan' | 'pack', value: string) =>
    sold ? (
      <form action={buyAction}>
        <input type="hidden" name={name} value={value} />
        <input type="hidden" name="attempt" value={attempt} />
        <Press>{t('ads.plan.buy')}</Press>
      </form>
    ) : (
      <span className="muted">{t('ads.plan.soon')}</span>
    );

  return (
    <SiteShell c={c} t={t} language={language} theme={theme} member={member}>
      <div className="wrap fs">
        <h1>{t('ads.title')}</h1>
        <p className="muted">{t('ads.lead')}</p>
        {FILM_SALES.open ? null : <p role="note">{t('ads.closed')}</p>}
        {said ? <p className="fs-error" role="alert">{said}</p> : null}
        {query.purchase === 'paid' ? <p role="status">{t('ads.paid')}</p> : null}
        {query.purchase === 'returned' ? <p role="status">{t('payments.returned')}</p> : null}
        {query.purchase === 'failed' ? <p className="fs-error" role="alert">{t('payments.failed')}</p> : null}
        {query.purchase === 'cancelled' ? <p role="status">{t('payments.cancelled')}</p> : null}

        <section className="fs-card">
          {who.founder ? (
            <p>{t('ads.founder')}</p>
          ) : (
            <>
              <h2>{t('ads.credits', { n: n(held.available) })}</h2>
              {held.held ? <p>{t('ads.credits.plan', { n: n(held.planCredits), date: day(held.held.periodEnd) })}</p> : null}
              {held.boughtUntil ? <p>{t('ads.credits.bought', { n: n(held.boughtCredits), date: day(held.boughtUntil) })}</p> : null}
              <p className="muted">{t('ads.credits.films', { n: n(filmsIn(held.available)) })}</p>
            </>
          )}
        </section>

        {!held.agreedAt ? (
          <section className="fs-card">
            <h2>{t('ads.rules')}</h2>
            <ol className="ad-rules">{RULES.map((rule) => <li key={rule}>{t(`ads.rules.${rule}` as MessageKey)}</li>)}</ol>
            <form action={agreeAction} className="fs-row">
              <label className="ad-check">
                <input type="checkbox" name="agree" value="yes" required /> {t('ads.rules.agree')}
              </label>
              <Press gold>{t('ads.rules.go')}</Press>
            </form>
          </section>
        ) : asked ? (
          <section className="fs-card">
            <p className="fs-price">{asked.credits === null ? t('ads.price.usd', { usd: price(Math.round(Number(asked.priceUsd) * 100)) }) : short ? t('ads.price.short', { cost: n(asked.credits), have: n(held.available) }) : t('ads.price.credits', { cost: n(asked.credits), left: n(held.available - asked.credits) })}</p>
            {asked.credits === null || short ? null : <p>{t('ads.back')}</p>}
            <div className="fs-row">
              {short ? null : (
                <form action={orderAction}>
                  <input type="hidden" name="ask" value={asked.batchId} />
                  <Press gold>{t('ads.yes')}</Press>
                </form>
              )}
              <Link className="btn" href="/estudio">
                {t('ads.no')}
              </Link>
            </div>
          </section>
        ) : mine.length ? (
          <form action={priceAction} className="fs-card">
            <fieldset>
              <legend>{t('ads.choose')}</legend>
              <div className="ad-list">
                {mine.map((one, at) => (
                  <label key={one.id} className="ad-one">
                    <input type="radio" name="listing" value={one.id} required defaultChecked={at === 0} />
                    {/* eslint-disable-next-line @next/next/no-img-element -- Our own media, already sized. */}
                    <img src={`/media/${one.coverMediaId}`} alt="" loading="lazy" />
                    <span>{one.title}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>{t('ads.scene')}</legend>
              <div className="fs-choices">
                {AD_STYLE_KEYS.map((style, at) => (
                  <label key={style}>
                    <input type="radio" name="style" value={style} defaultChecked={at === 0} /> {t(`ads.scene.${style}` as MessageKey)}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>{t('ads.length')}</legend>
              <div className="fs-choices">
                {AD_SECONDS.map((seconds) => (
                  <label key={seconds}>
                    <input type="radio" name="seconds" value={seconds} defaultChecked={seconds === LONGEST} /> {t('ads.seconds', { n: seconds })}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>{t('ads.make')}</legend>
              <div className="fs-choices">
                {AD_MAKE_KEYS.map((key) => (
                  <label key={key}>
                    <input type="radio" name="make" value={key} defaultChecked={key === USUAL_MAKE} /> {t(`ads.quality.${AD_MAKES[key].quality}` as MessageKey)}, {AD_MAKES[key].resolution}
                    {who.founder ? '' : ` · ${t('ads.cost_second', { n: n(creditsPerSecond(key)) })}`}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="fs-row">
              <Press gold wait={t('ads.price.wait')}>{t('ads.price')}</Press>
            </div>
          </form>
        ) : (
          <section className="fs-card">
            <p>{t('ads.none')}</p>
            <p>
              <Link className="btn btn-gold" href="/mercadito/publish">
                {t('ads.publish')}
              </Link>
            </p>
          </section>
        )}

        <section className="fs-card" id="videos">
          <h2>{t('ads.films')}</h2>
          {moving ? <Looking /> : null}
          {moving ? <p role="status">{t('ads.films.time')}</p> : null}
          {films.length ? (
            <ul className="fs-films">
              {films.map((film) => (
                <li key={film.id} className="fs-film">
                  <strong>{(film.inputs as Array<{ title: string }>)[0]?.title}</strong>
                  {film.storageKey ? (
                    <>
                      <video controls playsInline preload="metadata" src={`/estudio/film/${film.id}`} />
                      <a href={`/estudio/film/${film.id}?download=1`}>{t('ads.films.save')}</a>
                    </>
                  ) : MOVING.includes(film.state) ? (
                    <span className="muted">{t(`film.state.${film.state}` as MessageKey)}</span>
                  ) : (
                    <span>{t(who.founder ? 'ads.films.failed_founder' : 'ads.films.failed')}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{t('ads.films.none')}</p>
          )}
          <p className="muted">{t('ads.ai')}</p>
        </section>

        <section className="fs-card" id="planes">
          <h2>{t('ads.plans')}</h2>
          <p>{t('ads.plans.lead')}</p>
          <div className="ad-plans">
            {FILM_PLANS.map((plan) => {
              const yours = held.held?.plan === plan.key;
              return (
                <div key={plan.key} className="ad-plan" data-yours={yours || undefined}>
                  <h3>{t(`ads.plan.${plan.key}` as MessageKey)}</h3>
                  <strong>{t('ads.plan.month', { price: price(plan.priceMinor) })}</strong>
                  <span>{t('ads.plan.gives', { credits: n(plan.monthlyCredits), films: filmsIn(plan.monthlyCredits) })}</span>
                  {yours && held.held ? (
                    <>
                      <span>{held.held.canceling ? t('ads.plan.ends', { date: day(held.held.periodEnd) }) : t('ads.plan.yours')}</span>
                      <form action={renewAction}>
                        <input type="hidden" name="renew" value={held.held.canceling ? 'yes' : 'no'} />
                        <Press>{t(held.held.canceling ? 'ads.plan.resume' : 'ads.plan.cancel')}</Press>
                      </form>
                    </>
                  ) : (
                    buy('plan', plan.key)
                  )}
                </div>
              );
            })}
          </div>
          <h3>{t('ads.packs')}</h3>
          <p>{t('ads.packs.lead', { months: PACK_MONTHS })}</p>
          <div className="ad-plans">
            {FILM_PACKS.map((pack) => (
              <div key={pack.key} className="ad-plan">
                <span>{t('ads.pack.gives', { credits: n(pack.credits), price: price(pack.priceMinor) })}</span>
                {buy('pack', pack.key)}
              </div>
            ))}
          </div>
        </section>
      </div>
    </SiteShell>
  );
}
