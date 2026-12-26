import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import { TURN_RULES } from '@/config/business-rules';
import type { MessageKey } from '@/i18n';
import { signInPath } from '@/server/auth/sign-in-path';
import { db } from '@/server/db/client';
import { whatsappLink } from '@/server/domains/mercadito/rules';
import { getWhatsapp } from '@/server/domains/mercadito/service';
import { sayHour } from '@/server/domains/near/hour';
import { memberPlace } from '@/server/domains/roxi/world';
import { placeByCode } from '@/server/domains/today/place';
import { townOf } from '@/server/domains/today/service';
import { agendaUrl, dayAt, instantOf, nextDay, sayDay, TURN_TRADES, turnsAvailable, weekday } from '@/server/domains/turns/base';
import { agendaOf, countDays, DATE, dayOf, type TurnView } from '@/server/domains/turns/shop';
import { alertWords } from '@/ui/alerts/words';
import { PhoneAlerts } from '@/ui/alerts/phone-alerts';
import { AppShell } from '@/ui/components/app-shell';
import { placePickerLabels } from '@/ui/components/place-labels';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import { shellContext } from '@/ui/shell-context';
import { ShareOnWhatsApp } from '@/ui/site/share-whatsapp';
import { Dial } from '@/ui/turns/dial';
import { sayLength } from '@/ui/turns/say';
import { Setup, type SetupValues, type SetupWords } from '@/ui/turns/setup';
import { Alive, CopyLink } from '@/ui/turns/slips';
import { clockOf, gaps, type Span, type Week } from '@/ui/turns/times';
import { acceptAction, cancelAction, closeAction, lateAction, markAction, membersAction, pauseAction, refuseAction, saveAction, tellAction, writeAction } from '../actions';
import { lengths, signOf } from '../words';
import '../turno.css';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await shellContext();
  return { title: t('turns.day.title'), robots: { index: false } };
}
const SET = ['tell', 'tell_hint', 'tell_go', 'told', 'told_none', 'name', 'name_hint', 'trade', 'place', 'corner', 'corner_hint', 'corner_note', 'note', 'note_hint', 'phone', 'phone_note', 'days', 'from', 'to', 'break', 'services', 'service', 'service_hint', 'minutes', 'price', 'more', 'less', 'save', 'private'] as const;
const DONE = ['saved', 'opened', 'added', 'closed', 'closed_with', 'cancelled', 'cancelled_write', 'refused', 'paused', 'reopened', 'late', 'on_time', 'known', 'anyone', 'accepted'] as const;
/** A message key of ours. Matches "turns.error.busy"; rejects "<b>". Tester: https://regex101.com/?flavor=javascript&regex=%5Eturns%5C.error%5C.%5Ba-z_%5D%2B%24 */
const KEY = /^turns\.error\.[a-z_]+$/;
/** How long something can take, on the sheet. */
const LASTS = [10, 15, 20, 30, 40, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480];
const EMPTY: Week = [[], [[480, 1020]], [[480, 1020]], [[480, 1020]], [[480, 1020]], [[480, 1020]], [[480, 720]]];
const [MINUTE, FRESH] = [60_000, 90];
/** An address as it is said, without what goes before. */
const shortUrl = (url: string): string => url.slice(url.indexOf('//') + 2);

