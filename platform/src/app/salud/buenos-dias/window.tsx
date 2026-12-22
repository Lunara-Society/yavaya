import type { SunState } from '@/server/domains/sunrise/day';

/**
 * Somebody's window, as it looks right now: lit when their sun is up, dark
 * while it is not. A drawing beside words that say the same, so a screen
 * reader is not told twice.
 */
const SKY: Record<SunState, { top: string; middle: string; low: string; sun: number | null }> = {
  up: { top: '#3f6f8f', middle: '#e7b36a', low: '#fbe3ae', sun: 47 },
  waiting: { top: '#0b1524', middle: '#1f3247', low: '#a8652f', sun: 78 },
  late: { top: '#070b12', middle: '#0b121c', low: '#141d28', sun: null },
  spoke: { top: '#182236', middle: '#5b4a5c', low: '#b98563', sun: null },
  resting: { top: '#0b1220', middle: '#15223a', low: '#26364d', sun: null },
};
const ARCH = 'M10 92 V42 A30 30 0 0 1 70 42 V92 Z';

export function SunWindow({ state, id }: { state: SunState; id: string }) {
  const sky = SKY[state];
  return (
    <svg className="bd-window" viewBox="0 0 80 104" width="96" height="125" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.top} />
          <stop offset="0.62" stopColor={sky.middle} />
          <stop offset="0.84" stopColor={sky.low} />
        </linearGradient>
        <clipPath id={`arch-${id}`}>
          <path d={ARCH} />
        </clipPath>
      </defs>
      <g clipPath={`url(#arch-${id})`}>
        <rect width="80" height="104" fill={`url(#sky-${id})`} />
        {sky.sun === null ? null : <circle cx="46" cy={sky.sun} r="9" fill="#fff3cf" />}
        <path d="M0 78 L22 78 L38 58 L43 58 L60 79 L80 76 V104 H0 Z" fill="#0d1a20" />
        <path d="M0 86 Q20 80 42 85 T80 83 V104 H0 Z" fill="#081114" />
      </g>
      <path d={ARCH} fill="none" stroke="#6d4a26" strokeWidth="5" />
      <path d="M40 12 V92 M10 50 H70" stroke="#6d4a26" strokeWidth="3" />
      <rect x="3" y="91" width="74" height="8" rx="1.5" fill="#8a6235" />
    </svg>
  );
}
