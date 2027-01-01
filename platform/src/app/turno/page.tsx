import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslator } from '@/i18n/server';
import { db } from '@/server/db/client';
import { sayHour } from '@/server/domains/near/hour';
import { memberPlace } from '@/server/domains/roxi/world';
import { placeByCode } from '@/server/domains/today/place';
import { dayAt, isTrade, nextDay, sayDay } from '@/server/domains/turns/base';
import { shopsNear, turnsOf } from '@/server/domains/turns/customer';
import { agendaOf } from '@/server/domains/turns/shop';
import { siteUrl } from '@/server/seo';
import { AppShell } from '@/ui/components/app-shell';
import { placePickerLabels } from '@/ui/components/place-labels';
import { PlacePicker } from '@/ui/components/place-picker';
import { intlLocale } from '@/ui/mercadito/format';
import { shellContext } from '@/ui/shell-context';
import { ShareOnWhatsApp } from '@/ui/site/share-whatsapp';
import { Dial } from '@/ui/turns/dial';
import { MySlips } from '@/ui/turns/slips';
import './turno.css';

const PICTURE = { url: '/share/turno.jpg', width: 1200, height: 630 };
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  const [title, description] = [t('turns.title'), t('turns.lead')];
  return { title, description, alternates: await publicAlternates('/turno'), openGraph: { title, description, url: '/turno', images: [PICTURE] }, twitter: { card: 'summary_large_image', title, description, images: [PICTURE.url] } };
}
export const dynamic = 'force-dynamic';

/** The clock of the door: ten past ten, as in every shop window. */
const [WINDOW, OPEN, FREE] = [610, [[480, 720], [780, 1080]], [[540, 640], [780, 880], [960, 1080]]] as const;

/** "Reserva tu turno" (docs/TURNS.md): who takes appointments near them, the turns that they have, and how to take appointments themselves. */
export default async function TurnsPage({ searchParams }: { searchParams: Promise<{ en?: string; o?: string }> }) {
  const [{ t, locale, language, theme, member, userId }, { en, o }] = await Promise.all([shellContext(), searchParams]);
  const now = new Date();
  const home = userId ? await memberPlace(db(), userId) : null;
  const looked = en === 'todo' ? null : en ? await placeByCode(db(), en) : home ? await placeByCode(db(), home.code) : null;
  const trade = isTrade(o) ? o : undefined;
  const [shops, mine, agenda] = await Promise.all([shopsNear(db(), { viewerId: userId ?? null, now, ...(looked ? { placeCode: looked.code } : {}), ...(trade ? { trade } : {}) }), userId ? turnsOf(db(), userId, now) : [], userId ? agendaOf(db(), userId, now) : null]);
  const lang = intlLocale(locale);
  const say = (at: Date, timeZone: string) => { const day = dayAt(at, timeZone); const today = dayAt(now, timeZone); return day === today ? t('turns.pick.today').toLocaleLowerCase(locale) : day === nextDay(today) ? t('turns.pick.tomorrow').toLocaleLowerCase(locale) : sayDay(at, timeZone, locale); };
  const offer = agenda ? '/turno/agenda' : userId ? '/turno/agenda' : '/register?next=/turno/agenda';
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="tn">
        <header className="tn-door"><Dial name="Yavaya" label={t('turns.pick.dial')} open={OPEN} free={FREE} at={WINDOW} /><div><h1>{t('turns.title')}</h1><p>{t('turns.lead')}</p></div></header>
        <MySlips lang={lang} words={{ title: t('turns.mine'), see: t('turns.mine_see'), kept: t('turns.mine_kept') }} account={mine.map((one) => ({ code: one.code, at: one.startsAt.getTime(), shop: one.shop.name, service: one.service, when: `${say(one.startsAt, one.timeZone)}, ${sayHour(one.startsAt, one.timeZone, lang)}` }))} />
        <section className="tn-near"><h2>{looked ? t('turns.near_in', { place: looked.name }) : t('turns.near')}</h2>
          <details><summary>{t('turns.change_place')}</summary>
            <form method="get" action="/turno">{trade ? <input type="hidden" name="o" value={trade} /> : null}<PlacePicker name="en" value="code" labels={{ ...placePickerLabels(t), any: t('turns.everywhere') }} anyValue="todo" initial={looked?.code ?? null} autoSubmit /><button type="submit">{t('turns.see')}</button></form>
          </details>
          {shops.length ? (
            <ul>{shops.map((shop) => (
              <li key={shop.slug}><Link href={`/turno/${shop.slug}`}>
                <small>{t(`turns.trade.${shop.trade}`)}</small><b>{shop.name}</b><span>{[shop.place, shop.corner].filter(Boolean).join(' · ')}</span>
                <em className={shop.next ? '' : 'is-full'}>{shop.next ? t('turns.next', { day: say(shop.next, shop.timeZone), hour: sayHour(shop.next, shop.timeZone, lang) }) : t('turns.next_none')}</em>
              </Link></li>
            ))}</ul>
          ) : <div className="tn-none"><p>{looked ? t('turns.none', { place: looked.name }) : t('turns.none_all')} {t('turns.none_tell')}</p><ShareOnWhatsApp label={t('turns.share')} text={t('turns.none_share', { url: `${siteUrl()}/turno` })} /></div>}
        </section>
        <section className="tn-offer"><h2>{t('turns.offer')}</h2><p>{t('turns.offer_lead')}</p><p className="tn-do"><Link className="is-main" href={offer}>{t(agenda ? 'turns.offer_open' : 'turns.offer_go')}</Link></p></section>
      </article>
    </AppShell>
  );
}
