import { BOARD_DISTRICTS, BOARD_DISTRICT_KEYS, type BoardDistrict } from '@/config/boards';
import Link from 'next/link';
import type { MessageKey, Translator } from '@/i18n';
import type { SiteContent } from '@/i18n/site';
import { BalconyScene, HomeCardScene, SanctuaryEmblem, ValleyScene, BoardCardScene } from './art';
import { PAGE_PATHS, districtState, type DistrictId } from './blocks';
import { Icon } from './icons';
import { WhatsAppChannelLink } from './whatsapp-channel-link';
import { LocationBar } from './location-bar';
import { FrontDoor } from '@/ui/roxi/front-door';
import { DepthGate } from '@/ui/depth/gate';
import { SoundToggle } from '@/ui/first-light/sound-toggle';
import type { locationBarProps } from './location-props';
import type { DistrictPulse } from '@/server/domains/discovery/pulse';

/**
 * A card's line of real activity (docs/DISTRICT-FOCUS.md): what is new today,
 * or this week, near the visitor when something happened there; "be the
 * first" only when the district has nothing at all; otherwise nothing.
 */
function PulseLine({ t, pulse }: { t: Translator; pulse?: DistrictPulse }) {
  if (!pulse) return null;
  const near = pulse.near ? ` · ${t('home.pulse.near')}` : '';
  if (pulse.today > 0) return <span className="hx-pulse is-live">{t(pulse.today === 1 ? 'home.pulse.today_one' : 'home.pulse.today_many', { count: pulse.today })}{near}</span>;
  if (pulse.week > 0) return <span className="hx-pulse">{t(pulse.week === 1 ? 'home.pulse.week_one' : 'home.pulse.week_many', { count: pulse.week })}{near}</span>;
  if (pulse.empty) return <span className="hx-pulse is-first">{t('home.pulse.first')}</span>;
  return null;
}

/**
 * The home page, as the owner's design of 31 October 2026 draws it: the old
 * town at dusk from a balcony, one line and one search over it, the seven
 * districts as seven lit cards, and a quiet closing about the people it is for.
 *
 * Everything on it works or is not there. The search is Mercadito's and says
 * so — nothing else on Yavaya is searchable from one box yet, so the design's
 * "Buscar en todo Yavaya" would have promised what does not exist. The place
 * beside it is the visitor's real choice, the same one the header shows. A
 * district that is not open says so on its card. The closing makes no promise
 * of safety, only of what is there: one account, reputation, community and
 * moderation that can be seen.
 *
 * Styles: app/home.css, loaded by this page alone.
 */

/**
 * What starting out costs, read from the same settings and prices the
 * services charge by (tokens/uses.ts, startingFacts), so "free" is never
 * said of something an operator has since put a price on.
 */
export type HomeStarts = {
  /** Mercadito listings that may be open at once without a token. */
  mercaditoFree: number;
  /** Trabajo posts that may be open at once without a token. */
  workFree: number;
  /** Asking for a service costs nothing. */
  askFree: boolean;
  /** Answering a service request costs nothing. */
  answerFree: boolean;
};

type HomeProps = {
  /** Real activity per district for the cards, while the districts' first screen is on (docs/DISTRICT-FOCUS.md); null while it is off. */
  pulse?: Record<string, DistrictPulse> | null;
  c: SiteContent;
  t: Translator;
  signedIn: boolean;
  /** Yavaya Play is open (Admin → Diseño del sitio): the hero carries its door, and the districts a pill. */
  play?: boolean;
  location: Awaited<ReturnType<typeof locationBarProps>>;
  /**
   * The owner's switch "Distritos en 3D" (Admin → Diseño del sitio). On, the
   * district cards are marked for ui/depth, which gives them near and far on
   * a device that can afford it; the cards themselves are the same either
   * way, so off — or on a device that is not given it — this is the page as
   * it always was.
   */
  depth: boolean;
  /** Roxi's own door: not in Google Play's app, where her pages are closed. */
  talk?: boolean;
};

/**
 * The design's order: three cards, then four. On a tablet or a phone the list
 * becomes the design's editorial sequence — Mercadito wide, Servicios and
 * Trabajo side by side, YavayaGo wide, Comunidad and Animales side by side,
 * Santuario wide to close (home.css moves Santuario last there).
 */
