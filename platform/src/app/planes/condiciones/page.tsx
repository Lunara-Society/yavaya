import { publicAlternates } from '@/server/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BUSINESS_PLANS as P } from '@/config/business-rules';
import type { MessageKey } from '@/i18n';
import { getTranslator } from '@/i18n/server';
import { db } from '@/server/db/client';
import { givesOf, offerOf } from '@/server/domains/plans/base';
import { AppShell } from '@/ui/components/app-shell';
import { sayFull } from '@/ui/plans/say';
import { siteContext } from '@/ui/site/context';
import { PrintIt } from '@/ui/turns/slips';
import { ADS, cardValues, money, sayPhone } from '../words';
import '../planes.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t('plans.terms.title'), description: t('plans.description'), alternates: await publicAlternates('/planes/condiciones') };
}
export const dynamic = 'force-dynamic';

/** What is agreed, in plain words (docs/PLANS-BUSINESS.md). The same as on the sheet that both sign: change one and the other has to change too. */
export default async function TermsPage() {
  const { c, t, locale, language, theme, member } = await siteContext();
  const offer = await offerOf(db(), new Date());
  const gives = givesOf('normal');
  const { founder } = P;
  const values = {
    ...cardValues(locale),
    days: founder.freeDays, day: P.askOnDay, ads: ADS, n: founder.keepsMonths, places: founder.places, date: sayFull(founder.until, locale), phone: sayPhone(c.ui.footer.whatsappHref),
    price: money(offer.open ? founder.priceMinor : P.normal.priceMinor, locale), image: gives.image, video: gives.video, change: gives.change,
  };
  const free = offer.open;
  const byCard = free && founder.card;
  const parts: Array<[string, string[]]> = [
    ['who', ['who']], ['start', ['start']], ['month', ['month', ...(free ? ['month_free'] : [])]], ...(free ? [['free', ['free']] as [string, string[]]] : []), ['price', [free ? 'price' : 'price_normal']], ['pay', byCard ? ['pay', 'pay_free'] : ['pay_normal']],
    ['leave', [byCard ? 'leave' : 'leave_normal']], ['keep', ['keep']], ['no', ['no']], ['photos', ['photos']], ['change', ['change']], ...(free ? [['promo', ['promo']] as [string, string[]]] : []),
  ];
  return (
    <AppShell t={t} language={language} theme={theme} member={member}>
      <article className="pl is-terms">
        <header><h1>{t('plans.terms.title')}</h1><p>{t(free ? 'plans.terms.founder' : 'plans.terms.normal', values)}</p></header>
        <div className="pl-sign" aria-hidden="true">
          {(['who', 'where', 'shop', 'address', 'person', 'phone'] as const).map((one) => <p key={one}><span>{t(`plans.sign.${one}`)}</span></p>)}
        </div>
        <ol>{parts.map(([key, lines]) => <li key={key}><h2>{t(`plans.terms.${key}_h` as MessageKey, values)}</h2><p>{lines.map((line) => t(`plans.terms.${line}` as MessageKey, line === 'change' ? { n: P.noticeDays } : values)).join(' ')}</p></li>)}</ol>
        <p className="pl-do"><Link className="is-main" href="/planes#empezar">{t('plans.start')}</Link><PrintIt label={t('plans.terms.print')} /><Link href="/planes">{t('plans.terms.back')}</Link></p>
        <p className="pl-small">{t('plans.terms.sheet')}</p>
        <div className="pl-sign" aria-hidden="true">
          <p className="is-choice">{t('plans.sign.show')} <i /> {t('plans.sign.yes')} <i /> {t('plans.sign.no')}</p>
          {(['us', 'them'] as const).map((one) => <p key={one} className="is-signed"><span>{t(`plans.sign.${one}`)}</span></p>)}
          <p><span>{t('plans.sign.date')}</span></p>
          <p className="is-choice">{t('plans.sign.note')}</p>
        </div>
      </article>
    </AppShell>
  );
}
