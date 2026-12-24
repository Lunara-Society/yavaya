'use client';

import { useEffect, useRef, useState } from 'react';
import type { Point, Signature } from './paint';

type Says = { signAs: string; signHere: string; clear: string; done: string; cancel: string };
/** Two points closer than this, of the pad's width, are the same one. */
const NEAR = 0.003;

/** Signing with a finger. The strokes stay in the page and go nowhere until the paper is sent. */
export function SignaturePad({ name, says, onDone, onClose }: { name: string; says: Says; onDone: (signature: Signature) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const [any, setAny] = useState(false);

  const draw = () => {
    const pad = canvas.current;
    const ctx = pad?.getContext('2d');
    if (!pad || !ctx) return;
    ctx.clearRect(0, 0, pad.width, pad.height);
    ctx.strokeStyle = '#152a5c';
    ctx.lineWidth = pad.width * 0.0065;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    strokes.current.forEach((stroke) => {
      ctx.beginPath();
      stroke.forEach(({ x, y }, i) => {
        const before = stroke[i - 1];
        if (!before) { ctx.moveTo(x * pad.width, y * pad.height); ctx.lineTo(x * pad.width + 0.1, y * pad.height); return; }
        ctx.quadraticCurveTo(before.x * pad.width, before.y * pad.height, ((before.x + x) / 2) * pad.width, ((before.y + y) / 2) * pad.height);
      });
      ctx.stroke();
    });
  };
  useEffect(() => {
    dialog.current?.showModal();
    const pad = canvas.current!;
    const size = () => {
      const dots = window.devicePixelRatio || 1;
      pad.width = pad.clientWidth * dots;
      pad.height = pad.clientHeight * dots;
      draw();
    };
    size();
    const watch = new ResizeObserver(size);
    watch.observe(pad);
    return () => watch.disconnect();
  }, []);

  const point = (event: { clientX: number; clientY: number }): Point => {
    const place = canvas.current!.getBoundingClientRect();
    return { x: (event.clientX - place.left) / place.width, y: (event.clientY - place.top) / place.height };
  };
  return (
    <dialog ref={dialog} className="lt-sign" aria-label={`${says.signAs} ${name}`} onClose={onClose}>
      <p><span>{says.signAs}</span> <b>{name}</b></p>
      <div className="lt-pad">
        <canvas
          ref={canvas}
          aria-label={says.signHere}
          onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); strokes.current.push([point(event)]); setAny(true); draw(); }}
          onPointerMove={(event) => {
            const stroke = strokes.current.at(-1);
            if (!stroke || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
            // A finger moves more often than the screen is drawn: none of those points is lost.
            (event.nativeEvent.getCoalescedEvents?.() ?? [event.nativeEvent]).forEach((moved) => {
              const [next, last] = [point(moved), stroke.at(-1)!];
              if (Math.hypot(next.x - last.x, next.y - last.y) > NEAR) stroke.push(next);
            });
            draw();
          }}
        />
        {any ? null : <span aria-hidden="true">{says.signHere}</span>}
      </div>
      <div className="lt-row">
        <button type="button" className="lt-quiet" onClick={() => (any ? (strokes.current = [], setAny(false), draw()) : dialog.current?.close())}>{any ? says.clear : says.cancel}</button>
        <button
          type="button" className="rx-cta" disabled={!any}
          onClick={() => { const pad = canvas.current!; onDone({ strokes: strokes.current, tall: pad.clientHeight / pad.clientWidth }); dialog.current?.close(); }}
        >{says.done}</button>
      </div>
    </dialog>
  );
}
