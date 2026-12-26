'use client';

import { useRef, useState, type PointerEvent } from 'react';

/**
 * The tear-off almanac that shops give away in December, with the free days on it (docs/PLANS-BUSINESS.md). Pull the leaf down, or press
 * the button, and it comes off to the next day on which something happens. The same days are listed beside it, for whoever reads faster.
 */
export type Leaf = { n: number; said: string; number: string; month: string; weekday: string; sunday: boolean; date: string; text: string };
type Words = { name: string; tear: string; again: string };
/** How far down it has to be pulled to come off, in pixels. */
const COMES_OFF = 46;

function Page({ leaf }: { leaf: Leaf }) {
  return (
    <>
      <span className="pl-month">{leaf.month}</span>
      <b className={leaf.sunday ? 'is-sunday' : ''}>{leaf.number}</b>
      <span className="pl-weekday">{leaf.weekday}</span>
      <span className="pl-what"><strong>{leaf.said}</strong> {leaf.text}</span>
    </>
  );
}

export function Almanac({ leaves, words }: { leaves: readonly Leaf[]; words: Words }) {
  const [at, setAt] = useState(0);
  const [torn, setTorn] = useState<{ leaf: Leaf; key: number } | null>(null);
  const [pull, setPull] = useState(0);
  const from = useRef<number | null>(null);
  const last = at === leaves.length - 1;
  const go = (to: number) => {
    if (to === at) return;
    setTorn(to > at ? { leaf: leaves[at]!, key: Date.now() } : null);
    setPull(0);
    setAt(to);
  };
  const next = () => go(last ? 0 : at + 1);
  const down = (event: PointerEvent<HTMLDivElement>) => { if (last) return; from.current = event.clientY; event.currentTarget.setPointerCapture(event.pointerId); };
  const move = (event: PointerEvent<HTMLDivElement>) => { if (from.current !== null) setPull(Math.max(0, Math.min(90, event.clientY - from.current))); };
  const up = () => { if (from.current === null) return; from.current = null; if (pull >= COMES_OFF) next(); else setPull(0); };
  return (
    <>
      <div className="pl-alma" role="group" aria-label={words.name}>
        <p className="pl-top-card" aria-hidden="true"><span>Yavaya</span></p>
        <div className="pl-pad" style={{ '--left': leaves.length - at } as React.CSSProperties}>
          {last ? null : <div className="pl-leaf is-under" aria-hidden="true"><Page leaf={leaves[at + 1]!} /></div>}
          <div key={at} className={`pl-leaf is-now${last ? '' : ' is-loose'}`} aria-live="polite" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={pull ? { transform: `translateY(${pull * 0.6}px) rotate(${pull * 0.05}deg)`, transition: 'none' } : undefined}><Page leaf={leaves[at]!} /></div>
          {torn ? <div key={torn.key} className="pl-leaf is-torn" aria-hidden="true" onAnimationEnd={() => setTorn(null)}><Page leaf={torn.leaf} /></div> : null}
        </div>
        <button type="button" onClick={next}>{last ? words.again : words.tear}</button>
      </div>
      <ol className="pl-days">{leaves.map((leaf, i) => (
        <li key={leaf.n}><button type="button" aria-pressed={i === at} onClick={() => go(i)}><b>{leaf.said}</b><span><em>{leaf.date}</em>{leaf.text}</span></button></li>
      ))}</ol>
    </>
  );
}
