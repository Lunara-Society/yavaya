import './street.css';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { MessageKey, Translator } from '@/i18n';
import type { DistrictPulse } from '@/server/domains/discovery/pulse';
import { HOUSES } from './houses';
import { Pic } from './pic';
import { Walk } from './walk';

/**
 * One house of the street, and its door. A leaf of the door is the same picture as the house, cut where the leaf is, so an open
 * door asks for one more picture only: what is behind it. The name is text laid on the painted board, in the reader's language.
 */
export function House({ house: { key, href, name, sign }, t, night, fresh = 0, first = false }: { house: (typeof HOUSES)[number]; t: Translator; night: boolean; /** How many things were really published there today. */ fresh?: number; first?: boolean }) {
  const after = night ? '-n' : '';
  const house = <Pic name={`${key}${after}`} width={640} height={1067} first={first} />;
  return (
    <li className="pz-house" data-house={key} style={{ '--sign': sign } as CSSProperties}>
      <Link href={href} prefetch={false}>
        <span className="pz-pic">
          {house}
          <span className="pz-door">
            <Pic name={`${key}-in${after}`} width={320} height={581} first={first} />
            <span className="pz-leaf is-left">{house}</span>
            <span className="pz-leaf is-right">{house}</span>
          </span>
          <strong className="pz-name">{t(name)}</strong>
          {/* What is new there today, only when something is. */}
          {fresh > 0 ? <span className="pz-new">{t(fresh === 1 ? 'home.pulse.today_one' : 'home.pulse.today_many', { count: fresh })}</span> : null}
        </span>
        <span className="pz-what">{t(`plaza.what.${key}` as MessageKey)}</span>
      </Link>
    </li>
  );
}

/**
 * The street: one house for each district, side by side. It is walked with a finger, and each door opens as it comes to the
 * middle of the screen (street.css, with the scroll itself as its clock: no script, and nothing moves by itself).
 */
export function Street({ t, night, pulse }: { t: Translator; night: boolean; pulse?: Record<string, DistrictPulse> | null }) {
  return (
    <div className="pz-street" role="region" aria-label={t('plaza.street.label')}>
      <ul className="pz-row">{HOUSES.map((house, i) => <House key={house.key} house={house} t={t} night={night} fresh={pulse?.[house.key]?.today} first={i < 2} />)}</ul>
      <Walk back={t('plaza.street.back')} next={t('plaza.street.next')} />
    </div>
  );
}

/** The same houses, all at once: the page that lists the districts. */
export function Block({ t, night }: { t: Translator; night: boolean }) {
  return <ul className="wrap pz-block">{HOUSES.map((house, i) => <House key={house.key} house={house} t={t} night={night} first={i < 2} />)}</ul>;
}
