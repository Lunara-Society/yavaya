'use client';

import { useEffect, useState } from 'react';

/**
 * The road between where they left and where they are going, with the bus where the hour says that it should be. It knows
 * the time and nothing else: nobody's place is asked for (docs/NEAR.md).
 */
type State = 'going' | 'late' | 'arrived';
const ROAD = 'M-20 214C52 214 74 176 128 176s66 40 122 34 62-52 110-52';
const TICK = 15_000;

export function Road({ state, startedAt, dueAt, hour, label }: { state: State; startedAt: string; dueAt: string; /** 0 to 23, on their clock: what light there is. */ hour: number; label: string }) {
  const part = () => { const [from, to] = [Date.parse(startedAt), Date.parse(dueAt)]; return state === 'arrived' ? 1 : Math.min(0.97, Math.max(0.03, (Date.now() - from) / Math.max(1, to - from))); };
  const [at, setAt] = useState(state === 'arrived' ? 1 : 0.03);
  useEffect(() => { const move = () => setAt(part()); move(); if (state !== 'going') return; const timer = setInterval(move, TICK); return () => clearInterval(timer); });
  const light = hour < 5 || hour >= 19 ? 'night' : hour < 7 || hour >= 17 ? 'low' : 'day';
  return (
    <svg className={`lg-road is-${state} is-${light}`} viewBox="0 0 360 250" role="img" aria-label={label} style={{ '--at': `${(at * 100).toFixed(2)}%` } as React.CSSProperties}>
      <rect className="lg-sky" width="360" height="250" />
      <circle className="lg-sun" cx={light === 'low' ? 86 : 274} cy={light === 'low' ? 128 : 52} r="21" />
      <path className="lg-far" d="M0 150l52-58q8-8 16 0l22 24 40-20 34 30 60-66q9-10 18 0l54 60 64-22v52H0z" />
      <path className="lg-near" d="M0 176q60-34 118-16t112-6 130-14v110H0z" />
      <path className="lg-way" d={ROAD} />
      <path className="lg-line" d={ROAD} />
      <g className="lg-home">
        <path d="M306 158v-36l25-19 25 19v36z" className="lg-wall" /><path d="M300 125l31-24 31 24" className="lg-roof" />
        <rect x="313" y="129" width="14" height="13" rx="1.5" className="lg-window" /><path d="M335 158v-23h12v23z" className="lg-door" />
      </g>
      {/* The bus of every road here: a school bus with a second life and all its colours. */}
      <g className="lg-bus">
        <path d="M-23-24q0-5 5-5h31q4 0 5 4l4 11q1 2 1 4v6h-46z" className="lg-body" /><path d="M-23-12h45l1 3v5h-46z" className="lg-band" />
        <path d="M-19-25h8v8h-8zM-8-25h8v8h-8zM3-25h8v8H3zM14-24l3 7h-3z" className="lg-glass" /><path d="M-20-32h28" className="lg-rack" />
        <circle cx="-13" cy="-3" r="4.6" /><circle cx="13" cy="-3" r="4.6" />
      </g>
    </svg>
  );
}

/** The page of whoever waits keeps itself up to date while it is on the screen, and asks nothing while it is not. */
export function Fresh({ every }: { every: number }) {
  useEffect(() => { const timer = setInterval(() => { if (document.visibilityState === 'visible') window.location.reload(); }, every * 1000); return () => clearInterval(timer); }, [every]);
  return null;
}
