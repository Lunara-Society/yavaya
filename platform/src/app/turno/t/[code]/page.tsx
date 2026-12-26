import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/server/db/client';
import { whatsappLink } from '@/server/domains/mercadito/rules';
import { sayHour } from '@/server/domains/near/hour';
import { sayDay, slipUrl } from '@/server/domains/turns/base';
import { readSlip } from '@/server/domains/turns/customer';
import { AppShell } from '@/ui/components/app-shell';
import { formatLocalPrice, intlLocale } from '@/ui/mercadito/format';
import { shellContext } from '@/ui/shell-context';
import { ShareOnWhatsApp } from '@/ui/site/share-whatsapp';
import { Alive, KeepSlip } from '@/ui/turns/slips';
import { dropAction } from '../../actions';
import '../../turno.css';

export const dynamic = 'force-dynamic';
/** Whoever has the address has the turn: it is not indexed, nor handed on to the page they open next. */
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };
const EVERY = 60;
const MINUTE = 60_000;

/** The slip of paper (docs/TURNS.md): when, where, how many are before them, and giving it back. */
export default async function SlipPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ nueva?: string; movida?: string }> }) {
  const [{ code }, { nueva, movida }, { t, locale, language, theme, member }] = await Promise.all([params, searchParams, shellContext()]);
  const now = new Date();
  const slip = await readSlip(db(), code, now);
  if (!slip) return <AppShell t={t} language={language} theme={theme} member={member}><article className="tn is-slip"><header><h1>{t('turns.slip.gone')}</h1><p>{t('turns.slip.gone_body')}</p></header><p className="tn-do"><Link className="is-main" href="/turno">{t('turns.say.open')}</Link></p></article></AppShell>;
  const lang = intlLocale(locale);
  const { shop, timeZone } = slip;
  const [day, hour] = [sayDay(slip.startsAt, timeZone, locale), sayHour(slip.startsAt, timeZone, lang)];
  const past = slip.state === 'booked' && slip.endsAt < now;
  const shown = past ? 'past' : slip.state === 'missed' ? 'past' : slip.state;
  const alive = shown === 'booked';
  const [title, body] = shown === 'booked'
    ? [t(nueva ? 'turns.slip.ready' : movida ? 'turns.slip.moved' : 'turns.slip.title'), slip.late ? t('turns.slip.late', { n: slip.late, hour: sayHour(new Date(slip.startsAt.getTime() + slip.late * MINUTE), timeZone, lang) }) : '']
    : [t(`turns.slip.${shown}`, { shop: shop.name }), t(`turns.slip.${shown}_body`)];
  const stamp = shown === 'booked' ? null : t(`turns.slip.stamp_${shown === 'past' ? 'missed' : shown}`);
  const said = { shop: shop.name, service: slip.service, day, hour, who: slip.who };
  const isToday = sayDay(now, timeZone, locale) === day && slip.startsAt.getTime() - now.getTime() < 86_400_000;
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="tn is-slip">
        <header role="status"><h1>{title}</h1>{body ? <p>{body}</p> : null}</header>
        <div className={`tn-machine${nueva || movida ? ' is-new' : ''}`}>
          <div className="tn-slot" aria-hidden="true" />
          <div className="tn-paper">
            <p className="tn-shop">{shop.name}</p><p className="tn-line">{t(`turns.trade.${shop.trade}`)} · {shop.place}</p>
            <p className="tn-word">{t('turns.slip.word')}</p>
            <p className="tn-when"><b>{hour.replace(/\s?[ap]m$/, '')}<small>{hour.slice(-2)}</small></b><span>{day}</span></p>
            <p className="tn-line">{[slip.service, slip.priceMinor === null ? '' : formatLocalPrice(slip.priceMinor, slip.currency, locale)].filter(Boolean).join(' · ')}</p>
            <p className="tn-line">{t('turns.slip.for', { who: slip.who })}</p>
            {shop.corner ? <p className="tn-line is-where">{shop.corner}</p> : null}
            {stamp ? <p className="tn-stamp">{stamp}</p> : null}
          </div>
        </div>
        {alive ? (
          <>
            {isToday ? <p className="tn-say" role="status">{slip.before ? t(slip.before === 1 ? 'turns.slip.before_one' : 'turns.slip.before', { n: slip.before }) : t('turns.slip.next')}</p> : null}
            {shop.note ? <p className="tn-note">{shop.note}</p> : null}
            {slip.told ? null : <p className="tn-note">{t('turns.slip.untold')}</p>}
            <p className="tn-do">
              {shop.phone ? <a className="is-main" href={whatsappLink(shop.phone, t('turns.slip.tell_text', said))} target="_blank" rel="noopener">{t('turns.slip.tell')}</a> : null}
              <a href={`/turno/t/${slip.code}/calendario`}>{t('turns.slip.calendar')}</a>
              {slip.canChange && shop.open ? <Link href={`/turno/${shop.slug}?cambia=${slip.code}`} prefetch={false}>{t('turns.slip.change')}</Link> : null}
            </p>
            <ShareOnWhatsApp label={t('turns.slip.send')} text={t('turns.slip.send_text', { ...said, url: slipUrl(slip.code) })} />
            {slip.canChange ? (
              <details className="tn-drop"><summary>{t('turns.slip.drop')}</summary><form action={dropAction}><input type="hidden" name="code" value={slip.code} /><p>{t('turns.slip.drop_sure')}</p><button type="submit">{t('turns.slip.drop_yes')}</button></form></details>
            ) : null}
            <p className="tn-small">{t('turns.slip.keep')}</p>
            <Alive every={EVERY} />
          </>
        ) : <p className="tn-do">{shop.open ? <Link className="is-main" href={`/turno/${shop.slug}`}>{t('turns.slip.another')}</Link> : null}{shop.phone ? <a href={whatsappLink(shop.phone, t('turns.shop.hello'))} target="_blank" rel="noopener">{t('turns.shop.write')}</a> : null}</p>}
        <KeepSlip slip={{ code: slip.code, at: slip.startsAt.getTime(), shop: shop.name, service: slip.service }} alive={alive} fresh={Boolean(nueva || movida)} />
      </article>
    </AppShell>
  );
}
