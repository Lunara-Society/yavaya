import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TURN_RULES } from '@/config/business-rules';
import { getTranslator } from '@/i18n/server';
import { db } from '@/server/db/client';
import { whatsappLink } from '@/server/domains/mercadito/rules';
import { getWhatsapp } from '@/server/domains/mercadito/service';
import { sayHour } from '@/server/domains/near/hour';
import { sayDay } from '@/server/domains/turns/base';
import { readShop, readSlip } from '@/server/domains/turns/customer';
import { AppShell } from '@/ui/components/app-shell';
import { intlLocale } from '@/ui/mercadito/format';
import { shellContext } from '@/ui/shell-context';
import { Picker } from '@/ui/turns/picker';
import { bookAction, moveAction, reportAction } from '../actions';
import { pickDays, pickServices, pickWords } from '../words';
import '../turno.css';

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<{ cambia?: string; hecho?: string }> };
export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const [{ slug }, { cambia }, { t }] = await Promise.all([params, searchParams, getTranslator()]);
  // With somebody's slip in the address, it is theirs: never indexed, and never handed on to the page they open next.
  if (cambia) return { robots: { index: false, follow: false }, referrer: 'no-referrer' };
  const shop = await readShop(db(), decodeURIComponent(slug), { viewerId: null });
  if (!shop) return { robots: { index: false } };
  const [title, description] = [t('turns.shop.share_title', { name: shop.name }), [t(`turns.trade.${shop.trade}`), shop.place, t('turns.shop.share_text')].join(' · ')];
  const picture = { url: '/share/turno.jpg', width: 1200, height: 630 };
  return { title, description, alternates: await publicAlternates(`/turno/${shop.slug}`), openGraph: { title, description, url: `/turno/${shop.slug}`, images: [picture] }, twitter: { card: 'summary_large_image', title, description, images: [picture.url] } };
}
export const dynamic = 'force-dynamic';
const REASONS = ['scam', 'danger', 'harassment', 'spam', 'other'] as const;

/** Somebody's agenda, as whoever has the link sees it (docs/TURNS.md). */
export default async function ShopPage({ params, searchParams }: Params) {
  const [{ slug }, { cambia, hecho }, { t, locale, language, theme, member, userId }] = await Promise.all([params, searchParams, shellContext()]);
  const now = new Date();
  const slip = cambia ? await readSlip(db(), cambia, now) : null;
  const moving = slip?.canChange ? slip : null;
  const shop = await readShop(db(), decodeURIComponent(slug), { viewerId: userId ?? null, now, ...(moving ? { code: moving.code } : {}) });
  if (!shop) notFound();
  const lang = intlLocale(locale);
  const phone = userId && !moving ? await getWhatsapp(db(), userId) : null;
  const ask = shop.phone ? whatsappLink(shop.phone, t('turns.shop.hello')) : null;
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="tn is-shop">
        <header><p className="tn-trade">{t(`turns.trade.${shop.trade}`)}</p><h1>{shop.name}</h1><p>{[shop.place, shop.corner].filter(Boolean).join(' · ')}</p>{shop.note ? <p className="tn-note">{shop.note}</p> : null}</header>
        {shop.own ? <p className="tn-say">{t('turns.shop.own')} <Link href="/turno/agenda">{t('turns.shop.own_open')}</Link></p> : null}
        {hecho === 'reportada' ? <p className="tn-say" role="status">{t('turns.shop.reported')}</p> : null}
        {shop.late ? <p className="tn-say">{t('turns.shop.late', { n: shop.late })}</p> : null}
        {moving ? <p className="tn-say">{t('turns.shop.moving', { day: sayDay(moving.startsAt, shop.timeZone, locale), hour: sayHour(moving.startsAt, shop.timeZone, lang) })} <Link href={`/turno/t/${moving.code}`}>{t('turns.shop.keep')}</Link></p> : null}
        {shop.open && !shop.own && shop.membersOnly && !userId && !moving ? (
          <><p className="tn-say">{t('turns.shop.members')}</p><p className="tn-do"><Link className="is-main" href={`/register?next=/turno/${shop.slug}`}>{t('auth.bar.register')}</Link><Link href={`/login?next=/turno/${shop.slug}`}>{t('nav.sign_in')}</Link></p></>
        ) : shop.open && !shop.own ? (
          <Picker slug={shop.slug} name={shop.name} services={pickServices(shop.services, { t, locale, currency: shop.currency })} days={pickDays(shop.days, { t, locale, timeZone: shop.timeZone, now })} step={TURN_RULES.step} words={pickWords(t)} action={moving ? moveAction : bookAction}
            me={{ who: member?.displayName ?? '', phone: phone ?? '' }} {...(moving ? { moving: { code: moving.code, minutes: Math.round((moving.endsAt.getTime() - moving.startsAt.getTime()) / 60_000) } } : {})} />
        ) : shop.open ? null : <p className="tn-say">{t('turns.shop.closed')}</p>}
        {ask && !shop.own ? <p className="tn-do"><a className={shop.open ? '' : 'is-main'} href={ask} target="_blank" rel="noopener">{t('turns.shop.write')}</a></p> : null}
        <p className="tn-small">{t('turns.shop.pay')} {t('turns.shop.since', { since: shop.since.toLocaleDateString(lang, { month: 'long', year: 'numeric', timeZone: shop.timeZone }) })}{shop.verified ? ` · ${t('turns.shop.verified')}` : ''}</p>
        {userId && !shop.own ? (
          <details className="tn-report"><summary>{t('turns.shop.report')}</summary>
            <form action={reportAction}><input type="hidden" name="id" value={shop.id} /><input type="hidden" name="slug" value={shop.slug} />
              <label><span>{t('turns.shop.report_why')}</span><select name="reason" defaultValue="scam">{REASONS.map((reason) => <option key={reason} value={reason}>{t(`turns.reason.${reason}`)}</option>)}</select></label>
              <button type="submit">{t('turns.shop.report_send')}</button>
            </form>
          </details>
        ) : null}
      </article>
    </AppShell>
  );
}
