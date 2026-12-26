'use client';

import { useRef, type PointerEvent } from 'react';
import type { Span } from './times';

/**
 * A wall clock, painted by hand like the ones in every barber's: the free hours are green on its rim, and the hand is turned
 * to choose one (docs/TURNS.md). Hours are minutes of the day of the shop.
 */
export type DialProps = {
  /** What the shop is open, what is free of it, and what is booked (only the shop sees that). */
  open: readonly Span[]; free: readonly Span[]; booked?: readonly Span[];
  /** Where the hand points, and how long it lasts. */
  at: number | null; lasts?: number;
  name: string; label: string;
  /** The hours that can be chosen. Without them it is only a clock. */
  starts?: readonly number[]; onTurn?: (start: number) => void;
};
const [HALF_DAY, FULL] = [720, 360];
const [C, RIM, NUMBERS] = [150, 111, 84];
const TWELVE = Array.from({ length: 12 }, (_, i) => i + 1);
const SIXTY = Array.from({ length: 60 }, (_, i) => i);
const LONGEST_NAME = 20;

const point = (minutes: number, radius: number): string => {
  const angle = ((minutes % HALF_DAY) / HALF_DAY) * 2 * Math.PI;
  // Rounded: the server and the telephone do not agree on the last decimal of a sine.
  return `${(C + radius * Math.sin(angle)).toFixed(2)} ${(C - radius * Math.cos(angle)).toFixed(2)}`;
};
const arc = ([from, to]: Span, radius: number): string => {
  const end = Math.min(to, from + HALF_DAY - 1);
  return `M${point(from, radius)}A${radius} ${radius} 0 ${end - from > HALF_DAY / 2 ? 1 : 0} 1 ${point(end, radius)}`;
};
/** How far apart two hours are on the dial, where ten in the morning and ten at night are the same place. */
const apart = (a: number, b: number): number => { const gap = Math.abs((a % HALF_DAY) - (b % HALF_DAY)); return Math.min(gap, HALF_DAY - gap); };

export function Dial({ open, free, booked = [], at, lasts = 0, name, label, starts = [], onTurn }: DialProps) {
  const face = useRef<SVGSVGElement>(null);
  const holding = useRef(false);
  // Turned the short way round, and never back through the whole dial.
  const turned = useRef({ hour: 0, minute: 0 });
  const shortest = (key: 'hour' | 'minute', wanted: number): number => {
    const now = turned.current[key];
    const next = now + ((((wanted - now) % FULL) + FULL * 1.5) % FULL) - FULL / 2;
    turned.current[key] = next;
    return next;
  };
  const hour = shortest('hour', at === null ? 305 : ((at % HALF_DAY) / HALF_DAY) * FULL);
  const minute = shortest('minute', at === null ? 55 : (at % 60) * 6);

  const turnTo = (event: PointerEvent<SVGSVGElement>) => {
    const box = face.current?.getBoundingClientRect();
    if (!box || !starts.length || !onTurn) return;
    const angle = Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY);
    const wanted = ((angle / (2 * Math.PI)) * HALF_DAY + HALF_DAY) % HALF_DAY;
    // Between two that are as close, the one of the same half of the day as now.
    const nearest = [...starts].sort((a, b) => apart(a, wanted) - apart(b, wanted) || Math.abs(a - (at ?? 0)) - Math.abs(b - (at ?? 0)))[0]!;
    if (nearest !== at) { navigator.vibrate?.(8); onTurn(nearest); }
  };
  const mine = onTurn && starts.length ? {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => { holding.current = true; event.currentTarget.setPointerCapture(event.pointerId); turnTo(event); },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => { if (holding.current) turnTo(event); },
    onPointerUp: () => { holding.current = false; }, onPointerCancel: () => { holding.current = false; },
  } : {};
  const called = name.length > LONGEST_NAME ? `${name.slice(0, LONGEST_NAME - 1).trimEnd()}…` : name;
  return (
    <svg ref={face} className={`tn-dial${onTurn ? ' is-loose' : ''}`} viewBox="0 0 300 300" role="img" aria-label={label} {...mine}>
      <defs>
        <linearGradient id="tn-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0d79a" /><stop offset=".35" stopColor="#a9772f" /><stop offset=".6" stopColor="#e3bd70" /><stop offset="1" stopColor="#7b5120" /></linearGradient>
        <radialGradient id="tn-face" cx=".42" cy=".34" r=".8"><stop offset="0" stopColor="#fffaf0" /><stop offset=".7" stopColor="#f6ecd6" /><stop offset="1" stopColor="#e3d3b2" /></radialGradient>
        <linearGradient id="tn-glass" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <circle className="tn-under" cx={C} cy={C + 5} r="143" /><circle cx={C} cy={C} r="144" fill="url(#tn-brass)" /><circle className="tn-lip" cx={C} cy={C} r="132" /><circle cx={C} cy={C} r="128" fill="url(#tn-face)" />
      {open.map((span) => <path key={`o${span[0]}`} className="tn-arc is-open" d={arc(span, RIM)} />)}
      {free.map((span) => <path key={`f${span[0]}`} className="tn-arc is-free" d={arc(span, RIM)} />)}
      {booked.map((span) => <path key={`b${span[0]}`} className="tn-arc is-booked" d={arc([span[0] + 1, Math.max(span[0] + 2, span[1] - 1)], RIM)} />)}
      {at !== null && lasts > 0 ? <path className="tn-arc is-mine" d={arc([at, at + lasts], RIM)} /> : null}
      {SIXTY.map((i) => <path key={i} className={i % 5 ? 'tn-tick' : 'tn-tick is-long'} d={`M${point(i * 12, i % 5 ? 98 : 95)}L${point(i * 12, 102)}`} />)}
      {TWELVE.map((n) => { const [x, y] = point(n * 60, NUMBERS).split(' '); return <text key={n} className="tn-number" x={x} y={Number(y) + 8} textAnchor="middle">{n}</text>; })}
      <text className="tn-name" x={C} y="108" textAnchor="middle">{called}</text>
      <g className="tn-hand" style={{ transform: `rotate(${hour.toFixed(2)}deg)` }}><path d="M150 168l-5.5-10 2.5-55 -5-6 8-15 8 15-5 6 2.5 55z" /></g>
      <g className="tn-hand" style={{ transform: `rotate(${minute.toFixed(2)}deg)` }}><path d="M150 174l-3.6-14 1.7-98 1.9-5 1.9 5 1.7 98z" /></g>
      <circle className="tn-pin" cx={C} cy={C} r="7" />
      <path d="M52 96a112 112 0 0 1 150-54c-46 8-104 40-138 92-8-10-14-24-12-38z" fill="url(#tn-glass)" pointerEvents="none" />
    </svg>
  );
}
