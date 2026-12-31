import Link from 'next/link';
import type { CSSProperties } from 'react';
import { isClosed } from '@/config/app-store';
import { BUSINESS_PLANS } from '@/config/business-rules';
import type { MessageKey, Translator } from '@/i18n';
import type { Locale } from '@/i18n/config';
import type { SiteContent } from '@/i18n/site';
import type { DistrictPulse } from '@/server/domains/discovery/pulse';
import { PAGE_PATHS } from '@/ui/site/blocks';
import { Icon, type IconName } from '@/ui/site/icons';
import { WhatsAppChannelLink } from '@/ui/site/whatsapp-channel-link';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { AskBox } from './ask-box';
import { EVERYDAY, HOUSES, ON_HOME } from './houses';
import { Pic } from './pic';
import { Street } from './street';
import { RoxiWindow } from './window';

/** Which greeting it is at this hour. The clock is the one of the country where Yavaya began: it is one hour more or less in the rest. */
export function helloAt(now: Date): MessageKey {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: BUSINESS_PLANS.timeZone }).format(now));
  return hour >= 5 && hour < 12 ? 'plaza.hello.morning' : hour >= 12 && hour < 18 ? 'plaza.hello.afternoon' : 'plaza.hello.night';
}

/**
 * The home page of "la plaza" (docs/LOOK.md): one question and one box, the street with a door for each district, and under it
 * what anybody can do here on an ordinary day.
 *
 * Everything on it leads to something that works. It says nothing about how many people there are, and the only news it gives
 * is `pulse`, which counts what was really published.
 */
export function PlazaHome({ c, t, locale, night, now, name, talk, pulse, offer }: {
  c: SiteContent; t: Translator; locale: Locale; night: boolean; now: Date;
  /** The member's, for the greeting; null for whoever has not come in. */
  name: string | null;
  /** Roxi's pages exist for this visit: not in Google Play's app. */
  talk: boolean;
  pulse: Record<string, DistrictPulse> | null;
  /** The plan for businesses, while it can be taken by whoever is looking. */
  offer: { open: boolean } | null;
}) {
  const hello = t(helloAt(now));
  const { currency, founder, normal } = BUSINESS_PLANS;
  const price = (minor: number) => formatLocalPrice(minor, currency, locale);
  return (
    <>
      <section className="pz-hero" aria-labelledby="pz-h">
        {night ? null : <><Pic className="pz-sky" name="cielo" width={1800} height={900} first /><Pic className="pz-volcano" name="volcan" width={1500} height={525} first /></>}
        <div className="wrap pz-say">
          <p className="pz-hello">{name ? t('plaza.hello.named', { hello, name: name.split(/\s+/)[0]! }) : hello}{name && talk ? <> · <Link href="/roxi/hoy">{t('plaza.today')}</Link></> : null}</p>
          <h1 id="pz-h">{t('plaza.title')}</h1>
          <AskBox talk={talk} label={t('plaza.ask.label')} placeholder={t('plaza.ask.placeholder')} go={t('plaza.ask.go')} />
        </div>
        <Street t={t} night={night} pulse={pulse} />
      </section>

      <section className="pz-band is-lime" id="dia-a-dia" aria-labelledby="pz-e">
        <div className="wrap">
          <h2 id="pz-e">{t('plaza.everyday.title')}</h2>
          <p className="pz-lead">{t('plaza.everyday.lead')}</p>
          <ul className="pz-things">
            {EVERYDAY.slice(0, ON_HOME).filter(({ href }) => talk || !isClosed(href)).map(({ key, href }) => (
              <li key={key}>
                <Link href={href} prefetch={false}>
                  <Pic name={`cosas/${key}`} width={300} height={300} />
                  <span>{t(`plaza.everyday.${key}` as MessageKey)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {talk ? <RoxiWindow t={t} night={night} /> : null}

      <section className="pz-band" aria-labelledby="pz-d">
        <div className="wrap">
          <h2 id="pz-d">{t('plaza.doors.title')}</h2>
          <p className="pz-lead">{t('plaza.doors.lead')}</p>
          <ul className="pz-tiles">
            {HOUSES.map(({ key, href, name: title, sign, wall }) => (
              <li key={key}>
                <Link href={href} prefetch={false} style={{ '--sign': sign, '--wall': wall } as CSSProperties}>
                  <strong>{t(title)}</strong>
                  <span>{t(`plaza.what.${key}` as MessageKey)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="pz-band" aria-labelledby="pz-t">
        <div className="wrap">
          <h2 id="pz-t">{c.pages.home.trustTitle}</h2>
          <p className="pz-lead">{c.pages.home.trustLead}</p>
          <ul className="pz-trust">
            {c.pages.home.trustPoints.map(({ icon, title, text }) => (
              <li key={title}><Icon name={icon as IconName} /><h3>{title}</h3><p>{text}</p></li>
            ))}
          </ul>
          <p><Link className="btn btn-line" href={PAGE_PATHS.trust}>{c.pages.home.trustCta}</Link></p>
        </div>
      </section>

      <section className="pz-band pz-last" aria-label={t('plaza.shop.title')}>
        <div className="wrap pz-last-in">
          {offer ? (
            <div className="pz-shop">
              <h2>{t('plaza.shop.title')}</h2>
              <p>{offer.open ? t('plaza.shop.text', { days: founder.freeDays, price: price(founder.priceMinor) }) : t('plaza.shop.text_normal', { price: price(normal.priceMinor) })}</p>
              <p className="pz-do"><Link className="btn btn-gold" href={PAGE_PATHS.plans}>{t('plaza.shop.go')}</Link></p>
              <p className="pz-small">{t('plaza.shop.free')}</p>
            </div>
          ) : null}
          <WhatsAppChannelLink t={t} />
        </div>
      </section>
    </>
  );
}
