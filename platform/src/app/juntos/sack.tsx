import { useId } from 'react';
import type { Grain } from '@/server/domains/together/parts';

/** The sack, cut open so that what is inside can be seen: the parts with an owner are full, the free ones are empty, and what somebody is choosing is gold. */
const [TOP, BOTTOM] = [54, 178];
/** Past this many parts, a line for each would be a grey stain. */
const LINES = 20;

export function Sack({ parts, taken, picked = 0, grain, label }: { parts: number; taken: number; picked?: number; grain: Grain; label: string }) {
  // Each one paints its own grain: with one name for all of them, every sack would be of the colour of the first.
  const id = useId();
  const layer = (BOTTOM - TOP) / parts;
  const level = (many: number) => BOTTOM - layer * Math.min(many, parts);
  return (
    <svg className={`jt-sack is-${grain}`} viewBox="0 0 160 196" role="img" aria-label={label}>
      <defs>
        <clipPath id={`${id}in`}><path d="M38 50C31 78 25 120 30 158c2 14 14 20 50 20s48-6 50-20c5-38-1-80-8-108z" /></clipPath>
        <pattern id={`${id}grain`} width="13" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">
          <rect className="jt-under" width="13" height="10" />
          <ellipse className="jt-bean" cx="3.2" cy="2.6" rx="3" ry="1.9" /><ellipse className="jt-bean" cx="9.8" cy="2.4" rx="3" ry="1.9" transform="rotate(24 9.8 2.4)" />
          <ellipse className="jt-bean" cx="6.4" cy="7.4" rx="3" ry="1.9" transform="rotate(-18 6.4 7.4)" /><ellipse className="jt-bean" cx="12.8" cy="7.6" rx="3" ry="1.9" /><ellipse className="jt-bean" cx="-0.2" cy="7.6" rx="3" ry="1.9" />
        </pattern>
      </defs>
      <ellipse className="jt-shade" cx="80" cy="186" rx="62" ry="7" />
      <path className="jt-jute" d="M28 42C19 78 12 124 18 164c3 16 18 24 62 24s59-8 62-24c6-40-1-86-10-122z" />
      <g clipPath={`url(#${id}in)`}>
        <rect className="jt-empty" x="14" y={TOP - 8} width="132" height={BOTTOM - TOP + 12} />
        <rect className="jt-full" x="14" width="132" y={level(taken)} height={BOTTOM - level(taken) + 4} fill={`url(#${id}grain)`} />
        {picked ? <rect className="jt-pick" x="14" width="132" y={level(taken + picked)} height={layer * Math.min(picked, parts - taken)} /> : null}
        {parts <= LINES ? Array.from({ length: parts - 1 }, (_, i) => <path key={i} className="jt-line" d={`M14 ${BOTTOM - layer * (i + 1)}h132`} />) : null}
      </g>
      <path className="jt-seam" d="M38 50C31 78 25 120 30 158c2 14 14 20 50 20s48-6 50-20c5-38-1-80-8-108" />
      <path className="jt-roll" d="M24 40c0-9 25-15 56-15s56 6 56 15-25 15-56 15-56-6-56-15z" /><path className="jt-mouth" d="M36 39c0-5 20-9 44-9s44 4 44 9-20 9-44 9-44-4-44-9z" />
    </svg>
  );
}
