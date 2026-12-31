'use client';

import { useRef, useState } from 'react';
import type { PapersWords } from '@/i18n/papers';
import type { Page } from './canvas';
import type { Corners, Point } from './scan';

const STEP = 0.006;
const KEYS: Readonly<Record<string, Point>> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };
/** How much larger the magnifying glass shows it. */
const ZOOM = 3;
const kept = (value: number): number => Math.min(1, Math.max(0, value));

/** The four corners on the photo, to be dragged with the finger. The glass shows what the finger covers. */
export function CornerBox({ page, words, onChange }: { page: Page; words: PapersWords['page']; onChange: (corners: Corners) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<number | null>(null);
  const { corners } = page;
  const put = (i: number, [x, y]: Point) => onChange(corners.map((one, k) => (k === i ? ([kept(x), kept(y)] as const) : one)) as unknown as Corners);
  const at = (event: React.PointerEvent): Point => { const { left, top, width, height } = box.current!.getBoundingClientRect(); return [(event.clientX - left) / width, (event.clientY - top) / height]; };
  const glass = held === null ? null : corners[held]!;
  return (
    <div className="pa-photo" ref={box} style={{ aspectRatio: `${page.width} / ${page.height}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- it is a photo of theirs, that no server has */}
      <img src={page.seen} alt="" draggable={false} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className="pa-out" fillRule="evenodd" d={`M0 0H100V100H0Z M${corners.map(([x, y]) => `${x * 100} ${y * 100}`).join(' L')}Z`} />
        <path className="pa-in" vectorEffect="non-scaling-stroke" d={`M${corners.map(([x, y]) => `${x * 100} ${y * 100}`).join(' L')}Z`} />
      </svg>
      {corners.map(([x, y], i) => (
        <button key={i} type="button" className="pa-corner" aria-label={words.corner.replace('{n}', String(i + 1))} data-held={held === i || undefined} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
          onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setHeld(i); }}
          onPointerMove={(event) => { if (held === i) put(i, at(event)); }}
          onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)}
          onKeyDown={(event) => { const by = KEYS[event.key]; if (!by) return; event.preventDefault(); put(i, [x + by[0], y + by[1]]); }} />
      ))}
      {glass ? <span className="pa-glass" data-side={glass[0] < 0.5 ? 'right' : 'left'} aria-hidden="true" style={{ backgroundImage: `url(${page.seen})`, backgroundSize: `${ZOOM * 100}cqw auto`, backgroundPosition: `calc(50% - ${(glass[0] - 0.5) * ZOOM * 100}cqw) calc(50% - ${(glass[1] - 0.5) * ZOOM * 100}cqh)` }} /> : null}
    </div>
  );
}
