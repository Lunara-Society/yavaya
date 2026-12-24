import { SET_OF, type SetKey } from '@/config/studio-3d';
import { SANS, SERIF, fit } from './ink';
import { ease, span } from './motion';
import type { Order } from './sets/types';

/**
 * What is written over the picture: only what the set itself does not say.
 * Each word comes up from under its line. Everything stays inside the part of
 * an upright video that Instagram, TikTok and WhatsApp leave free.
 */
type Line = { text: string; face: string; weight: number; size: number; color: string; at: number };

export function createCaptions(set: SetKey, { words, seconds, aspect, tint }: Order) {
  const says = SET_OF[set].says;
  const left = (key: 'line' | 'price' | 'contact') => (says.includes(key) ? '' : words[key].trim());
  const upright = aspect < 0.8;
  const [line, price, contact] = [left('line'), left('price'), left('contact')];
  const lines: Line[] = [
    { text: line, face: SERIF, weight: 600, size: 0.062, color: '#fdf8ee', at: seconds * 0.34 },
    { text: price, face: SANS, weight: 800, size: 0.098, color: '#ffffff', at: seconds * 0.5 },
    { text: contact, face: SANS, weight: 700, size: 0.05, color: tint.pale, at: seconds * 0.62 },
  ].filter(({ text }) => text);
  const sheet = new OffscreenCanvas(4, 4);
  const pen = sheet.getContext('2d')!;
  let last = '';
  /** How each line is broken and how big it is, for a picture of this size, and where all of it begins. */
  const laid = (width: number, height: number) => {
    // As the short side measures: the same size on an upright picture and on a wide one.
    const unit = Math.min(width, height * 1.1);
    const sized = lines.map((one) => {
      const { size, rows } = fit(pen as unknown as CanvasRenderingContext2D, one.text, (value) => `${one.weight} ${value}px ${one.face}`, width * (upright ? 0.8 : 0.84), unit * 0.3, { size: one.size * unit, rows: 2, leading: 1.14 });
      return { ...one, size, rows, high: rows.length * size * 1.14 };
    });
    const gap = unit * 0.022;
    const bottom = height * (upright ? 0.835 : 0.93);
    return { unit, sized, gap, bottom, top: bottom - sized.reduce((sum, { high }) => sum + high, 0) - gap * (sized.length - 1) };
  };

  return {
    /** The part of the picture, from its bottom, that has to be left to them, and from when. */
    needs: (width: number, height: number): readonly [number, number] => {
      if (!lines.length) return [0, 0];
      const { top, unit } = laid(width, height);
      return [1 - (top - unit * 0.05) / height, lines[0]!.at];
    },
    /** The sheet at that second, or null when it is the same as before. */
    draw(t: number, width: number, height: number): OffscreenCanvas | null {
      const state = lines.map(({ at }) => Math.round(span(t, at, at + 0.95) * 400)).join() + width;
      if (state === last) return null;
      last = state;
      if (sheet.width !== width || sheet.height !== height) [sheet.width, sheet.height] = [width, height];
      pen.clearRect(0, 0, width, height);
      if (!lines.length) return sheet;
      const { unit, sized, gap, bottom, top } = laid(width, height);
      const dark = ease.travel(span(t, sized[0]!.at - 0.3, sized[0]!.at + 0.7));
      const from = top - unit * 0.24;
      const veil = pen.createLinearGradient(0, from, 0, bottom + unit * 0.04);
      [0, 0.35, 0.7, 1].forEach((stop, i) => veil.addColorStop(stop, `rgba(12, 9, 7, ${[0, 0.16, 0.36, 0.46][i]! * dark})`));
      pen.fillStyle = veil;
      pen.fillRect(0, from, width, height - from);
      let y = top;
      sized.forEach(({ rows, size, face, weight, color, at, high }) => {
        pen.font = `${weight} ${size}px ${face}`;
        pen.fillStyle = color;
        pen.textBaseline = 'alphabetic';
        pen.textAlign = 'left';
        let n = 0;
        rows.forEach((row, r) => {
          const parts = row.split(' ');
          const space = pen.measureText(' ').width;
          const wide = parts.map((part) => pen.measureText(part).width);
          let x = (width - wide.reduce((a, b) => a + b, 0) - space * (parts.length - 1)) / 2;
          const base = y + r * size * 1.14 + size * 0.9;
          parts.forEach((part, i) => {
            const come = ease.arrive(span(t, at + n * 0.06, at + n * 0.06 + 0.62));
            n += 1;
            if (come > 0) {
              pen.save();
              pen.beginPath();
              pen.rect(x - size * 0.2, base - size * 1.02, wide[i]! + size * 0.4, size * 1.36);
              pen.clip();
              pen.fillText(part, x, base + (1 - come) * size * 1.3);
              pen.restore();
            }
            x += wide[i]! + space;
          });
        });
        y += high + gap;
      });
      return sheet;
    },
  };
}
export type Captions = ReturnType<typeof createCaptions>;