const FIRST_ROW: readonly DistrictId[] = ['mercadito', 'services', 'work'];
const CARDS: readonly DistrictId[] = [...FIRST_ROW, 'yavayago', 'community', 'sanctuary', 'animals'];
const WIDE_ON_PHONE: readonly DistrictId[] = ['mercadito', 'yavayago', 'sanctuary'];

/** How wide each card's picture is shown, so a phone never fetches one twice the size it displays. */
function cardSizes(id: DistrictId): string {
  const desk = FIRST_ROW.includes(id) ? '(min-width: 1440px) 420px, (min-width: 1000px) 33vw' : '(min-width: 1440px) 320px, (min-width: 1000px) 25vw';
  return `${desk}, ${WIDE_ON_PHONE.includes(id) ? '100vw' : '50vw'}`;
}

/** The district emblems the design draws as marks (Santuario's is a photograph: SanctuaryEmblem). */
const GLYPHS: Record<Exclude<DistrictId, 'sanctuary'>, string> = {
  // A shopping bag.
  mercadito: '<path d="M5.6 8.4h12.8l-1.1 10.9a1.6 1.6 0 0 1-1.6 1.4H8.3a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M9 10.6V7.3a3 3 0 0 1 6 0v3.3"/>',
  // A wrench and a screwdriver, crossed.
  services:
    '<path d="M5.1 4.3a3.2 3.2 0 0 0 3.6 4.4l9.1 9.1a1.5 1.5 0 0 0 2.1-2.1L10.8 6.6a3.2 3.2 0 0 0-4.4-3.6l2 2-.5 1.5-1.5.5z"/><path d="M19.6 4.4l-4.4 4.4M13.6 10.4l-6.5 6.5"/><path d="M6 15.9l-2.3 3.5.9.9 3.5-2.3z"/>',
  // A briefcase with its clasp.
  work: '<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5"/><path d="M3.5 12.6h17"/><rect x="10.4" y="11.2" width="3.2" height="2.8" rx=".8"/>',
  // A motorbike.
  yavayago: '<circle cx="6" cy="16.6" r="3"/><circle cx="18" cy="16.6" r="3"/><path d="M6 16.6h5.6l2.6-5.1h2.4l1.4 5.1"/><path d="M8.2 11.5h4.1l1.4 2"/><path d="M14.4 8.4h2.4l.9 3.1"/>',
  // Three people together.
  community:
    '<circle cx="12" cy="7.4" r="2.6"/><circle cx="5.9" cy="9.6" r="2"/><circle cx="18.1" cy="9.6" r="2"/><path d="M7.4 19.6v-1.1a4.6 4.6 0 0 1 9.2 0v1.1z"/><path d="M2.6 18.6v-.7a3.3 3.3 0 0 1 4.5-3.1M21.4 18.6v-.7a3.3 3.3 0 0 0-4.5-3.1"/>',
  // A paw, filled.
  animals:
    '<g fill="currentColor" stroke="none"><ellipse cx="6.4" cy="10.6" rx="2" ry="2.5"/><ellipse cx="9.9" cy="6.4" rx="2" ry="2.6"/><ellipse cx="14.1" cy="6.4" rx="2" ry="2.6"/><ellipse cx="17.6" cy="10.6" rx="2" ry="2.5"/><path d="M12 11.4c-3 0-5.6 3.9-5.6 6.3 0 1.6 1.2 2.4 2.6 2.4 1.2 0 1.9-.6 3-.6s1.8.6 3 .6c1.4 0 2.6-.8 2.6-2.4 0-2.4-2.6-6.3-5.6-6.3z"/></g>',
};

