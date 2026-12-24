/** What is printed: labels, tags and signs, drawn with our two typefaces. */
type Pen = CanvasRenderingContext2D;
export const SERIF = '"Fraunces", Georgia, serif';
export const SANS = '"Jakarta", system-ui, sans-serif';

export function sheet(width: number, height: number, draw: (pen: Pen, width: number, height: number) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  draw(canvas.getContext('2d')!, canvas.width, canvas.height);
  return canvas;
}

/** Breaks a text into lines that fit, and says how big it can be written. */
export function fit(pen: Pen, text: string, font: (size: number) => string, width: number, height: number, most: { size: number; rows: number; leading?: number }): { size: number; rows: string[] } {
  const words = text.split(/\s+/).filter(Boolean);
  const leading = most.leading ?? 1.08;
  for (let size = most.size; size > 8; size *= 0.94) {
    pen.font = font(size);
    const rows: string[] = [];
    let row = '';
    let fits = true;
    for (const word of words) {
      if (pen.measureText(word).width > width) { fits = false; break; }
      const next = row ? `${row} ${word}` : word;
      if (pen.measureText(next).width <= width) row = next;
      else { rows.push(row); row = word; }
    }
    if (row) rows.push(row);
    if (fits && rows.length <= most.rows && rows.length * size * leading <= height) return { size, rows };
  }
  pen.font = font(8);
  return { size: 8, rows: [text] };
}

/** Writes lines around a middle. Gives back where the last one ends. */
export function write(pen: Pen, text: string, at: { x: number; y: number; width: number; height: number }, style: { face: string; weight: number; size: number; color: string; rows: number; leading?: number; space?: number; align?: CanvasTextAlign }): number {
  if (!text) return at.y;
  pen.letterSpacing = `${style.space ?? 0}px`;
  const { size, rows } = fit(pen, text, (value) => `${style.weight} ${value}px ${style.face}`, at.width, at.height, style);
  pen.font = `${style.weight} ${size}px ${style.face}`;
  pen.fillStyle = style.color;
  pen.textAlign = style.align ?? 'center';
  pen.textBaseline = 'alphabetic';
  const leading = size * (style.leading ?? 1.08);
  rows.forEach((row, i) => pen.fillText(row, at.x, at.y + size * 0.86 + i * leading));
  pen.letterSpacing = '0px';
  return at.y + rows.length * leading;
}

/** A photo that fills a place, cut at its sides and never stretched. */
export function cover(pen: Pen, photo: HTMLCanvasElement, x: number, y: number, width: number, height: number): void {
  const k = Math.max(width / photo.width, height / photo.height);
  const [w, h] = [width / k, height / k];
  pen.drawImage(photo, (photo.width - w) / 2, (photo.height - h) / 2, w, h, x, y, width, height);
}