/** The shop's own day (docs/TURNS.md): who comes, who is next, and what to do when things change. Without an agenda, how to make one. */
export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ d?: string; hecho?: string; error?: string; n?: string; hacer?: string }> }) {
  const [{ t, locale, language, theme, member, userId }, { d, hecho, error, n, hacer }] = await Promise.all([shellContext(), searchParams]);
  if (!userId) redirect(await signInPath());
  const now = new Date();
  const mine = turnsAvailable() ? await agendaOf(db(), userId, now) : null;
  const lang = intlLocale(locale);
  const wrong = error && KEY.test(error) ? <p className="tn-say is-wrong" role="alert">{t(error as MessageKey, { n: TURN_RULES.services })}</p> : null;

  if (!mine || hacer !== undefined) {
    const [phone, home] = await Promise.all([getWhatsapp(db(), userId), memberPlace(db(), userId)]);
    const town = home ? await placeByCode(db(), home.code) : null;
    const place = town ? await townOf(db(), town.id) : null;
    const currency = mine?.agenda.currencyCode ?? place?.currency ?? '';
    const values: SetupValues = mine
      ? { name: mine.agenda.name, trade: mine.agenda.trade, locationId: mine.agenda.locationId, corner: mine.agenda.corner ?? '', note: mine.agenda.note ?? '', week: mine.agenda.week, services: mine.services.map((one) => ({ name: one.name, minutes: one.minutes, price: one.priceMinor === null ? '' : String(one.priceMinor / 100) })) }
      : { name: '', trade: 'barber', locationId: place?.id ?? null, corner: '', note: '', week: EMPTY, services: [] };
    const words: SetupWords = {
      ...(Object.fromEntries(SET.map((key) => [key, t(`turns.set.${key}`)])) as Record<(typeof SET)[number], string>), optional: t('turns.pick.optional'), sending: t('turns.pick.sending'),
      day: [0, 1, 2, 3, 4, 5, 6].map((day) => t(`turns.set.day${day as 0}`)), trades: TURN_TRADES.map((trade) => [trade, t(`turns.trade.${trade}`)] as const), dictate: { start: t('dictate.start'), stop: t('dictate.stop'), hint: t('dictate.hint'), failed: t('dictate.failed') },
    };
    return (
      <AppShell t={t} language={language} theme={theme} member={member}>
        <article className="tn is-setup"><header><h1>{t(mine ? 'turns.set.title_edit' : 'turns.set.title')}</h1><p>{t('turns.offer_lead')}</p></header>{wrong}
          {turnsAvailable() ? <Setup words={words} lang={locale} values={values} currency={currency ? signOf(currency, locale) : ''} needsPhone={!phone} placeLabels={placePickerLabels(t)} lengths={LASTS.map((minutes) => [minutes, sayLength(minutes, lengths(t))] as const)} most={TURN_RULES.services} save={saveAction} tell={tellAction} /> : <p className="tn-say is-wrong">{t('turns.error.unavailable')}</p>}
        </article>
      </AppShell>
    );
  }

  const { agenda, timeZone, services, url, late, refused } = mine;
  const today = dayAt(now, timeZone);
  const day = d && DATE.test(d) ? d : today;
  const [turns, days] = await Promise.all([dayOf(db(), mine, day), countDays(db(), mine, now)]);
  const hour = (at: Date) => sayHour(at, timeZone, lang);
  const midnight = instantOf(day, 0, timeZone).getTime();
  const minuteOf = (at: Date) => Math.round((at.getTime() - midnight) / MINUTE);
  const open = (agenda.week[weekday(day)] ?? []) as Span[];
  const taken = turns.filter(({ state }) => state !== 'missed').map((one): Span => [minuteOf(one.startsAt), minuteOf(one.endsAt)]);
  const people = turns.filter(({ kind }) => kind === 'turn');
  const left = people.filter(({ state, endsAt }) => state === 'booked' && endsAt > now);
  const isToday = day === today;
  const inside = isToday ? left.find(({ startsAt }) => startsAt <= now) : undefined;
  const next = left.find(({ startsAt }) => startsAt > now);
  const headline = !people.length ? t('turns.day.free') : isToday ? inside ? t('turns.day.now', { who: inside.who, service: inside.service ?? '' }) : next ? t('turns.day.next', { who: next.who, hour: hour(next.startsAt) }) : t('turns.day.done') : t(people.length === 1 ? 'turns.day.count_one' : 'turns.day.count', { n: people.length });
  const said = (one: TurnView) => ({ who: one.who, shop: agenda.name, service: one.service ?? '', day: sayDay(one.startsAt, timeZone, locale), hour: hour(one.startsAt), url: one.link });
  const qr = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1b1206', light: '#fffaf0' } });
  const hidden = (id: string) => <><input type="hidden" name="id" value={id} /><input type="hidden" name="d" value={day} /></>;
  const waiting = late ? left.filter((one) => one.startsAt > now && one.phone && !one.member) : [];

  const card = (one: TurnView) => one.kind === 'block' ? (
    <li key={one.id} id={one.id} className="tn-block"><b>{t('turns.day.shut')}</b><span>{hour(one.startsAt)} – {hour(one.endsAt)}</span><form action={cancelAction}>{hidden(one.id)}<input type="hidden" name="block" value="1" /><button type="submit" className="is-quiet">{t('turns.day.open_again')}</button></form></li>
  ) : (
    <li key={one.id} id={one.id} className={`tn-ticket is-${one.state}${one === inside ? ' is-now' : ''}`}>
      <p className="tn-time"><b>{hour(one.startsAt)}</b><span>{sayLength(Math.round((one.endsAt.getTime() - one.startsAt.getTime()) / MINUTE), lengths(t))}</span></p>
      <div><h3>{one.who}</h3><p>{[one.service, one.priceMinor === null ? '' : formatLocalPrice(one.priceMinor, agenda.currencyCode, locale)].filter(Boolean).join(' · ')}</p>{one.ask ? <p className="tn-ask">«{one.ask}»</p> : null}{one.by === 'shop' ? <p className="tn-small">{t('turns.day.by_hand')}</p> : null}</div>
      {one.state === 'booked' ? (
        <div className="tn-do">
          {one.startsAt <= now ? <><form action={markAction}>{hidden(one.id)}<button type="submit" name="state" value="came" className="is-main">{t('turns.day.came')}</button></form><form action={markAction}>{hidden(one.id)}<button type="submit" name="state" value="missed">{t('turns.day.missed')}</button></form></> : null}
          {one.phone ? <a href={whatsappLink(one.phone, t('turns.day.hello', said(one)))} target="_blank" rel="noopener">{t('turns.day.write')}</a> : null}
          <details><summary>{t('turns.day.more')}</summary><div>
            {one.phone ? <a href={`tel:+${one.phone}`}>{t('turns.day.call')}</a> : null}
            {one.phone ? <a href={whatsappLink(one.phone, t('turns.day.slip_text', said(one)))} target="_blank" rel="noopener">{t('turns.day.send_slip')}</a> : null}
            {one.startsAt > now ? <details><summary>{t('turns.day.cancel')}</summary><form action={cancelAction}>{hidden(one.id)}<button type="submit">{t('turns.day.cancel_yes')}</button></form>{one.phone && !one.member ? <a href={whatsappLink(one.phone, t('turns.day.sorry', { ...said(one), url: agendaUrl(agenda.slug) }))} target="_blank" rel="noopener">{t('turns.day.write')}</a> : null}</details> : null}
            {one.by === 'customer' ? <form action={refuseAction}>{hidden(one.id)}<button type="submit" className="is-quiet">{t('turns.day.refuse')}</button></form> : null}
          </div></details>
        </div>
      ) : <form action={markAction} className="tn-do">{hidden(one.id)}<span>{t(one.state === 'came' ? 'turns.day.said_came' : 'turns.day.said_missed')}</span><button type="submit" name="state" value="booked" className="is-quiet">{t('turns.day.undo')}</button></form>}
    </li>
  );

  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="tn is-day">
        <header><p className="tn-trade">{agenda.name}</p><h1>{isToday ? t('turns.day.today') : new Date(`${day}T12:00:00Z`).toLocaleDateString(lang, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })}</h1><p role="status">{headline}</p></header>
        {wrong}{DONE.some((one) => one === hecho) ? <p className="tn-say" role="status">{t(`turns.done.${hecho as (typeof DONE)[number]}`, { n: t(Number(n) === 1 ? 'turns.day.count_one' : 'turns.day.count', { n: Number(n) || 0 }) })}</p> : null}
        {agenda.state === 'paused' ? <form action={pauseAction} className="tn-say"><input type="hidden" name="open" value="yes" />{t('turns.day.paused')} <button type="submit" className="is-quiet">{t('turns.day.open')}</button></form> : null}
        <nav className="tn-strip" aria-label={t('turns.pick.day')}>{days.map((one, i) => <Link key={one.day} href={i ? `/turno/agenda?d=${one.day}` : '/turno/agenda'} aria-current={one.day === day ? 'date' : undefined} prefetch={false}><b>{i === 0 ? t('turns.day.today') : new Date(`${one.day}T12:00:00Z`).toLocaleDateString(lang, { timeZone: 'UTC', weekday: 'short', day: 'numeric' }).replace('.', '')}</b><small>{one.turns || '·'}</small></Link>)}</nav>
        <div className="tn-board">
          <Dial name={agenda.name} label={headline} open={open} free={gaps(open, taken)} booked={taken} at={isToday ? minuteOf(now) : left[0] ? minuteOf(left[0].startsAt) : null} />
          {turns.length ? <ol className="tn-rail">{turns.map(card)}</ol> : null}
        </div>
        {isToday && left.some(({ startsAt }) => startsAt > now) ? (
          <section className="tn-late"><h2>{t('turns.day.late')}</h2><p>{late ? t('turns.day.late_now', { n: late }) : t('turns.day.late_lead')}</p>
            <form action={lateAction} className="tn-do">{TURN_RULES.late.map((minutes) => <button key={minutes} type="submit" name="minutes" value={minutes} aria-pressed={late === minutes}>{t('turns.day.late_n', { n: minutes })}</button>)}{late ? <button type="submit" name="minutes" value="0" className="is-main">{t('turns.day.on_time')}</button> : null}</form>
            {waiting.length ? <><p>{t('turns.day.late_write')}</p><p className="tn-do">{waiting.map((one) => <a key={one.id} href={whatsappLink(one.phone, t('turns.day.late_text', { who: one.who, n: late, hour: hour(new Date(one.startsAt.getTime() + late * MINUTE)) }))} target="_blank" rel="noopener">{one.who}</a>)}</p></> : null}
          </section>
        ) : null}
        <section className="tn-link"><h2>{t('turns.day.link')}</h2><p>{t('turns.day.link_lead')}</p>
          <div className="tn-code" dangerouslySetInnerHTML={{ __html: qr }} /><p className="tn-url">{shortUrl(url)}</p>
          <div className="tn-do"><ShareOnWhatsApp className="is-main" label={t('turns.day.share')} text={t('turns.day.share_text', { name: agenda.name, url })} /><CopyLink url={url} words={{ copy: t('turns.day.copy'), copied: t('turns.day.copied') }} /><Link href="/turno/agenda/cartel">{t('turns.day.paper')}</Link><Link href={`/turno/${agenda.slug}`}>{t('turns.day.look')}</Link></div>
        </section>
        <section className="tn-tools">
          <details><summary>{t('turns.day.add')}</summary><p>{t('turns.day.add_lead')}</p>
            <form action={writeAction}><input type="hidden" name="d" value={day} />
              <label><span>{t('turns.day.add_who')}</span><input name="who" required maxLength={40} autoComplete="off" /></label>
              <label><span>{t('turns.day.add_phone')} <em>{t('turns.pick.optional')}</em></span><input name="phone" type="tel" maxLength={24} autoComplete="off" /></label>
              <label><span>{t('turns.set.service')}</span><select name="service">{services.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}</select></label>
              <div className="tn-two"><label><span>{t('turns.day.add_day')}</span><input name="day" type="date" required defaultValue={day} min={today} max={nextDay(today, 365)} /></label><label><span>{t('turns.day.add_hour')}</span><input name="hour" type="time" required defaultValue={clockOf(isToday ? Math.min(1435, Math.ceil(minuteOf(now) / 15) * 15) : open[0]?.[0] ?? 480)} /></label></div>
              <button type="submit" className="is-main">{t('turns.day.add_go')}</button>
            </form>
          </details>
          <details><summary>{t('turns.day.close')}</summary><p>{t('turns.day.close_lead')}</p>
            <form action={closeAction}><input type="hidden" name="d" value={day} />
              <label><span>{t('turns.day.add_day')}</span><input name="day" type="date" required defaultValue={day} min={today} max={nextDay(today, 365)} /></label>
              <div className="tn-two"><label><span>{t('turns.set.from')}</span><input name="from" type="time" defaultValue="14:00" /></label><label><span>{t('turns.set.to')}</span><input name="to" type="time" defaultValue="16:00" /></label></div>
              <button type="submit" className="is-main">{t('turns.day.close_go')}</button><button type="submit" name="all" value="1">{t('turns.day.close_all')}</button>
            </form>
          </details>
          <Link href="/turno/agenda?hacer">{t('turns.day.edit')}</Link>
          <details><summary>{t(agenda.membersOnly ? 'turns.day.anyone' : 'turns.day.known')}</summary><p>{t(agenda.membersOnly ? 'turns.day.anyone_lead' : 'turns.day.known_lead')}</p><form action={membersAction}><input type="hidden" name="on" value={agenda.membersOnly ? 'no' : 'yes'} /><button type="submit">{t(agenda.membersOnly ? 'turns.day.anyone' : 'turns.day.known')}</button></form></details>
          {refused ? <details><summary>{t('turns.day.accept')}</summary><p>{t(refused === 1 ? 'turns.day.accept_one' : 'turns.day.accept_lead', { n: refused })}</p><form action={acceptAction}><button type="submit">{t('turns.day.accept')}</button></form></details> : null}
          {agenda.state === 'open' ? <details><summary>{t('turns.day.pause')}</summary><p>{t('turns.day.pause_lead')}</p><form action={pauseAction}><input type="hidden" name="open" value="no" /><button type="submit">{t('turns.day.pause')}</button></form></details> : null}
        </section>
        <section><h2>{t('turns.day.rings')}</h2><PhoneAlerts words={alertWords(t)} brief /></section>
        <p className="tn-small">{t('turns.set.private')}</p>
        {isToday ? <Alive every={FRESH} /> : null}
      </article>
    </AppShell>
  );
}
