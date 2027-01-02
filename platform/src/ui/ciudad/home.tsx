import Link from 'next/link';
import { isClosed } from '@/config/app-store';
import { BUSINESS_PLANS } from '@/config/business-rules';
import type { MessageKey, Translator } from '@/i18n';
import type { Locale } from '@/i18n/config';
import type { SiteContent } from '@/i18n/site';
import type { DistrictPulse } from '@/server/domains/discovery/pulse';
import { PAGE_PATHS } from '@/ui/site/blocks';
import { Icon, type IconName } from '@/ui/site/icons';
import { formatLocalPrice } from '@/ui/mercadito/format';
import { EVERYDAY, HOUSES, ON_HOME } from '@/ui/plaza/houses';
import { Pic } from '@/ui/plaza/pic';
import { Box } from './box';
import { Miniature } from './picture';
import { Scene } from './scene';

/** What people open most, one touch away from the box. */
const TOOLS: ReadonlyArray<readonly [label: MessageKey, href: string, icon: IconName]> = [
  ['ciudad.tool.scam', '/roxi/escudo', 'shield'],
  ['ciudad.tool.bus', '/bus', 'bus'],
  ['ciudad.tool.pdf', '/fotos-a-pdf', 'paper'],
];

/** The fifteen places, each with its building and what is done there, and what is new today only where something is. */
export function AllPlaces({ t, pulse }: { t: Translator; pulse: Record<string, DistrictPulse> | null }) {
  return (
    <ul className="cy-all">
      {HOUSES.map(({ key, href, name }) => {
        const today = pulse?.[key]?.today ?? 0;
        return (
          <li key={key} data-house={key}>
            <Link href={href} prefetch={false}>
              <Miniature house={key} small />
              <strong>{t(name)}</strong>
              <span>{t(`plaza.what.${key}` as MessageKey)}</span>
              {today > 0 ? <em>{t(today === 1 ? 'home.pulse.today_one' : 'home.pulse.today_many', { count: today })}</em> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The home page as the city by night (docs/LOOK.md): the city is the menu, and under it one question and one box that answers.
 * After that, on the same page, everything there is, in a list, for whoever reads better than they explore.
 *
 * Nothing on it says how many people there are or what they do: the lights of the picture are lights. The only news is `pulse`,
 * which counts what was really published.
 */
export function CityHome({ c, t, locale, talk, pulse, offer, name }: {
  c: SiteContent; t: Translator; locale: Locale; /** Roxi's pages exist for this visit: not in Google Play's app. */ talk: boolean;
  pulse: Record<string, DistrictPulse> | null; /** The plan for businesses, while it can be taken by whoever is looking. */ offer: { open: boolean } | null;
  /** The member's, for what they have today; null for whoever has not come in. */ name: string | null;
}) {
  const closed = (href: string) => !talk && isClosed(href);
  const say = (key: string) => t(`ciudad.${key}` as MessageKey);
  const words = { label: say('ask.label'), placeholder: say('ask.placeholder'), go: say('ask.go'), clear: say('ask.clear'), answers: say('answer.label'), looking: say('answer.looking'), understood: say('answer.understood'), missing: say('answer.missing'), more: t('ciudad.answer.more', { place: '{place}' }), roxi: say('answer.roxi'), guide: say('answer.guide'), hers: say('answer.hers'), go_on: say('answer.go_on'), ask_her: say('answer.ask_her'), door: say('answer.door'), wanted: say('answer.wanted'), wanted_note: say('answer.wanted_note'), no_signal: say('answer.no_signal'), failed: say('answer.failed'), again: say('answer.again'), call: t('ciudad.answer.call', { number: '{number}' }) };
  const { currency, founder, normal } = BUSINESS_PLANS;
  const price = (minor: number) => formatLocalPrice(minor, currency, locale);
  return (
    <>
      <section className="cy-first" aria-labelledby="cy-h">
        <a className="skip" href="#buscar">{say('skip')}</a>
        <Scene t={t} closed={closed} />
        <h1 id="cy-h">{say('title')}</h1>
        <div className="cy-sheet">
          <div className="cy-asks"><h2>{say('ask.title')}</h2>{talk ? <Link href={PAGE_PATHS.chat} aria-label={say('ask.roxi')} prefetch={false}><span className="cy-her" aria-hidden="true" /></Link> : null}</div>
          <Box talk={talk} words={words}>
            <ul className="cy-tools">{TOOLS.filter(([, href]) => !closed(href)).map(([label, href, icon]) => <li key={href}><Link href={href} prefetch={false}><Icon name={icon} /><span>{t(label)}</span></Link></li>)}</ul>
            {name && talk ? <p className="cy-today"><Link href="/roxi/hoy">{t('plaza.today')}</Link></p> : null}
          </Box>
        </div>
      </section>
      <p className="cy-desk">{say('desk')}</p>

      <section className="cy-band" aria-labelledby="cy-d">
        <div className="wrap">
          <h2 id="cy-d">{say('all.title')}</h2>
          <p className="cy-lead">{say('all.lead')}</p>
          <AllPlaces t={t} pulse={pulse} />
        </div>
      </section>

      <section className="cy-band" id="dia-a-dia" aria-labelledby="cy-e">
        <div className="wrap">
          <h2 id="cy-e">{say('day.title')}</h2>
          <p className="cy-lead">{t('plaza.everyday.lead')}</p>
          <ul className="cy-day">
            {EVERYDAY.slice(0, ON_HOME).filter(({ href }) => !closed(href)).map(({ key, href }) => <li key={key}><Link href={href} prefetch={false}><Pic name={`cosas/${key}`} width={300} height={300} /><span>{t(`plaza.everyday.${key}` as MessageKey)}</span></Link></li>)}
          </ul>
        </div>
      </section>

      {talk ? (
        <section className="cy-band cy-roxi" aria-labelledby="cy-r">
          {/* The owner's photograph of her, under an arch at dusk, only cut (tools/roxi/fotos.mjs): the night of the page comes over its edges, never over her. */}
          <picture className="cy-arch">
            <source media="(max-width: 699px)" type="image/avif" srcSet="/roxi/arco-m-720.avif 720w, /roxi/arco-m-1140.avif 1140w" sizes="100vw" />
            <source media="(max-width: 699px)" srcSet="/roxi/arco-m-720.webp 720w, /roxi/arco-m-1140.webp 1140w" sizes="100vw" />
            <source type="image/avif" srcSet="/roxi/arco-960.avif 960w, /roxi/arco-1440.avif 1440w" sizes="min(52vw, 780px)" />
            {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized, served from /public */}
            <img src="/roxi/arco-960.webp" srcSet="/roxi/arco-960.webp 960w, /roxi/arco-1440.webp 1440w" sizes="min(52vw, 780px)" width={1440} height={1870} alt="" loading="lazy" decoding="async" />
          </picture>
          <div className="wrap">
            <div>
              <h2 id="cy-r">{t('plaza.roxi.title')} {t('plaza.roxi.offer')}</h2>
              <p>{t('plaza.roxi.text')}</p>
              <ul className="cy-chips">{(['ask_1', 'ask_2', 'ask_3'] as const).map((ask) => <li key={ask}><a href={`${PAGE_PATHS.chat}#di=${encodeURIComponent(t(`plaza.roxi.${ask}`))}`}>{t(`plaza.roxi.${ask}`)}</a></li>)}</ul>
              <p><Link className="btn btn-gold" href={PAGE_PATHS.chat}>{t('plaza.roxi.go')}</Link></p>
              <p className="cy-small">{t('plaza.roxi.honest')}</p>
            </div>
          </div>
        </section>
      ) : null}

      <section className="cy-band" aria-labelledby="cy-t">
        <div className="wrap">
          <h2 id="cy-t">{c.pages.home.trustTitle}</h2>
          <p className="cy-lead">{c.pages.home.trustLead}</p>
          <ul className="cy-trust">{c.pages.home.trustPoints.map(({ icon, title, text }) => <li key={title}><Icon name={icon as IconName} /><div><h3>{title}</h3><p>{text}</p></div></li>)}</ul>
        </div>
      </section>

      {offer ? (
        <section className="cy-band cy-shop" aria-labelledby="cy-s">
          <div className="wrap">
            <Miniature house="negocios" />
            <div>
              <h2 id="cy-s">{t('plaza.shop.title')}</h2>
              <p>{offer.open ? t('plaza.shop.text', { days: founder.freeDays, price: price(founder.priceMinor) }) : t('plaza.shop.text_normal', { price: price(normal.priceMinor) })}</p>
              <p><Link className="btn btn-gold" href={PAGE_PATHS.plans}>{t('plaza.shop.go')}</Link></p>
              <p className="cy-small">{t('plaza.shop.free')}</p>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
