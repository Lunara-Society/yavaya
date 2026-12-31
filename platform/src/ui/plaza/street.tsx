import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { MessageKey, Translator } from '@/i18n';
import type { DistrictPulse } from '@/server/domains/discovery/pulse';
import { HOUSES } from './houses';
import { Pic } from './pic';
import { Walk } from './walk';

/**
 * The street: one house for each district, side by side. It is walked with a finger, and each door opens as it comes to the
 * middle of the screen (plaza.css, with the scroll itself as its clock: no script, and nothing moves by itself).
 *
 * A leaf of a door is the same picture as the house, cut where the leaf is, so an open door asks for one more picture only:
 * what is behind it. The names are text laid on the painted board, in the reader's language.
 */
export function Street({ t, night, pulse }: { t: Translator; night: boolean; pulse?: Record<string, DistrictPulse> | null }) {
  const after = night ? '-n' : '';
  return (
    <div className="pz-street" role="region" aria-label={t('plaza.street.label')}>
      <ul className="pz-row">
        {HOUSES.map(({ key, href, name, sign }, i) => {
          const fresh = pulse?.[key]?.today ?? 0;
          const house = <Pic name={`${key}${after}`} width={640} height={1067} first={i < 2} />;
          return (
            <li key={key} className="pz-house" data-house={key} style={{ '--sign': sign } as CSSProperties}>
              <Link href={href} prefetch={false}>
                <span className="pz-pic">
                  {house}
                  <span className="pz-door">
                    <Pic name={`${key}-in${after}`} width={320} height={581} first={i < 1} />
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
        })}
      </ul>
      <Walk back={t('plaza.street.back')} next={t('plaza.street.next')} />
    </div>
  );
}
