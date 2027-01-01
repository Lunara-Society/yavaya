import type { HouseKey } from '@/ui/plaza/houses';
import { Miniature } from './picture';

/** The lines of a hillside, as they are drawn on the volcano behind the city: what ties a page to the place it came from. */
const CONTOURS = ['M0 58C120 30 210 66 330 44S560 20 700 46s230 8 300-14', 'M0 92C140 66 230 100 350 78s250-22 380 2 190 10 270-10', 'M0 128c150-22 240 8 370-12s230-20 360 4 190 8 270-6', 'M0 166c160-18 260 6 390-10s230-14 350 6 180 6 260-4', 'M0 206c170-12 270 4 400-6s230-10 340 6 190 2 260-2'];

/**
 * The head of a page in the city by night (docs/LOOK.md): the building that was seen from above, now in front, with its lights
 * on. `name`: what is written under it, over the gold line; null on Yavaya's own pages, which say their title themselves.
 */
export function CityHead({ house, name }: { house: HouseKey; name: string | null }) {
  return (
    <div className="pz-wall cy-head" data-house={house} aria-hidden="true">
      <svg viewBox="0 0 1000 240" preserveAspectRatio="none">{CONTOURS.map((d) => <path key={d} d={d} vectorEffect="non-scaling-stroke" />)}</svg>
      <div className="wrap">
        <Miniature house={house} first />
        {name ? <strong>{name}</strong> : null}
      </div>
    </div>
  );
}
