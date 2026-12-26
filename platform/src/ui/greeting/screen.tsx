'use client';

import { useEffect, useRef, useState } from 'react';
import type { Occasion } from '@/config/greeting';
import { SANS, SERIF } from '@/ui/estudio3d/ink';
import { HEIGHT, Scene, WIDTH, type Row } from './scene';
import { lengthFor, NAME_AT, soundOf } from './tune';

export type Shown = { occasion: Occasion; name: string; rows: readonly Row[]; message: string; from: string; made: string; photo: HTMLCanvasElement | null; voice: AudioBuffer | null };
/** Our letters have to be there before they are cut out of the paper. */
export const letters = (): Promise<unknown> => Promise.all([`900 80px ${SERIF}`, `600 40px ${SERIF}`, `600 20px ${SANS}`, `700 30px ${SANS}`].map((font) => document.fonts.load(font, 'Ñandú 2027'))).catch(() => null);
export const sceneOf = ({ occasion, voice, ...all }: Shown, scale: number): Scene => new Scene({ ...all, nameAt: NAME_AT[occasion], seconds: lengthFor(voice) }, scale);

/** Three quarters of the video: enough for the glass of a telephone, and it leaves the telephone in peace. */
const SMALL = 0.75;
const FRAME = 1000 / 31;
const REST = 1.6;
/** The second that is shown to whoever asked for things not to move. */
const STILL = 12.5;

/** The greeting, alive. In silence it goes round and round; pressing, it begins again with its music. `waits`: nothing is seen until it is opened. */
export function Screen({ shown, label, words, waits, busy }: { shown: Shown; label: string; words: Record<'hear' | 'hush' | 'again', string>; waits: boolean; busy: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const began = useRef(0);
  const sound = useRef<{ ctx: AudioContext; stop: () => void } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [over, setOver] = useState(false);
  const seconds = lengthFor(shown.voice);

  const quiet = () => { sound.current?.stop(); sound.current = null; setPlaying(false); };
  useEffect(() => () => { sound.current?.stop(); }, []);
  useEffect(() => { if (busy) quiet(); }, [busy]);

  // The paper is cut again a moment after they stop writing.
  useEffect(() => {
    let gone = false;
    const wait = setTimeout(async () => { await letters(); if (gone) return; const first = !scene.current; scene.current = sceneOf(shown, SMALL); if (first) began.current = performance.now(); }, scene.current ? 220 : 0);
    if (sound.current) quiet();
    return () => { gone = true; clearTimeout(wait); };
  }, [shown]);

  useEffect(() => {
    const pen = canvas.current!.getContext('2d')!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seen = true;
    const watch = new IntersectionObserver(([entry]) => { seen = Boolean(entry?.isIntersecting); });
    watch.observe(canvas.current!);
    let [frame, last] = [0, 0];
    const turn = (at: number) => {
      frame = requestAnimationFrame(turn);
      if (at - last < FRAME || !seen || !scene.current || busy) return;
      last = at;
      const heard = sound.current;
      let t = heard ? heard.ctx.currentTime - began.current : (performance.now() - began.current) / 1000;
      if (heard && t > seconds) { quiet(); setOver(true); began.current = performance.now() - seconds * 1000; t = seconds; }
      if (!heard) t = waits ? (over ? seconds : 0) : calm ? STILL : t % (seconds + REST);
      scene.current.draw(pen, Math.max(0, Math.min(seconds, t)));
    };
    frame = requestAnimationFrame(turn);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); };
  }, [seconds, waits, over, busy]);

  const play = async () => {
    // Made at once, inside the press: a telephone lets nothing sound that nobody asked for.
    const ctx = new AudioContext();
    void ctx.resume();
    setPlaying(true);
    canvas.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const buffer = await soundOf(shown.occasion, shown.voice).catch(() => null);
    if (!buffer) { void ctx.close(); return setPlaying(false); }
    const source = ctx.createBufferSource();
    source.buffer = buffer; source.connect(ctx.destination);
    began.current = ctx.currentTime + 0.06;
    source.start(began.current);
    sound.current = { ctx, stop: () => { try { source.stop(); } catch { /* It had ended. */ } void ctx.close(); } };
  };

  return (
    <div className="fe-glass" data-waits={(waits && !playing && !over) || undefined}>
      <canvas ref={canvas} width={WIDTH * SMALL} height={HEIGHT * SMALL} role="img" aria-label={label} />
      {busy ? null : <button type="button" onClick={() => (playing ? (quiet(), (began.current = performance.now())) : void play())}>{playing ? words.hush : over ? words.again : words.hear}</button>}
    </div>
  );
}
