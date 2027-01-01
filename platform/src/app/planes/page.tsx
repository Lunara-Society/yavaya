import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import type { MessageKey } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { db } from '@/server/db/client';
import { cardsReady } from '@/server/domains/plans/billing';
import { givesOf, offerOf, plansAvailable, todayOf, WORK_KINDS } from '@/server/domains/plans/base';
import { AppShell } from '@/ui/components/app-shell';
import { Almanac } from '@/ui/plans/almanac';
import { BusinessForm } from '@/ui/plans/form';
import { sayFull } from '@/ui/plans/say';
import { siteContext } from '@/ui/site/context';
import { askAction } from './actions';
import { ADS, agreeWords, askTeam, cardValues, formWords, leavesFrom, money, MOST } from './words';
import './planes.css';

const PICTURE = { url: '/share/planes.jpg', width: 1200, height: 630 };
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  const [title, description] = [t('plans.title'), t('plans.description')];
  // The picture carries the price of the promotion, and goes away with it.
  const { open } = await offerOf(db(), new Date());
  return { title, description, alternates: await publicAlternates('/planes'), openGraph: { title, description, url: '/planes', ...(open ? { images: [PICTURE] } : {}) }, ...(open ? { twitter: { card: 'summary_large_image', title, description, images: [PICTURE.url] } } : {}) };
}
export const dynamic = 'force-dynamic';
const QUESTIONS = ['sell', 'facebook', 'who', 'stop', 'nocard', 'scam'] as const;

