import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { MessageKey, Translator } from '@/i18n';
import { HOUSES, type HouseKey } from '@/ui/plaza/houses';
import { Icon } from '@/ui/site/icons';
import { Life } from './life';
import { FIRST, IN_GOLD, PICTURE, PLACES, SHORTCUTS, SIGN } from './places';

const kind = (key: HouseKey): string | undefined => [FIRST.includes(key) ? 'is-first' : '', key === IN_GOLD ? 'is-gold' : ''].filter(Boolean).join(' ') || undefined;

/**
 * The city seen from above, and the city is the menu (docs/LOOK.md). What stands on it are links in the page, written by the
 * server: they are there before any script and without one, and the picture under them is a still one. What moves is laid over
 * it afterwards (life.tsx), where the telephone can and whoever looks has not asked for quiet.
 *
 * Everything is placed by the same fractions of the same picture (places.ts), in boxes that have its proportions: that is what
 * keeps a name over its roof on a small telephone, on a wide screen and while somebody walks through the city. They are three,
 * one over the other, because what moves goes between them: the ground, the pools of light that are added to it, and the names.
 */
export function Scene({ t, closed }: { t: Translator; /** Pages that do not exist for this visit (config/app-store.ts). */ closed: (href: string) => boolean }) {
  const places = HOUSES.map(({ key, href, name }) => ({ key, href, name: t(name), what: t(`plaza.what.${key}` as MessageKey), open: t('ciudad.open', { place: t(name) }), ways: SHORTCUTS[key].filter(([, to]) => !closed(to)).map(([label, to]) => ({ label: t(label), href: to })) }));
  const words = Object.fromEntries((['explore', 'explore.close', 'explore.near', 'explore.far', 'explore.all', 'explore.hint', 'explore.leave', 'still', 'alive', 'sound.on', 'sound.off', 'places'] as const).map((key) => [key, t(`ciudad.${key}`)])) as Record<string, string>;
  return (
    <div className="cy-scene" id="ciudad">
      <div className="cy-world cy-ground">
        <picture className="cy-pic">
          <source media="(min-width: 700px)" type="image/avif" srcSet="/ciudad/granada-ancha-1440.avif 1440w, /ciudad/granada-ancha-2400.avif 2400w" sizes="120vw" />
          <source media="(min-width: 700px)" srcSet="/ciudad/granada-ancha-1440.webp 1440w, /ciudad/granada-ancha-2400.webp 2400w" sizes="120vw" />
          <source type="image/avif" srcSet="/ciudad/granada-720.avif 720w, /ciudad/granada-900.avif 900w, /ciudad/granada-1080.avif 1080w" sizes="100vw" />
          {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized, served from /public */}
          <img src="/ciudad/granada-720.webp" srcSet="/ciudad/granada-720.webp 720w, /ciudad/granada-900.webp 900w, /ciudad/granada-1080.webp 1080w" sizes="100vw" alt="" decoding="async" fetchPriority="high" />
        </picture>
      </div>
      <Life places={places} words={words} />
      <div className="cy-world cy-glow" aria-hidden="true">
        {HOUSES.map(({ key }) => { const [x, y, w, h] = PLACES[key].light; return <i key={key} data-house={key} className={kind(key)} style={{ '--px': x, '--py': y, '--pw': w, '--ph': h, '--luz': `url(/ciudad/luz-${key}.webp)` } as CSSProperties} />; })}
      </div>
      <nav className="cy-world cy-names" aria-label={t('ciudad.places')}>
        <svg viewBox={`0 0 1000 ${Math.round(1000 / PICTURE.ratio)}`} preserveAspectRatio="none" aria-hidden="true">
          {HOUSES.map(({ key }) => { const { foot, label } = PLACES[key]; const tall = 1000 / PICTURE.ratio; return <line key={key} data-house={key} className={kind(key)} x1={label[0] * 1000} y1={label[1] * tall} x2={foot[0] * 1000} y2={foot[1] * tall} pathLength={1} />; })}
        </svg>
        {/* What hour it is there, and how the moon is: alive.ts writes it, where the city follows it. */}
        <p className="cy-hour" data-hour={t('ciudad.hour')} data-grows={t('ciudad.moon.grows')} data-full={t('ciudad.moon.full')} data-wanes={t('ciudad.moon.wanes')} />
        <ul className="cy-places">
          {HOUSES.map(({ key, href, name }) => {
            const { label, foot, far } = PLACES[key];
            return (
              <li key={key} data-house={key} className={kind(key)} style={{ '--lx': label[0], '--ly': label[1], '--fx': foot[0], '--fy': foot[1], zIndex: 1000 - Math.min(900, far) } as CSSProperties}>
                <i className="cy-foot" aria-hidden="true" />
                <Link className="cy-tag" href={href} prefetch={false}><span><Icon name={SIGN[key]} />{t(name)}</span></Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
