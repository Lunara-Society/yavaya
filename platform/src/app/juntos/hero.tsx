import { Sack } from './sack';

/** One big sack, and the ten bags that come out of it. What it says is a true sum. */
const BAGS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export function Hero({ words }: { words: { all: string; sack: string; homes: string; each: string } }) {
  return (
    <figure className="jt-hero" role="img" aria-label={words.all}>
      <div aria-hidden="true"><strong>{words.sack}</strong><Sack parts={10} taken={10} grain="red" label="" /></div>
      <svg viewBox="0 0 40 24" aria-hidden="true"><path d="M2 12h34M26 3l10 9-10 9" /></svg>
      <div aria-hidden="true">
        <strong>{words.homes}</strong><span>{words.each}</span>
        <svg className="jt-bags is-red" viewBox="0 0 250 122">
          {BAGS.map((i) => (
            <g key={i} transform={`translate(${(i % 5) * 50} ${Math.floor(i / 5) * 60 + 2})`}>
              <path className="jt-bag" d="M12 18C6 28 4 40 8 50c2 5 8 6 16 6s14-1 16-6c4-10 2-22-4-32z" />
              <path className="jt-knot" d="M15 18c5 3 13 3 18 0M18 17 13 6c7 3 15 3 22 0l-5 11" />
            </g>
          ))}
        </svg>
      </div>
    </figure>
  );
}