/** "Planes para negocios" (docs/PLANS-BUSINESS.md): what Yavaya does for a business, what it costs, and how to start. */
export default async function PlansPage({ searchParams }: { searchParams: Promise<{ gracias?: string }> }) {
  const [{ c, t, locale, language, theme, member, userId }, { gracias }] = await Promise.all([siteContext(), searchParams]);
  const now = new Date();
  const offer = await offerOf(db(), now);
  const { founder } = P;
  const days = founder.freeDays;
  const price = money(offer.open ? founder.priceMinor : P.normal.priceMinor, locale);
  const gives = givesOf('normal');
  /** The founder's place is taken with a card; after the promotion a person receives each month, as before. */
  const [byCard, values] = [offer.open && founder.card, cardValues(locale)];
  const write = askTeam(c.ui.footer.whatsappHref, t('plans.ask_text'));
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="pl">
        {gracias ? <p className="pl-say" role="status">{t('plans.thanks')}</p> : null}
        <div className={`pl-first${offer.open ? '' : ' is-plain'}`}>
          <header>
            <h1>{t('plans.title')}</h1>
            <p>{t('plans.lead')}</p>
            {offer.open ? <p className="pl-offer"><b>{t('plans.promo.free', { days })}</b><span>{t('plans.promo.then', values)}</span></p> : <p className="pl-offer"><b>{price}</b><span>{t('plans.prices.month')}</span></p>}
            <p className="pl-do"><a className="is-main" href="#empezar">{t('plans.start')}</a><a href={write} target="_blank" rel="noopener">{t('plans.ask')}</a></p>
            {offer.open ? <p className="pl-small">{t(offer.left === 1 ? 'plans.promo.left_one' : 'plans.promo.left', { n: offer.left, places: offer.places, date: sayFull(offer.until, locale) })}</p> : null}
          </header>
          {offer.open ? (
            <>
              <h2 className="pl-days-title">{t('plans.almanac.title', { days })}<small>{t('plans.almanac.lead')}</small></h2>
              <Almanac leaves={leavesFrom(todayOf(now), t, locale)} words={{ name: t('plans.almanac.name', { days }), tear: t('plans.almanac.tear'), again: t('plans.almanac.again') }} />
            </>
          ) : null}
        </div>

        <section className="pl-gives"><h2>{t('plans.gives.title')}</h2>
          <div>
            <div><h3>{t('plans.gives.month')}</h3><ul className="pl-count">{WORK_KINDS.map((kind) => <li key={kind}><b>{gives[kind]}</b><span>{t(kind === 'video' && gives.video === 1 ? 'plans.gives.video_one' : `plans.gives.${kind}`)}</span></li>)}</ul></div>
            <div><h3>{t('plans.gives.once')}</h3><ul className="pl-list"><li>{t('plans.gives.page')}</li><li>{t('plans.gives.ads', { n: ADS })}</li><li>{t('plans.gives.sign')}</li></ul></div>
          </div>
        </section>

        <section className="pl-prices"><h2>{t('plans.prices.title')}</h2>
          <div>
            <div className="pl-card is-paper">
              <h3>{t(offer.open ? 'plans.founder.name' : 'plans.normal.name')}</h3>
              <p className="pl-price"><b>{price}</b> {t('plans.prices.month')}</p>
              {offer.open ? (
                <ul className="pl-list"><li>{t('plans.founder.first', { days })}</li><li>{t('plans.founder.auto')}</li><li>{t('plans.founder.day', { price: money(Math.round(founder.priceMinor / days / 100) * 100, locale) })}</li><li>{t('plans.founder.keeps', { n: founder.keepsMonths })}</li><li>{t('plans.founder.normal', { price: money(P.normal.priceMinor, locale) })}</li></ul>
              ) : <ul className="pl-list"><li>{t('plans.normal.first')}</li><li>{t('plans.normal.keeps', { n: founder.keepsMonths })}</li></ul>}
              <p className="pl-do"><a className="is-main" href="#empezar">{t('plans.start')}</a></p>
            </div>
            {P.plus.open ? (
              <div className="pl-card"><h3>{t('plans.plus.name')}</h3><p className="pl-price"><b>{money(P.plus.priceMinor, locale)}</b> {t('plans.prices.month')}</p><p>{t('plans.plus.gives', { image: P.gives.plus.image, video: P.gives.plus.video })}</p></div>
            ) : null}
            <div className="pl-card">
              <h3>{t('plans.free.name')}</h3>
              <p>{t('plans.free.lead')}</p>
              <ul className="pl-list"><li>{t('plans.free.ads', { n: ADS })}</li><li>{t('plans.free.book')}</li><li>{t('plans.free.turns')}</li><li>{t('plans.free.roxi')}</li></ul>
              <p className="pl-do"><Link href={userId ? '/mi-negocio' : '/register?next=/mi-negocio'}>{t(userId ? 'plans.free.mine' : 'plans.free.go')}</Link></p>
            </div>
          </div>
        </section>

        <div className="pl-close">
        <section className="pl-calm"><h2>{t('plans.calm.title')}</h2>
          <ul className="pl-list">
            {byCard ? (['card', 'charge', 'pay', 'leave'] as const).map((one) => <li key={one}>{t(`plans.calm.${one}`, values)}</li>) : (['card_normal', 'charge_normal', 'leave_normal'] as const).map((one) => <li key={one}>{t(`plans.calm.${one}`)}</li>)}
            <li>{t('plans.calm.sales')}</li>
          </ul>
          <p className="pl-do"><Link href="/planes/condiciones">{t('plans.calm.read')}</Link></p>
        </section>

        <section className="pl-start" id="empezar"><h2>{t('plans.form.title')}</h2><p>{t(byCard ? 'plans.form.lead' : 'plans.form.lead_normal')}</p>
          {plansAvailable() ? <BusinessForm words={formWords(t, t('plans.form.private'))} most={MOST} send={askAction} {...(byCard && cardsReady() ? { agree: agreeWords(t, locale) } : {})} /> : <p>{t('plans.error.unavailable')}</p>}
          <p className="pl-small">{t('plans.form.country')} <a href={write} target="_blank" rel="noopener">{t('plans.ask')}</a></p>
        </section>
        </div>

        <section className="pl-faq"><h2>{t('plans.faq.title')}</h2>
          {QUESTIONS.filter((one) => byCard || one !== 'nocard').map((one) => <details key={one}><summary>{t(`plans.faq.${one}_q` as MessageKey)}</summary><p>{t((one === 'scam' && !byCard ? 'plans.faq.scam_normal' : `plans.faq.${one}_a`) as MessageKey, { ...values, image: gives.image })}</p></details>)}
        </section>
      </article>
    </AppShell>
  );
}
