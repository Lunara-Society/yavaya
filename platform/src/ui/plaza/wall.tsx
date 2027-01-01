import './pages.css';
import type { Translator } from '@/i18n';
import { houseOf, type HouseKey } from './houses';
import { CityHead } from '@/ui/ciudad/head';
import { byNight, cityHere, plazaOn } from './look';

/**
 * The painted wall that opens a district's page: the same paint, the same sun and the same things as beside its door in the
 * street, so that whoever comes in knows where they are. Two pictures: the wide wall for a computer, and for a telephone the
 * part where the things stand (tools/calle/derive.mjs).
 *
 * `t` hangs the district's board on it, as over its door. Without it the wall is only a wall: Yavaya's own pages borrow one.
 */
export async function Wall({ house, t }: { house: HouseKey; t?: Translator }) {
  const it = houseOf(house);
  const after = (await byNight()) ? '-n' : '';
  if (!it) return null;
  // In the city by night a page opens with its building, and not with a wall (docs/LOOK.md).
  if (await cityHere()) return <CityHead house={it.key} name={t ? t(it.name) : null} />;
  return (
    <div className="pz-wall" data-house={house} aria-hidden="true">
      <picture>
        <source media="(min-width: 700px)" type="image/avif" srcSet={`/calle/${house}-w${after}.avif`} />
        <source media="(min-width: 700px)" srcSet={`/calle/${house}-w${after}.webp`} />
        <source type="image/avif" srcSet={`/calle/${house}-m${after}.avif`} />
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized, served from /public */}
        <img src={`/calle/${house}-m${after}.webp`} width={800} height={606} alt="" decoding="async" fetchPriority="high" />
      </picture>
      {t ? <span className="wrap pz-wall-in"><strong className="pz-board" style={{ color: it.sign }}>{t(it.name)}</strong></span> : null}
    </div>
  );
}

/** The same wall for a page that keeps its older opening when the owner turns the look off: nothing then. */
export const PlazaWall = async (props: { house: HouseKey; t?: Translator }) => ((await plazaOn()) ? <Wall {...props} /> : null);
