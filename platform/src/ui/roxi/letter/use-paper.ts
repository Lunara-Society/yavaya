'use client';

import { useEffect, useRef, useState } from 'react';
import type { Sheet } from '@/server/domains/roxi/letters/write';
import { layOut, PAGE, paint, type Fonts, type Page, type Signature } from './paint';

/** The site's own two typefaces, once they have arrived: a canvas does not wait for a typeface, it draws with another. */
export async function readFonts(): Promise<Fonts> {
  const style = getComputedStyle(document.body);
  const fonts = { serif: style.getPropertyValue('--serif').trim() || 'serif', sans: style.getPropertyValue('--sans').trim() || 'sans-serif' };
  await Promise.all([`400 40px ${fonts.sans}`, `700 40px ${fonts.sans}`, `600 88px ${fonts.serif}`, `500 68px ${fonts.serif}`].map((set) => document.fonts.load(set, 'Aáñ¿₡').catch(() => undefined)));
  return fonts;
}

/** Draws a paper in the canvases of a box, again each time that it changes or that the box does. */
export function usePaper(sheet: Sheet, signatures: ReadonlyArray<Signature | undefined>, pageOf: (n: number, of: number) => string) {
  const box = useRef<HTMLDivElement & HTMLSpanElement>(null);
  const [fonts, setFonts] = useState<Fonts | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [wide, setWide] = useState(0);
  useEffect(() => { let here = true; void readFonts().then((read) => { if (here) setFonts(read); }); return () => { here = false; }; }, []);
  useEffect(() => {
    if (!box.current) return undefined;
    const watch = new ResizeObserver(([entry]) => setWide(Math.round(entry!.contentRect.width)));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const ctx = fonts ? document.createElement('canvas').getContext('2d') : null;
    if (ctx) setPages(layOut(ctx, sheet, fonts!, pageOf));
  }, [fonts, sheet, pageOf]);
  useEffect(() => {
    if (!wide || !box.current) return;
    const dots = Math.min(3, window.devicePixelRatio || 1);
    box.current.querySelectorAll('canvas').forEach((canvas, i) => {
      const page = pages[i];
      const ctx = page ? canvas.getContext('2d') : null;
      if (!ctx) return;
      canvas.width = Math.round(wide * dots);
      canvas.height = Math.round((canvas.width * PAGE.height) / PAGE.width);
      paint(ctx, page!, signatures, canvas.width / PAGE.width);
    });
  }, [pages, signatures, wide]);
  return { box, pages };
}
