import type { Metadata } from 'next';
import Link from 'next/link';
import { daysBetween } from '@/config/business-calendar';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import { db } from '@/server/db/client';
import { planUrl, WORK_KINDS } from '@/server/domains/plans/base';
import { readMyPlan } from '@/server/domains/plans/public';
import { AppShell } from '@/ui/components/app-shell';
import { sayDate, sayFull } from '@/ui/plans/say';
import { siteContext } from '@/ui/site/context';
import { ShareOnWhatsApp } from '@/ui/site/share-whatsapp';
import { answerAction } from '../../actions';
import { askTeam, money } from '../../words';
import '../../planes.css';

export const dynamic = 'force-dynamic';
/** Whoever has the address sees the plan: it is not indexed, nor handed on to the page they open next. */
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** The page of one business (docs/PLANS-BUSINESS.md): how its plan goes, what was delivered, its receipts, and saying yes or no. */
export default async function MyPlanPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ nuevo?: string }> }) {
  const [{ code }, { nuevo }, { c, t, locale, language, theme, member }] = await Promise.all([params, searchParams, siteContext()]);
  const mine = await readMyPlan(db(), code);
  const href = c.ui.footer.whatsappHref;
  if (!mine) return <AppShell t={t} language={language} theme={theme} member={member}><article className="pl is-mine"><header><h1>{t('plans.mine.gone')}</h1><p>{t('plans.mine.gone_body')}</p></header><p className="pl-do"><Link className="is-main" href="/planes">{t('plans.nav')}</Link></p></article></AppShell>;
  const { state, name, today } = mine;
  const days = P.founder.freeDays;
  const price = money(mine.priceMinor, locale);
  const day = state === 'free' && mine.publishedOn ? Math.min(days, daysBetween(mine.publishedOn, today) + 1) : 0;
  const due = state === 'paying' && mine.paidUntil !== null && today > mine.paidUntil;
  const alive = state === 'free' || state === 'paying';
  const full = (one: string | null) => (one ? sayFull(one, locale) : '');
  const [title, body] = {
    asked: [nuevo ? t('plans.mine.asked_new') : t('plans.mine.asked'), t('plans.mine.asked_body')],
    accepted: [t('plans.mine.accepted'), mine.plan === 'founder' ? t('plans.mine.accepted_free', { days }) : t('plans.mine.accepted_body')],
    free: [day === days ? t('plans.mine.last') : t('plans.mine.free', { n: day, days }), t('plans.mine.free_until', { date: full(mine.freeUntil) })],
    paying: due ? [t('plans.mine.due'), t('plans.mine.due_body', { price })] : [t('plans.mine.paying'), t('plans.mine.paying_until', { date: full(mine.paidUntil) })],
    ended: [t('plans.mine.ended'), t('plans.mine.ended_body')], discarded: ['', ''],
  }[state] as [string, string];
  const say = (answer: 'yes' | 'no', label: string, main = false) => <form action={answerAction}><input type="hidden" name="code" value={mine.code} /><input type="hidden" name="answer" value={answer} /><button type="submit" className={main ? 'is-main' : ''}>{label}</button></form>;
  const url = planUrl(mine.code);
  // Nobody is pressed for an answer on their first day: until the day to ask, it is one line further down.
  const asks = state === 'free' && !mine.answer;
  const now = asks && mine.askOn !== null && today >= mine.askOn;
  const question = asks ? <><h2>{t('plans.mine.go_on', { date: full(mine.freeUntil) })}</h2><p>{t('plans.mine.go_on_body', { price })}</p><div className="pl-do">{say('yes', t('plans.mine.yes'), true)}{say('no', t('plans.mine.no'))}</div></> : null;
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="pl is-mine">
        <header><p className="pl-who">{name}</p><h1>{title}</h1><p>{body}</p></header>
        {state === 'free' ? <div className="pl-crossed" aria-hidden="true">{Array.from({ length: days }, (_, i) => <i key={i} className={i + 1 < day ? 'is-gone' : i + 1 === day ? 'is-today' : ''}>{i + 1}</i>)}</div> : null}

        {now ? <section className="pl-ask">{question}</section> : null}
        {alive && mine.answer && !(state === 'paying' && mine.answer === 'yes') ? (
          <section className="pl-ask"><p className="pl-said">{mine.answer === 'yes' ? t('plans.mine.said_yes') : state === 'paying' ? t('plans.mine.said_no_paying') : t('plans.mine.said_no', { date: full(mine.freeUntil) })}</p>{say(mine.answer === 'yes' ? 'no' : 'yes', t('plans.mine.change_mind'))}</section>
        ) : null}

        <p className="pl-do">
          {mine.link && state !== 'ended' ? <a className="is-main" href={mine.link}>{t('plans.mine.see')}</a> : null}
          <a href={askTeam(href, t(state === 'ended' ? 'plans.mine.again_text' : 'plans.mine.write_text', { name }))} target="_blank" rel="noopener">{t(state === 'ended' ? 'plans.mine.again' : 'plans.mine.write')}</a>
        </p>

        {alive ? (
          <section><h2>{t('plans.mine.month')}</h2>
            <dl className="pl-got">{WORK_KINDS.map((kind) => {
              const [n, all] = [mine.done[kind], mine.gives[kind]];
              return <div key={kind} className={kind !== 'change' && n >= all ? 'is-done' : ''}><dt>{t(`plans.mine.${kind}`)}</dt><dd>{t(kind === 'change' ? 'plans.mine.upto' : 'plans.mine.of', { n, all })}</dd></div>;
            })}</dl>
          </section>
        ) : null}
        {state === 'accepted' || alive ? <p className="pl-small">{t('plans.mine.price')}: <b>{price}</b> {t('plans.prices.month')}. {mine.priceUntil ? t('plans.mine.price_until', { date: full(mine.priceUntil) }) : ''}</p> : null}

        {mine.receipts.length ? (
          <section><h2>{t('plans.mine.receipts')}</h2>
            <ul className="pl-receipts">{[...mine.receipts].reverse().map((one) => <li key={one.id}><b>{t('plans.mine.receipt', { n: one.number })}</b><strong>{money(one.amountMinor, locale)}</strong><span>{t('plans.mine.covers', { from: sayDate(one.from, locale), until: full(one.until) })}</span><small>{t(`plans.method.${one.method}`)}, {full(one.receivedOn)}</small></li>)}</ul>
          </section>
        ) : null}
        {asks && !now ? <details className="pl-leave"><summary>{t('plans.mine.decided')}</summary><div className="pl-ask">{question}</div></details> : null}
        {state === 'paying' && mine.answer !== 'no' ? <details className="pl-leave"><summary>{t('plans.mine.cancel')}</summary><p>{t('plans.mine.cancel_sure')}</p>{say('no', t('plans.mine.cancel_yes'))}</details> : null}

        <section className="pl-keep"><p>{t('plans.mine.keep')}</p><ShareOnWhatsApp label={t('plans.mine.share')} text={t('plans.mine.share_text', { name, url })} /></section>
      </article>
    </AppShell>
  );
}
