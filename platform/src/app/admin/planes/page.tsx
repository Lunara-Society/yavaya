import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import type { MessageKey } from '@/i18n';
import { plansEs } from '@/i18n/dictionaries/plans';
import { currentSession } from '@/server/auth/context';
import { signInPath } from '@/server/auth/sign-in-path';
import { db } from '@/server/db/client';
import { hasPermission } from '@/server/domains/access/authorize';
import { whatsappLink } from '@/server/domains/mercadito/rules';
import { todayOf, WORK_KINDS } from '@/server/domains/plans/base';
import { clientsOf, type ClientRow, type Todo } from '@/server/domains/plans/team';
import { siteUrl } from '@/server/seo';
import { AppShell } from '@/ui/components/app-shell';
import { BusinessForm } from '@/ui/plans/form';
import { sayDate, sayFull } from '@/ui/plans/say';
import { siteContext } from '@/ui/site/context';
import { cardValues, formWords, money, MOST } from '../../planes/words';
import { acceptAction, addAction, answeredAction, askedAction, endAction, noteAction, paidAction, publishAction, voidAction, workAction } from './actions';
import '../../planes/planes.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

/** The businesses that the team looks after (docs/PLANS-BUSINESS.md): what each one needs today comes first, with its message ready. */
export default async function TeamPlansPage({ searchParams }: { searchParams: Promise<{ hecho?: string; error?: string; n?: string; de?: string }> }) {
  const [{ t, locale, language, theme, member, userId }, { hecho, error, n, de }] = await Promise.all([siteContext(), searchParams]);
  if (!userId) redirect(await signInPath());
  const session = await currentSession();
  const actor = session ? { userId: session.user.userId, status: session.user.status } : null;
  if (!(await hasPermission(db(), userId, 'business.plans'))) notFound();
  const now = new Date();
  const { rows, offer } = await clientsOf(db(), actor, now);
  const today = todayOf(now);
  const days = P.founder.freeDays;
  const full = (day: string | null) => (day ? sayFull(day, locale) : '');
  const groups = [['today', rows.filter((one) => one.state !== 'ended' && one.todo !== 'none')], ['rest', rows.filter((one) => one.state !== 'ended' && one.todo === 'none')], ['ended', rows.filter((one) => one.state === 'ended')]] as const;

  const message = (one: ClientRow, about: Todo): string => {
    const values = { person: one.person, name: one.name, url: one.url, days, link: one.link ? `${siteUrl()}${one.link}` : '', date: full(one.freeUntil), price: money(one.priceMinor ?? P[one.plan].priceMinor, locale), next: full(one.chargeOn), zero: cardValues(locale).zero };
    if (one.publishedOn === today) return t(one.byCard ? 'plans.msg.publish_card' : one.freeUntil ? 'plans.msg.publish' : 'plans.msg.publish_normal', values);
    if (one.state === 'ended') return t('plans.msg.bye', values);
    return t(about === 'publish' || about === 'work' || about === 'none' ? 'plans.msg.hello' : `plans.msg.${about}`, values);
  };
  const stateOf = (one: ClientRow) => one.state === 'free' ? t('plans.state.free', { n: Math.min(days, one.freeDay ?? 1), days }) : one.state === 'paying' ? (one.receipts.length ? t('plans.state.paying', { date: full(one.paidUntil) }) : t('plans.state.unpaid')) : one.state === 'ended' ? t('plans.state.ended', { date: full(one.endedOn) }) : t(`plans.state.${one.state as 'asked' | 'accepted'}`);
  const id = (one: ClientRow) => <input type="hidden" name="id" value={one.id} />;

  const told = hecho && `plans.team.done.${hecho}` in plansEs ? <p className="pl-say" role="status">{t(`plans.team.done.${hecho}` as MessageKey, { n: Number(n) || 0 })}</p> : error && error in plansEs ? <p className="pl-say is-wrong" role="alert">{t(error as MessageKey)}</p> : null;

  const card = (one: ClientRow) => {
    const alive = one.state === 'free' || one.state === 'paying';
    const price = money(one.priceMinor ?? P[one.plan].priceMinor, locale);
    const lastReceipt = one.receipts.at(-1);
    return (
      <li key={one.id} id={`c-${one.id}`} className={`pl-client is-${one.todo}`}>
        {one.id === de ? told : null}
        <header><h3>{one.name}</h3><p>{one.what}. {one.town}.</p><p className="pl-state"><b>{stateOf(one)}</b>{one.answer && !(one.byCard && one.answer === 'yes') ? <span>{t(one.answer === 'yes' ? 'plans.team.said_yes' : 'plans.team.said_no')}</span> : null}{one.priceMinor === null ? null : <span>{price} {t('plans.prices.month')}</span>}{one.byCard && one.chargeOn && one.todo !== 'trouble' && one.answer !== 'no' && (one.state === 'free' || one.state === 'paying') ? <span>{t('plans.team.by_card', { date: full(one.chargeOn) })}</span> : null}</p></header>
        {one.todo === 'none' || one.state === 'ended' ? null : <p className="pl-todo">{t(`plans.todo.${one.todo}`)}</p>}
        {one.phone ? <p className="pl-do"><a className="is-main" href={whatsappLink(one.phone, message(one, one.todo))} target="_blank" rel="noopener">{t('plans.team.write')}: {one.person}</a>{one.link ? <a href={one.link}>{t('plans.team.their_page')}</a> : null}<a href={one.url} target="_blank" rel="noopener">{t('plans.team.their_plan')}</a></p> : <p className="pl-small">{t('plans.team.erased')}</p>}

        {one.todo === 'card' ? <p className="pl-small">{t('plans.team.card_note')}</p> : null}
        {one.state === 'asked' && one.todo !== 'card' ? (
          <details open><summary>{t('plans.team.accept')}</summary><form action={acceptAction}>{id(one)}
            <label><span>{t('plans.team.accept_plan')}</span><select name="plan" defaultValue={offer.open ? 'founder' : 'normal'}>{offer.open ? <option value="founder">{t('plans.founder.name')}: {money(P.founder.priceMinor, locale)}</option> : null}<option value="normal">{t('plans.normal.name')}: {money(P.normal.priceMinor, locale)}</option>{P.plus.open ? <option value="plus">{t('plans.plus.name')}: {money(P.plus.priceMinor, locale)}</option> : null}</select></label>
            <label className="is-tick"><input type="checkbox" name="show" value="yes" /><span>{t('plans.team.accept_show')}</span></label>
            <button type="submit">{t('plans.team.accept_go')}</button>
          </form></details>
        ) : null}
        {one.state === 'accepted' ? (
          <details open><summary>{t('plans.team.publish')}</summary><form action={publishAction}>{id(one)}
            <label><span>{t('plans.team.publish_link')}</span><input name="link" required maxLength={400} placeholder="https://yavaya.lat/…" autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="url" /></label>
            <button type="submit">{t('plans.team.publish_go')}</button>
          </form></details>
        ) : null}
        {one.todo === 'ask' || (!one.byCard && one.state === 'free' && !one.answer) ? (
          <div className="pl-do">
            {one.todo === 'ask' ? <form action={askedAction}>{id(one)}<button type="submit">{t('plans.team.asked')}</button></form> : null}
            {one.askedOn || one.todo === 'ask' ? <><form action={answeredAction}>{id(one)}<input type="hidden" name="answer" value="yes" /><button type="submit">{t('plans.team.answer_yes')}</button></form><form action={answeredAction}>{id(one)}<input type="hidden" name="answer" value="no" /><button type="submit">{t('plans.team.answer_no')}</button></form></> : null}
          </div>
        ) : null}
        {alive ? (
          <div className="pl-work" role="group" aria-label={t('plans.team.done')}>{WORK_KINDS.map((kind) => (
            <div key={kind} className={one.done[kind] >= one.gives[kind] ? 'is-done' : ''}><span>{t(`plans.team.add.${kind}`)}</span><b>{t('plans.mine.of', { n: one.done[kind], all: one.gives[kind] })}</b>
              <form action={workAction}>{id(one)}<input type="hidden" name="kind" value={kind} /><button type="submit" aria-label={t('plans.team.plus_one', { what: t(`plans.team.add.${kind}`) })}>+1</button>{one.done[kind] ? <button type="submit" name="undo" value="1" className="is-quiet" aria-label={`${t('plans.team.undo')}: ${t(`plans.team.add.${kind}`)}`}>−1</button> : null}</form>
            </div>
          ))}</div>
        ) : null}

        {one.state === 'ended' && !one.phone ? null : (
          <details><summary>{t('plans.team.more')}</summary>
            <p className="pl-small">{t('plans.team.since', { date: sayFull(todayOf(one.createdAt), locale) })}. {one.state === 'asked' ? '' : `${t(one.mayShow ? 'plans.team.show_yes' : 'plans.team.show_no')}.`}</p>
            {one.byCard ? <p className="pl-small">{t('plans.team.card_back')}</p> : null}
            {alive && !one.byCard ? <form action={paidAction} className="is-row">{id(one)}<select name="method" aria-label={t('plans.team.paid', { price })}><option value="cash">{t('plans.method.cash')}</option><option value="transfer">{t('plans.method.transfer')}</option></select><button type="submit">{t('plans.team.paid', { price })}</button><small>{t('plans.team.paid_note')}</small></form> : null}
            {one.receipts.length ? <ul className="pl-list">{one.receipts.map((paid) => <li key={paid.id}>{t('plans.mine.receipt', { n: paid.number })}: {money(paid.amountMinor, locale)}, {t(`plans.method.${paid.method}`).toLocaleLowerCase(locale)}. {t('plans.mine.covers', { from: sayDate(paid.from, locale), until: full(paid.until) })}</li>)}</ul> : null}
            {lastReceipt && one.phone ? <p><a href={whatsappLink(one.phone, t('plans.msg.receipt', { n: lastReceipt.number, name: one.name, person: one.person, price: money(lastReceipt.amountMinor, locale), from: sayDate(lastReceipt.from, locale), until: full(lastReceipt.until), url: one.url }))} target="_blank" rel="noopener">{t('plans.team.receipt_send')} {lastReceipt.number}</a></p> : null}
            {one.state === 'paying' && lastReceipt && lastReceipt.method !== 'card' ? <details><summary>{t('plans.team.void')}</summary><form action={voidAction}>{id(one)}<p>{t('plans.team.void_sure')}</p><button type="submit">{t('plans.team.sure')}</button></form></details> : null}
            <form action={noteAction}>{id(one)}<label><span>{t('plans.team.note')}</span><textarea name="note" rows={3} maxLength={P.noteMaxLength} defaultValue={one.note} /></label><button type="submit">{t('plans.team.note_save')}</button></form>
            {one.state === 'ended' ? null : <details><summary>{t(one.state === 'asked' ? 'plans.team.discard' : 'plans.team.end')}</summary><form action={endAction}>{id(one)}<button type="submit">{t('plans.team.sure')}</button></form></details>}
          </details>
        )}
      </li>
    );
  };

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="pl is-team">
        <header><h1>{t('plans.team.title')}</h1><p>{t('plans.team.lead')}</p><p className="pl-small">{offer.open ? t('plans.team.places', { n: offer.left, places: offer.places, date: sayFull(offer.until, locale) }) : t('plans.team.places_over', { price: money(P.normal.priceMinor, locale) })}</p><p className="pl-do"><Link href="/planes">{t('plans.team.tools')}</Link><Link href="/planes/condiciones">{t('plans.team.terms')}</Link></p></header>
        {rows.some((one) => one.id === de) ? null : told}
        {rows.length ? groups.map(([key, these]) => these.length || key === 'today' ? <section key={key}><h2>{t(`plans.team.${key}`)}</h2>{these.length ? <ul className="pl-clients">{these.map(card)}</ul> : <p>{t('plans.team.nothing')}</p>}</section> : null) : <p>{t('plans.team.none')}</p>}
        <section className="pl-start"><h2>{t('plans.team.add_title')}</h2><BusinessForm words={{ ...formWords(t, t('plans.team.add_ok')), name: t('plans.team.add_name'), what: t('plans.team.add_what'), person: t('plans.team.add_person'), phone: t('plans.team.add_phone'), send: t('plans.team.add_go') }} most={MOST} send={addAction} /></section>
      </article>
    </AppShell>
  );
}