/** The marks of the board districts, drawn like the others: a house, a bus, a heart with a cross, an open book, a shopfront, a sprout, a notice board, two houses joined by a heart. */
const BOARD_GLYPHS: Record<BoardDistrict, string> = {
  hogar: '<path d="M4 11.2 12 4.6l8 6.6"/><path d="M6.2 9.8v9.4h11.6V9.8"/><path d="M10.2 19.2v-5h3.6v5"/>',
  movilidad: '<rect x="4.5" y="5" width="15" height="11.5" rx="2.2"/><path d="M4.5 11.5h15"/><path d="M8 8.2h8"/><circle cx="8.2" cy="18.6" r="1.5"/><circle cx="15.8" cy="18.6" r="1.5"/>',
  salud: '<path d="M12 20s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.4C19 15.7 12 20 12 20z"/><path d="M12 10.6v4.2M9.9 12.7h4.2"/>',
  aprender: '<path d="M12 6.8c-2-1.5-4.6-1.9-7.5-1.6v12.4c2.9-.3 5.5.1 7.5 1.6 2-1.5 4.6-1.9 7.5-1.6V5.2c-2.9-.3-5.5.1-7.5 1.6z"/><path d="M12 6.8v12.4"/>',
  negocios: '<path d="M4.2 9.6 5.6 5h12.8l1.4 4.6"/><path d="M4.2 9.6a2.6 2.6 0 0 0 5.2 0 2.6 2.6 0 0 0 5.2 0 2.6 2.6 0 0 0 5.2 0"/><path d="M5.6 12v7h12.8v-7"/><path d="M10 19v-4h4v4"/>',
  // A notice board on a post, and a heart over two houses joined by an arc.
  barrio: '<rect x="4" y="4.5" width="16" height="10" rx="1.6"/><path d="M7.5 8h5M7.5 11h8"/><path d="M8 14.5v5M16 14.5v5"/>',
  diaspora: '<path d="M3.5 19.5v-5l3-2.6 3 2.6v5z"/><path d="M14.5 19.5v-5l3-2.6 3 2.6v5z"/><path d="M6.5 10.4C7.6 6.6 9.6 4.8 12 4.8s4.4 1.8 5.5 5.6"/><path d="M12 9.6s-1.6-1-1.6-2.2a.9.9 0 0 1 1.6-.6.9.9 0 0 1 1.6.6c0 1.2-1.6 2.2-1.6 2.2z"/>',
  campo: '<path d="M12 20v-8"/><path d="M12 12c0-3.4-2.4-5.6-6.4-5.6 0 3.6 2.4 5.6 6.4 5.6z"/><path d="M12 14.4c0-2.9 2.2-4.8 5.8-4.8 0 3-2.2 4.8-5.8 4.8z"/><path d="M7 20h10"/>',
};

/** The board districts as home cards, drawn as the first seven are: a picture, a mark, a name and one line. Shared with the First Light home. */
export function BoardHomeCards({ t, pulse }: { t: Translator; pulse?: Record<string, DistrictPulse> | null }) {
  return (
    <>
      {BOARD_DISTRICT_KEYS.map((key) => (
              <li key={key} className={`hx-card hx-card-more hx-card-${key}`} data-district={key}>
                <Link className="hx-card-link" href={`/${BOARD_DISTRICTS[key].slug}`}>
                  <span className="hx-card-art">
                    <BoardCardScene id={key} sizes="(min-width: 1440px) 420px, (min-width: 1000px) 33vw, 50vw" />
                  </span>
                  <span className="hx-emblem" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: BOARD_GLYPHS[key] }} />
                  </span>
                  <span className="hx-card-text">
                    <span className="hx-card-name">{t(`district.${key}.name` as MessageKey)}</span>
                    <span className="hx-card-line">{t(`home.card.${key}` as MessageKey)}</span>
                    <PulseLine t={t} pulse={pulse?.[key]} />
                  </span>
                  <span className="hx-arrow" aria-hidden="true">
                    <Arrow />
                  </span>
                </Link>
              </li>
            ))}
    </>
  );
}

export function Glyph({ id }: { id: Exclude<DistrictId, 'sanctuary'> }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: GLYPHS[id] }} />;
}

/** A district's mark as the home pages draw it: Santuario's is a photograph, the rest are drawn. Shared with the First Light preview. */
export function DistrictMark({ id }: { id: DistrictId }) {
  return id === 'sanctuary' ? <SanctuaryEmblem /> : <Glyph id={id} />;
}

/**
 * "¿Qué necesitas hoy?" (the Roxi proposal of 6 November 2026): for a signed-in
 * member, five doors that open Roxi with the request already said. Shared by
 * both home pages so the two never drift apart.
 */
export function heroDoors(t: Translator) {
  return [
    { key: 'help', label: t('roxi.door.help'), ask: t('roxi.door.help_ask'), href: '/services/new' },
    { key: 'sell', label: t('roxi.door.sell'), ask: t('roxi.door.sell_ask'), href: '/mercadito/publish' },
    { key: 'work', label: t('roxi.door.work'), ask: t('roxi.door.work_ask'), href: '/work' },
    { key: 'community', label: t('roxi.door.community'), ask: t('roxi.door.community_ask'), href: '/community' },
    { key: 'talk', label: t('roxi.door.talk'), ask: '', href: '/roxi/hoy' },
  ];
}

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M5 12h13.5M13 6.5l5.5 5.5-5.5 5.5" />
    </svg>
  );
}

export function HomeBody({ c, t, signedIn, location, depth, play, pulse, talk }: HomeProps) {
  return (
    <div className="hx-page">
      <section className="hx-hero" aria-labelledby="hx-title">
        <BalconyScene className="hx-stage-art" />
        <div className="wrap hx-hero-in">
          {/* The design's three lines, kept as lines: they are part of the picture's composition. */}
          <h1 id="hx-title" className="hx-title">
            <span>{t('home.hero.line_1')}</span> <span>{t('home.hero.line_2')}</span>{' '}
            <span>
              {t('home.hero.line_3')} <em>{t('home.hero.line_gold')}</em>
            </span>
          </h1>
          <p className="hx-lead">{t('home.hero.lead')}</p>
          {/* Mercadito's own search, and labelled as such; the place is the visitor's choice, the same as the header's. */}
          <form className="hx-search" id="buscar" action={PAGE_PATHS.mercadito} method="get" role="search">
            <label className="sr-only" htmlFor="hx-q">
              {t('home.search.label')}
            </label>
            <span className="hx-search-field">
              <Icon name="search" />
              <input id="hx-q" type="search" name="q" maxLength={80} placeholder={t('home.search.placeholder')} enterKeyHint="search" autoComplete="off" />
            </span>
            <span className="hx-search-place">
              <LocationBar {...location} detail />
            </span>
            <button type="submit" className="hx-search-go" aria-label={t('home.search.submit')}>
              <Arrow />
            </button>
          </form>
          <WhatsAppChannelLink t={t} />
          {/* Roxi, for everybody: whoever does not know where to look says it to her (docs/roxi/WRITING.md). In the row of Play's door, and with its look. */}
          {talk ? (
            <Link className="hx-play" href="/roxi/chat">
              <img src="/roxi/halo-mark.svg" alt="" width={46} height={46} />
              <span className="hx-play-text">
                <strong>{t('home.roxi.title')}</strong>
                <span>{t('home.roxi.line')}</span>
              </span>
              <Arrow />
            </Link>
          ) : null}
          {/* Yavaya Play's door, the owner's request: easy to find, right under the search, only while the game is open. */}
          {/* A plain link, not <Link>: /play needs its own document. Its security policy alone allows the WebAssembly and blob: textures Genesis needs, and a client-side visit would keep this page's stricter one (Sentry YAVAYA-WEB-J, 21 November 2026). */}
          {play ? (
            <a className="hx-play" href="/play">
              <span className="hx-play-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                  <path d="M6.5 8h11a4 4 0 0 1 3.9 4.8l-.9 4.4a2.2 2.2 0 0 1-3.8 1L14.5 16h-5l-2.2 2.2a2.2 2.2 0 0 1-3.8-1l-.9-4.4A4 4 0 0 1 6.5 8Z" />
                  <path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01" />
                </svg>
              </span>
              <span className="hx-play-text">
                <strong>
                  {t('home.play.title')} <span className="hx-play-new">{t('home.play.new')}</span>
                </strong>
                <span>{t('home.play.line')}</span>
              </span>
              <Arrow />
            </a>
          ) : null}
          {/*
           * "¿Qué necesitas hoy?" (the Roxi proposal of 6 November 2026): for a
           * signed-in member, five doors that open Roxi with the request already
           * said. A visitor sees the design exactly as drawn.
           */}
          {signedIn ? (
            <FrontDoor
              variant="hero"
              title={t('roxi.door.title')}
              doors={heroDoors(t)}
            />
          ) : null}
          {/* The ribbon's line, which the rest of the site shows under its header: what is open, one click from the whole answer. */}
          <p className="hx-status" role="note">
            <span className="hx-status-dot" aria-hidden="true" />
            <strong>{c.ui.ribbon.label}</strong>
            <Link href={PAGE_PATHS.status}>
              {c.ui.ribbon.link} <span aria-hidden="true">→</span>
            </Link>
          </p>
        </div>
      </section>

      <section className="hx-districts" id="distritos" aria-labelledby="hx-d-title" data-depth={depth ? '' : undefined} data-pulse={pulse ? '' : undefined}>
        {depth ? <DepthGate /> : null}
        <div className="wrap">
          <div className="hx-d-head">
            <div>
              <p className="hx-eyebrow">{t('home.districts.eyebrow')}</p>
              <h2 id="hx-d-title" className="hx-h2">
                {t('home.districts.title')}
              </h2>
              <p className="hx-d-sub">{t('home.districts.sub')}</p>
              {/* One line for every card's photograph, instead of a stamp on each (docs/DISTRICT-FOCUS.md). */}
              {pulse ? <p className="hx-art-line">{c.ui.footer.imagery}</p> : null}
            </div>
            <Link className="hx-pill" href={PAGE_PATHS.districts}>
              {t('home.districts.all')} <Arrow />
            </Link>
            <Link className="hx-pill" href="/cerca">
              {t('nearby.home_link')} <Arrow />
            </Link>
            {play ? (
              <a className="hx-pill" href="/play">
                {t('home.play.title')} <Arrow />
              </a>
            ) : null}
            {/* The cards' sounds can be turned off here. Hidden until the depth is running: a device that is not given it makes no sound to turn off. */}
            {depth ? (
              <span hidden data-dz-sound>
                <SoundToggle className="dz-sound" defaultOn name={t('firstlight.sound.name')} onText={t('firstlight.sound.on')} offText={t('firstlight.sound.off')} />
              </span>
            ) : null}
          </div>
          <ul className="hx-cards">
            {CARDS.map((id) => {
              const state = districtState(id);
              return (
                // The whole card is the way in; its colours are the design's for that district (home.css).
                <li key={id} className={`hx-card hx-card-${id}${WIDE_ON_PHONE.includes(id) ? ' is-wide' : ''}`} data-district={id}>
                  <Link className="hx-card-link" href={PAGE_PATHS[id]}>
                    <span className="hx-card-art">
                      <HomeCardScene id={id} sizes={cardSizes(id)} eager={FIRST_ROW.includes(id)} />
                    </span>
                    <span className="hx-emblem" aria-hidden="true">
                      <DistrictMark id={id} />
                    </span>
                    <span className="hx-card-text">
                      <span className="hx-card-name">{c.districts[id].name}</span>
                      <span className="hx-card-line">{t(`home.card.${id}` as MessageKey)}</span>
                      {/* All seven are open today; one that is not would say so here rather than look open. */}
                      {state === 'live' ? null : <span className={`hx-card-state is-${state}`}>{c.ui.states[state]}</span>}
                      <PulseLine t={t} pulse={pulse?.[id]} />
                    </span>
                    <span className="hx-arrow" aria-hidden="true">
                      <Arrow />
                    </span>
                  </Link>
                </li>
              );
            })}
            <BoardHomeCards t={t} pulse={pulse} />
          </ul>
        </div>
      </section>

      <section className="hx-closing" aria-labelledby="hx-c-title">
        <ValleyScene className="hx-closing-art" />
        <div className="wrap hx-closing-in">
          <p className="hx-eyebrow hx-eyebrow-center">{t('home.closing.eyebrow')}</p>
          <h2 id="hx-c-title" className="hx-h2 hx-closing-title">
            <span>{t('home.closing.title_1')}</span> <span>{t('home.closing.title_2')}</span> <span>{t('home.closing.title_3')}</span>
          </h2>
          <p className="hx-closing-text">
            <span>{t('home.closing.text_1')}</span> <span>{t('home.closing.text_2')}</span>
          </p>
          <ul className="hx-trust">
            <li>
              <Icon name="shield" />
              <span>{t('home.closing.one')}</span>
            </li>
            <li>
              <Icon name="star" />
              <span>{t('home.closing.reputation')}</span>
            </li>
            <li>
              <Glyph id="community" />
              <span>{t('home.closing.community')}</span>
            </li>
            <li>
              <Icon name="eye" />
              <span>{t('home.closing.moderation')}</span>
            </li>
          </ul>
          {/* The design's "Únete hoy" goes to registration; someone already signed in is taken to their own area instead. */}
          {signedIn ? (
            <Link className="hx-cta" href="/account">
              {t('nav.member_area')} <Arrow />
            </Link>
          ) : (
            <Link className="hx-cta" href="/register">
              {t('home.closing.join')} <Arrow />
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
